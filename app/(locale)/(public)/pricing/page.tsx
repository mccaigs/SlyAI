"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

interface PlanPrice {
  currency: string;
  amount: number;
  displayPrice: string;
}

interface Plan {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  isHighlighted: boolean;
  isFairUse: boolean;
  displayOrder: number;
  prices: PlanPrice[];
  selectedPrice: PlanPrice | null;
}

interface PlansResponse {
  plans: Plan[];
  currency: string;
}

export default function PricingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [currency, setCurrency] = useState<string>("GBP");
  const [isLoading, setIsLoading] = useState(true);
  const t = useTranslations("pricing");

  useEffect(() => {
    async function fetchPlans() {
      try {
        setIsLoading(true);

        // Detect currency
        const currencyRes = await fetch("/api/currency/detect");
        const currencyData = await currencyRes.json();
        setCurrency(currencyData.currency);

        // Fetch plans
        const plansRes = await fetch(`/api/plans?currency=${currencyData.currency}`);
        const plansData: PlansResponse = await plansRes.json();
        setPlans(plansData.plans);
      } catch (error) {
        console.error("Failed to fetch plans:", error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchPlans();
  }, []);

  const handleCheckout = async (planSlug: string, selectedCurrency: string) => {
    try {
      setLoading(planSlug);
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: planSlug, currency: selectedCurrency }),
      });

      if (!response.ok) {
        throw new Error("Failed to start checkout");
      }

      const data = await response.json();
      if (data.url) {
        router.push(data.url);
      }
    } catch (error) {
      console.error(error);
      setLoading(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mx-auto w-full max-w-screen-xl">
          <div className="animate-pulse">
            <div className="h-8 w-64 bg-muted rounded mb-2" />
            <div className="h-4 w-96 bg-muted rounded" />
            <div className="mt-6 grid gap-4 sm:mt-8 sm:gap-6 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-96 bg-muted rounded-2xl" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground sm:text-2xl">{t("title")}</h1>
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">
              {t("subtitle")}
            </p>
          </div>
          <div className="text-sm text-muted-foreground">
            Currency: <span className="font-semibold text-foreground">{currency}</span>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:mt-8 sm:gap-6 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`flex flex-col rounded-2xl border bg-gradient-to-b from-background/80 to-background/40 p-4 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md ${plan.isHighlighted
                  ? "border-orange-500/70 ring-1 ring-orange-500/40"
                  : "border-border/70"
                }`}
            >
              <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <span>{plan.name}</span>
                {plan.isHighlighted && (
                  <span className="rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-semibold text-orange-500">
                    {t("plans.pro.highlight")}
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-semibold text-foreground">
                  {plan.selectedPrice?.displayPrice || "N/A"}
                </span>
                <span className="text-xs text-muted-foreground">{t("perMonth")}</span>
              </div>
              {plan.description && (
                <p className="mt-2 text-xs text-muted-foreground">{plan.description}</p>
              )}
              {plan.isFairUse && (
                <div className="mt-2 rounded-full bg-purple-500/10 px-2 py-0.5 text-[10px] font-semibold text-purple-500 inline-block">
                  Fair Use Unlimited
                </div>
              )}
              <button
                type="button"
                disabled={!!loading}
                onClick={() => handleCheckout(plan.slug, currency)}
                className={`mt-4 w-full rounded-full px-3 py-1.5 text-xs font-medium transition ${plan.isHighlighted
                    ? "bg-orange-500 text-white hover:bg-orange-500/90"
                    : "border border-border text-foreground hover:bg-muted"
                  } ${loading === plan.slug ? "opacity-50 cursor-wait" : ""}`}
              >
                {loading === plan.slug ? t("processing") : t("getStarted")}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground sm:mt-8">
          {t("footer")}
        </p>
      </div>
    </div>
  );
}
