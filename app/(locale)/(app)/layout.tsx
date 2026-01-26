import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/shell/app-shell";
import { getLocale } from "next-intl/server";

export const dynamic = "force-dynamic";

export default async function AppShellLayout({ children }: { children: ReactNode }) {
  const session = await auth();

    if (!session?.user) {
      redirect("/login");
    }

    // Check if user has completed onboarding
    const user = await prisma.user.findUnique({
      where: { email: session.user.email! },
      select: {
        onboardingCompleted: true,
        userProfile: {
          select: { locale: true }
        }
      },
    });

  // If onboarding not completed, pass through to child layout
  // The /onboarding route has its own layout with NextIntlClientProvider
  if (!user?.onboardingCompleted) {
    return <>{children}</>;
  }

  // Get locale from user profile or detect from request
  const locale = user?.userProfile?.locale || await getLocale();

  // NextIntlClientProvider is inherited from (locale)/layout.tsx
  return (
    <AppShell
      user={{
        name: (session.user as { name?: string | null }).name ?? null,
        email: session.user.email,
        image: (session.user as { image?: string | null }).image ?? null,
      }}
      locale={locale}
    >
      {children}
    </AppShell>
  );
}
