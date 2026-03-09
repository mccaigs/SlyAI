// app/api/stripe/checkout/route.ts
// Creates Stripe checkout session for subscription purchase
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { getRequiredEnv } from "@/lib/env";

type CheckoutPlanSlug = "pro" | "elite" | "ultimate";
type CheckoutCurrency = "GBP" | "USD" | "EUR";

const DEFAULT_CHECKOUT_CURRENCY: CheckoutCurrency = "GBP";
const SUPPORTED_CURRENCIES = new Set<CheckoutCurrency>(["GBP", "USD", "EUR"]);

const STRIPE_PRICE_ENV_KEYS: Record<
  CheckoutPlanSlug,
  { default: string; byCurrency: Record<CheckoutCurrency, string> }
> = {
  pro: {
    default: "STRIPE_PRICE_PRO",
    byCurrency: {
      GBP: "STRIPE_PRICE_PRO_GBP",
      USD: "STRIPE_PRICE_PRO_USD",
      EUR: "STRIPE_PRICE_PRO_EUR",
    },
  },
  elite: {
    default: "STRIPE_PRICE_ELITE",
    byCurrency: {
      GBP: "STRIPE_PRICE_ELITE_GBP",
      USD: "STRIPE_PRICE_ELITE_USD",
      EUR: "STRIPE_PRICE_ELITE_EUR",
    },
  },
  ultimate: {
    default: "STRIPE_PRICE_ULTIMATE",
    byCurrency: {
      GBP: "STRIPE_PRICE_ULTIMATE_GBP",
      USD: "STRIPE_PRICE_ULTIMATE_USD",
      EUR: "STRIPE_PRICE_ULTIMATE_EUR",
    },
  },
};

interface CheckoutRequestBody {
  priceId?: string;
  plan?: string;
  currency?: string;
  successUrl?: string;
  cancelUrl?: string;
}

function isCheckoutPlanSlug(value: string): value is CheckoutPlanSlug {
  return value === "pro" || value === "elite" || value === "ultimate";
}

function normalizeCurrency(value: string | undefined): CheckoutCurrency {
  const upper = value?.toUpperCase();
  return upper && SUPPORTED_CURRENCIES.has(upper as CheckoutCurrency)
    ? (upper as CheckoutCurrency)
    : DEFAULT_CHECKOUT_CURRENCY;
}

function resolvePriceIdFromPlan(
  plan: CheckoutPlanSlug,
  currency: CheckoutCurrency,
): string | null {
  const config = STRIPE_PRICE_ENV_KEYS[plan];
  const byCurrency = process.env[config.byCurrency[currency]];
  const fallback = process.env[config.default];
  return byCurrency ?? fallback ?? null;
}

/**
 * POST /api/stripe/checkout
 * Creates a Stripe Checkout session for subscription
 *
 * Request body:
 * - priceId: Optional direct Stripe Price ID
 * - plan: Optional plan slug ("pro" | "elite" | "ultimate")
 * - currency: Optional currency ("GBP" | "USD" | "EUR"), defaults to GBP
 * - successUrl: URL to redirect after successful checkout
 * - cancelUrl: URL to redirect if checkout is cancelled
 */
export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized: Must be signed in" },
        { status: 401 },
      );
    }

    const body = (await req.json()) as CheckoutRequestBody;
    const successUrl = body.successUrl;
    const cancelUrl = body.cancelUrl;
    const directPriceId = body.priceId?.trim() ?? "";
    const normalizedCurrency = normalizeCurrency(body.currency);
    const appUrl =
      successUrl && cancelUrl
        ? null
        : getRequiredEnv("NEXT_PUBLIC_APP_URL", process.env.NEXT_PUBLIC_APP_URL);

    let resolvedPriceId = directPriceId;
    let planSlug: CheckoutPlanSlug | undefined;

    if (!resolvedPriceId) {
      const requestedPlan = body.plan?.trim().toLowerCase() ?? "";
      if (!isCheckoutPlanSlug(requestedPlan)) {
        return NextResponse.json(
          {
            error:
              "Missing required pricing fields. Provide priceId or a valid plan (pro|elite|ultimate).",
          },
          { status: 400 },
        );
      }

      planSlug = requestedPlan;
      const mappedPriceId = resolvePriceIdFromPlan(
        planSlug,
        normalizedCurrency,
      );
      if (!mappedPriceId) {
        return NextResponse.json(
          {
            error: `Stripe price is not configured for ${planSlug} (${normalizedCurrency}).`,
          },
          { status: 503 },
        );
      }
      resolvedPriceId = mappedPriceId;
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price: resolvedPriceId,
          quantity: 1,
        },
      ],
      success_url:
        successUrl ||
        `${appUrl}/chat?checkout=success`,
      cancel_url:
        cancelUrl ||
        `${appUrl}/pricing?checkout=cancelled`,
      metadata: {
        userId,
        planSlug: planSlug ?? "",
        currency: normalizedCurrency,
      },
      subscription_data: {
        metadata: {
          userId,
          planSlug: planSlug ?? "",
          currency: normalizedCurrency,
        },
      },
      allow_promotion_codes: true,
      billing_address_collection: "required",
    });

    return NextResponse.json({
      sessionId: session.id,
      url: session.url,
    });
  } catch (error: unknown) {
    console.error("[Stripe Checkout] Error:", error);
    return NextResponse.json(
      { error: "Unable to start checkout right now." },
      { status: 500 },
    );
  }
}
