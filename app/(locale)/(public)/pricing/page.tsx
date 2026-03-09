"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type PlanSlug = "pro" | "elite" | "ultimate";

const CHECKOUT_ERROR_MESSAGE = "Unable to start checkout right now. Please try again.";

interface PricingPlanCard {
  slug: PlanSlug;
  name: string;
  monthlyPriceGbp: number;
  monthlyCredits: number;
  audienceDescription: string;
  isMostPopular?: boolean;
}

const PRICING_PLANS: PricingPlanCard[] = [
  {
    slug: "pro",
    name: "Pro",
    monthlyPriceGbp: 19,
    monthlyCredits: 800,
    audienceDescription: "Perfect for students needing lightweight help",
  },
  {
    slug: "elite",
    name: "Elite",
    monthlyPriceGbp: 29,
    monthlyCredits: 2000,
    audienceDescription: "Ideal for heavy coursework and serious research",
    isMostPopular: true,
  },
  {
    slug: "ultimate",
    name: "Ultimate",
    monthlyPriceGbp: 39,
    monthlyCredits: 4000,
    audienceDescription:
      "Best for advanced projects and extended context support",
  },
];

export default function PricingPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loadingPlan, setLoadingPlan] = useState<PlanSlug | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const autoCheckoutStartedRef = useRef(false);

  const requestedCheckoutPlan = searchParams.get("checkoutPlan");
  const shouldAutoCheckout = searchParams.get("checkout") === "1";

  const buildCheckoutCallbackUrl = (plan: PlanSlug) =>
    `/pricing?checkout=1&checkoutPlan=${plan}`;

  const buildRegisterUrl = (plan: PlanSlug) =>
    `/register?checkoutPlan=${plan}&callbackUrl=${encodeURIComponent(buildCheckoutCallbackUrl(plan))}`;

  const isPlanSlug = (value: string | null): value is PlanSlug => {
    return value === "pro" || value === "elite" || value === "ultimate";
  };

  const handleCheckout = async (plan: PlanSlug) => {
    if (isLoaded && !isSignedIn) {
      router.push(buildRegisterUrl(plan) as any);
      return;
    }

    try {
      setCheckoutError(null);
      setLoadingPlan(plan);

      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, currency: "GBP" }),
      });

      if (response.status === 401) {
        router.push(buildRegisterUrl(plan) as any);
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => null) as { error?: string } | null;
        setCheckoutError(data?.error || CHECKOUT_ERROR_MESSAGE);
        return;
      }

      const data: { url?: string } = await response.json();
      if (data.url) {
        router.push(data.url as any);
        return;
      }

      setCheckoutError(CHECKOUT_ERROR_MESSAGE);
    } catch (error) {
      console.error("Checkout failed", error);
      setCheckoutError(CHECKOUT_ERROR_MESSAGE);
    } finally {
      setLoadingPlan(null);
    }
  };

  useEffect(() => {
    if (
      !isLoaded ||
      !isSignedIn ||
      !shouldAutoCheckout ||
      !isPlanSlug(requestedCheckoutPlan) ||
      autoCheckoutStartedRef.current
    ) {
      return;
    }

    autoCheckoutStartedRef.current = true;
    void handleCheckout(requestedCheckoutPlan);
  }, [isLoaded, isSignedIn, requestedCheckoutPlan, shouldAutoCheckout]);

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
              Pricing
            </h1>
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">
              Choose the plan that matches your workload.
            </p>
          </div>
          <Link
            href="/chat"
            className="rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted"
          >
            Open App
          </Link>
        </div>

        {checkoutError && (
          <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {checkoutError}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 lg:grid-cols-3 lg:max-w-5xl lg:mx-auto">
          {PRICING_PLANS.map((plan) => (
            <article
              key={plan.slug}
              className={`flex flex-col rounded-2xl border bg-gradient-to-b from-background/90 to-background/40 p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md ${
                plan.isMostPopular
                  ? "border-orange-500/70 ring-1 ring-orange-500/35"
                  : "border-border/70"
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  {plan.name}
                </h2>
                {plan.isMostPopular && (
                  <span className="rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-orange-600">
                    Most Popular
                  </span>
                )}
              </div>

              <div className="flex items-end gap-1">
                <span className="text-3xl font-semibold text-foreground">
                  {`\u00A3${plan.monthlyPriceGbp}`}
                </span>
                <span className="pb-1 text-sm text-muted-foreground">
                  /month
                </span>
              </div>

              <p className="mt-3 text-sm font-medium text-foreground">
                {plan.monthlyCredits.toLocaleString()} monthly credits
              </p>

              <p className="mt-1 text-sm text-muted-foreground">
                Access to all AI models
              </p>

              <p className="mt-2 text-sm text-muted-foreground">
                {plan.audienceDescription}
              </p>

              <Link
                href="/register"
                className="mt-3 text-xs font-medium text-orange-600 underline-offset-4 hover:underline"
              >
                Invite a friend and earn 250 bonus credits when they subscribe.
              </Link>

              <button
                type="button"
                disabled={loadingPlan !== null}
                onClick={() => handleCheckout(plan.slug)}
                className={`mt-6 w-full rounded-full px-4 py-2 text-sm font-medium transition ${
                  plan.isMostPopular
                    ? "bg-orange-500 text-white hover:bg-orange-500/90"
                    : "border border-border text-foreground hover:bg-muted"
                } ${loadingPlan === plan.slug ? "cursor-wait opacity-60" : ""}`}
              >
                {loadingPlan === plan.slug ? "Processing..." : "Get Started"}
              </button>
            </article>
          ))}
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground sm:mt-8">
          Credits renew monthly. Higher tiers include more credits for advanced
          AI models. See documentation for model multipliers.
        </p>
      </div>
    </div>
  );
}
