"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useSignUp } from "@clerk/nextjs";

interface RegisterClientProps {
  translations: {
    title: string;
    subtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    submitButton: string;
    creating: string;
    hasAccount: string;
    signInLink: string;
  };
}

export function RegisterClient({ translations: t }: RegisterClientProps) {
  const { isLoaded, signUp, setActive } = useSignUp();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const checkoutPlan = searchParams.get("checkoutPlan");
  const callbackUrl = searchParams.get("callbackUrl");
  const signInHref = callbackUrl
    ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
    : "/login";
  const postLoginRedirectUrl = callbackUrl
    ? `/post-login?callbackUrl=${encodeURIComponent(callbackUrl)}`
    : "/post-login";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;

    const turnstileResponse = document.querySelector<HTMLInputElement>(
      'input[name="cf-turnstile-response"]',
    );

    if (turnstileResponse && !turnstileResponse.value) {
      setError("Please complete the human verification check before creating your account.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const result = await signUp.create({
        emailAddress: email,
        password,
      });
      
      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
        router.push(postLoginRedirectUrl as any);
      } else if (result.status === "missing_requirements") {
        setError(
          checkoutPlan
            ? "Please verify your email to continue checkout, then sign in again."
            : "Please verify your email to finish creating your account, then sign in.",
        );
      } else {
        setError("Sign up failed. Please try again.");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Registration failed";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-foreground">{t.title}</h1>
          <p className="mt-2 text-muted-foreground">{t.subtitle}</p>
          {checkoutPlan && (
            <p className="mt-2 text-sm text-muted-foreground">
              Create your account to continue with the {checkoutPlan.charAt(0).toUpperCase() + checkoutPlan.slice(1)} plan.
            </p>
          )}
        </div>

        {error && (
          <div className="rounded-md bg-red-500/10 border border-red-500/20 p-3 text-sm text-red-500">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-foreground"
            >
              {t.emailLabel}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder={t.emailPlaceholder}
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-foreground"
            >
              {t.passwordLabel}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder={t.passwordPlaceholder}
            />
          </div>

          <div id="clerk-captcha" />

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {submitting ? t.creating : t.submitButton}
          </button>
        </form>

        <div className="text-center text-sm text-muted-foreground">
          {t.hasAccount}{" "}
          <Link href={signInHref as any} className="text-primary hover:underline">
            {t.signInLink}
          </Link>
        </div>
      </div>
    </div>
  );
}
