"use client";

import { useState } from "react";
import { useAction, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Zap, X, Loader2, CreditCard } from "lucide-react";

interface BuyCreditsModalProps {
  open: boolean;
  onClose: () => void;
}

export function BuyCreditsModal({ open, onClose }: BuyCreditsModalProps) {
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const packages = useQuery(api.creditTopups.getTopupPackages);
  const createTopup = useAction(api.creditTopups.createCreditTopup);

  if (!open) return null;

  async function handlePurchase(packageKey: string) {
    setLoadingKey(packageKey);
    setError(null);
    try {
      const result = await createTopup({
        packageKey,
        successUrl: `${window.location.origin}/settings?topup=success`,
        cancelUrl: `${window.location.origin}/settings?topup=cancelled`,
      });
      window.location.href = result.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start checkout. Please try again.");
      setLoadingKey(null);
    }
  }

  function formatPrice(amountGbp: number): string {
    return `£${(amountGbp / 100).toFixed(2)}`;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-lg mx-4 rounded-xl border border-border bg-card shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Buy More Credits</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-3">
          <p className="text-sm text-muted-foreground mb-4">
            Top up your credit balance instantly. Credits never expire and stack on top of your monthly allowance.
          </p>

          {packages === undefined ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : packages === null ? (
            <p className="text-sm text-destructive text-center py-4">
              Unable to load packages. Please try again.
            </p>
          ) : (
            <div className="grid gap-3">
              {packages.map((pkg) => (
                <button
                  key={pkg.packageKey}
                  onClick={() => handlePurchase(pkg.packageKey)}
                  disabled={loadingKey !== null || !pkg.stripePriceId}
                  className="flex items-center justify-between rounded-lg border border-border px-4 py-3.5 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                      <Zap className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{pkg.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {pkg.credits.toLocaleString()} credits
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {formatPrice(pkg.amountGbp)}
                    </span>
                    {loadingKey === pkg.packageKey ? (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    ) : (
                      <CreditCard className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          {error && (
            <p className="text-xs text-destructive mt-2">{error}</p>
          )}

          {packages && packages.some((p) => !p.stripePriceId) && (
            <p className="text-xs text-muted-foreground mt-2">
              Some packages are not yet available. Contact support if this persists.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6">
          <p className="text-xs text-muted-foreground text-center">
            Secure payment via Stripe. Credits are added instantly after payment.
          </p>
        </div>
      </div>
    </div>
  );
}
