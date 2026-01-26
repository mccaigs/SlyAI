import { getTranslations } from "next-intl/server";
import { LoginClient } from "./login-client";
import { Suspense } from "react";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const t = await getTranslations("auth.login");

  const translations = {
    title: t("title"),
    subtitle: t("subtitle"),
    emailLabel: t("emailLabel"),
    emailPlaceholder: t("emailPlaceholder"),
    passwordLabel: t("passwordLabel"),
    passwordPlaceholder: t("passwordPlaceholder"),
    submitButton: t("submitButton"),
    noAccount: t("noAccount"),
    signUpLink: t("signUpLink"),
  };

  return (
    <Suspense fallback={
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <div className="h-8 w-48 mx-auto bg-muted animate-pulse rounded" />
            <div className="mt-2 h-4 w-64 mx-auto bg-muted animate-pulse rounded" />
          </div>
        </div>
      </div>
    }>
      <LoginClient translations={translations} />
    </Suspense>
  );
}
