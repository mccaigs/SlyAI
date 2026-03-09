"use client";

import { useState } from "react";
import { CreditCard, Zap } from "lucide-react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { BuyCreditsModal } from "./buy-credits-modal";

function formatPlanName(plan: string | null | undefined): string {
  if (!plan) return "Free";
  return plan.charAt(0).toUpperCase() + plan.slice(1);
}

function formatStatus(status: string | null | undefined): string {
  if (!status) return "Active";
  switch (status) {
    case "active":
      return "Active";
    case "canceled":
      return "Cancelled";
    case "past_due":
      return "Past Due";
    case "trialing":
      return "Trial";
    default:
      return status.charAt(0).toUpperCase() + status.slice(1);
  }
}

export function AccountSection() {
  const [topupOpen, setTopupOpen] = useState(false);
  const user = useQuery(api.users.getMe);
  const subscription = useQuery(api.subscriptions.getMySubscription);
  const usage = useQuery(api.usageEnforcement.getMyUsage);

  if (!user) return null;

  const hasSubscription = subscription?.isValid ?? false;
  const displayPlan = hasSubscription
    ? subscription?.plan ?? user.plan
    : "free";
  const plan = formatPlanName(displayPlan);
  const subscriptionStatus = subscription?.subscriptionStatus;
  const showStatusBadge = !!subscriptionStatus;
  const statusBadgeClassName = hasSubscription
    ? "bg-primary/10 text-primary"
    : "bg-muted text-muted-foreground";

  return (
    <>
      <section className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <CreditCard className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-lg font-medium text-foreground">
            Account &amp; Subscription
          </h2>
        </div>

        <div className="space-y-4">
          {/* Current Plan */}
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
            <div>
              <span className="text-xs text-muted-foreground">Current Plan</span>
              <div className="flex items-center gap-2 mt-0.5">
                <p className="text-sm font-medium">{plan}</p>
                {showStatusBadge && (
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClassName}`}>
                    {formatStatus(subscriptionStatus)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Credit usage */}
          {hasSubscription && usage && (
            <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
              <div>
                <span className="text-xs text-muted-foreground">Credits used this month</span>
                <p className="text-sm font-medium mt-0.5">
                  {Math.round(usage.totalCredits).toLocaleString()} credits
                </p>
              </div>
              <button
                onClick={() => setTopupOpen(true)}
                className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <Zap className="h-3.5 w-3.5" />
                Buy More Credits
              </button>
            </div>
          )}

          {/* Buy credits prompt for subscribed users without usage data yet */}
          {hasSubscription && !usage && (
            <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
              <div>
                <span className="text-xs text-muted-foreground">Need more credits?</span>
                <p className="text-sm font-medium mt-0.5">Top up your balance instantly</p>
              </div>
              <button
                onClick={() => setTopupOpen(true)}
                className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <Zap className="h-3.5 w-3.5" />
                Buy More Credits
              </button>
            </div>
          )}

          {/* Upgrade prompt for free users */}
          {!hasSubscription && (
            <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
              <p className="text-sm font-medium text-foreground">
                Upgrade your plan
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Access advanced features, higher usage limits, and priority support with a paid plan.
              </p>
            </div>
          )}
        </div>

        <p className="text-xs text-muted-foreground mt-4">
          Billing and subscription changes are managed through your account dashboard. Contact support if you need assistance.
        </p>
      </section>

      <BuyCreditsModal open={topupOpen} onClose={() => setTopupOpen(false)} />
    </>
  );
}
