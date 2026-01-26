import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import IntlProvider from "@/components/providers/intl-provider";
import { getMessages, getLocale } from "next-intl/server";

export const dynamic = "force-dynamic";

export default async function OnboardingLayout({ children }: { children: ReactNode }) {
  const session = await auth();

  if (!session?.user?.email) {
    redirect("/login");
  }

  // Check if already completed - redirect to app
  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: {
      onboardingCompleted: true,
      userProfile: {
        select: { locale: true }
      }
    },
  });

  if (user?.onboardingCompleted) {
    redirect("/chat");
  }

  // Get locale and messages for i18n
  const locale = user?.userProfile?.locale || await getLocale();
  const messages = await getMessages({ locale });

  return (
    <IntlProvider locale={locale} messages={messages}>
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-3xl px-4 py-8">
          <div className="mb-8 text-center">
            <h1 className="text-2xl font-semibold text-foreground">Welcome to StudentlyAI</h1>
            <p className="mt-2 text-muted-foreground">
              Let&apos;s personalise your experience
            </p>
          </div>
          {children}
        </div>
      </div>
    </IntlProvider>
  );
}
