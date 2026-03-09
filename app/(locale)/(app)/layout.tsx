import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { AppShell } from "@/components/shell/app-shell";
import { getLocale } from "next-intl/server";

export const dynamic = "force-dynamic";

export default async function AppShellLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  const userId = session.userId;

  if (!userId) {
    redirect("/login");
  }

  // Get locale from request
  const locale = await getLocale();

  // Fetch user data including onboarding state (server-side, authoritative)
  let onboardingCompleted = true; // Default: don't show banner if fetch fails
  let userName: string | null = null;
  let userEmail = "";
  let userImage: string | null = null;
  let userPlan: string | null = null;

  try {
    const token = await session.getToken({ template: "convex" });
    if (token) {
      const userData = await fetchQuery(api.users.getMe, {}, { token });

      if (userData) {
        // Phase 8.5: ADMIN/SUPERADMIN never see onboarding prompts (server-derived, fail-open)
        const isAdmin = userData.role === "ADMIN" || userData.role === "SUPERADMIN";
        onboardingCompleted = isAdmin ? true : (userData.onboardingCompleted ?? false);
        userName = userData.name ?? null;
        userEmail = userData.email ?? "";
        userImage = userData.imageUrl ?? null;

        // Format plan name for display
        if (userData.plan) {
          // Capitalize first letter: "ultimate" -> "Ultimate", "pro" -> "Pro"
          userPlan = userData.plan.charAt(0).toUpperCase() + userData.plan.slice(1);
        }
      }
    }
  } catch {
    // Fail open — don't show banner if we can't check
  }

  return (
    <AppShell
      user={{
        name: userName,
        email: userEmail,
        image: userImage,
        planName: userPlan,
      }}
      locale={locale}
      onboardingCompleted={onboardingCompleted}
    >
      {children}
    </AppShell>
  );
}
