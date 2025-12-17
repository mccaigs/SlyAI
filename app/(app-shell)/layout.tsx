import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/shell/app-shell";
import { getLocale } from "next-intl/server";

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

  if (!user?.onboardingCompleted) {
    redirect("/onboarding");
  }

  // Get locale from user profile or detect from request
  const locale = user?.userProfile?.locale || await getLocale();

  return (
    <AppShell
      user={{
        name: (session.user as any).name ?? null,
        email: session.user.email,
        image: (session.user as any).image ?? null,
      }}
      locale={locale}
    >
      {children}
    </AppShell>
  );
}
