"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const plans = [
  // Free plan removed
  {
    name: "Basic",
    price: "£9.99",
    highlight: false,
    description: "For light weekly coursework and revision.",
    features: [
      "50 DeepSearches per month",
      "Faster response priority",
      "Export notes & citations",
    ],
  },
  {
    name: "Pro",
    price: "£19.99",
    highlight: true,
    description: "Best for active students across multiple modules.",
    features: [
      "200 DeepSearches per month",
      "Priority access to new agents",
      "Group workspaces & shared agents",
    ],
  },
  {
    name: "Elite",
    price: "£29.99",
    highlight: false,
    description: "Heavy research, projects and dissertations.",
    features: [
      "500 DeepSearches per month",
      "Advanced research agents",
      "Long-context essay support",
    ],
  },
  {
    name: "VIP",
    price: "£39.99",
    highlight: false,
    description: "For power users and student creators.",
    features: [
      "1,000 DeepSearches per month",
      "Priority email support",
      "Early access to new features",
    ],
  },
  {
    name: "MAX",
    price: "£49.99",
    highlight: false,
    description: "Maximum headroom for intensive academic use.",
    features: [
      "Unlimited DeepSearches (fair use)",
      "Highest priority queueing",
      "Collaborative workspaces for groups",
    ],
  },
];

export default function PricingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);

  const handleCheckout = async (planName: string) => {
    try {
      setLoading(planName);
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: planName.toLowerCase() }),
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

  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Pricing</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">
          Choose a plan that grows with your studies.
        </p>

        <div className="mt-6 grid gap-4 sm:mt-8 sm:gap-6 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col rounded-2xl border bg-gradient-to-b from-background/80 to-background/40 p-4 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-md ${plan.highlight
                  ? "border-orange-500/70 ring-1 ring-orange-500/40"
                  : "border-border/70"
                }`}
            >
              <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <span>{plan.name}</span>
                {plan.highlight && (
                  <span className="rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-semibold text-orange-500">
                    Most popular
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-semibold text-foreground">
                  {plan.price}
                </span>
                <span className="text-xs text-muted-foreground">/ month</span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {plan.description}
              </p>
              <ul className="mt-3 flex-1 space-y-1.5 text-xs text-foreground/80">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-1.5">
                    <span className="mt-[3px] h-1.5 w-1.5 rounded-full bg-orange-400/80" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={!!loading}
                onClick={() => handleCheckout(plan.name)}
                className={`mt-4 w-full rounded-full px-3 py-1.5 text-xs font-medium transition ${plan.highlight
                    ? "bg-orange-500 text-white hover:bg-orange-500/90"
                    : "border border-border text-foreground hover:bg-muted"
                  } ${loading === plan.name ? "opacity-50 cursor-wait" : ""}`}
              >
                {loading === plan.name ? "Processing..." : "Get started"}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground sm:mt-8">
          All prices in GBP. Usage limits and plan guards are enforced via
          Stripe subscriptions and search credits.
        </p>
      </div>
    </div>
  );
}
