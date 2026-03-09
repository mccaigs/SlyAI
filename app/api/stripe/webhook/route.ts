// app/api/stripe/webhook/route.ts
// Stripe webhook handler for subscription lifecycle events
import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { fetchMutation } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import Stripe from "stripe";
import { logError, logInfo, generateCorrelationId } from "@/lib/error-tracking";

// Disable body parsing - we need the raw body for signature verification
export const runtime = "nodejs";

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;
const stripeWebhookEventsApi = (api as any).stripeWebhookEvents;

/**
 * Map Stripe price IDs to plan slugs
 * Active paid tiers only: Pro, Elite, Ultimate.
 * Legacy tiers (basic/vip/max) are intentionally excluded.
 */
const PRICE_TO_PLAN_ENTRIES: Array<[string | undefined, string]> = [
  [process.env.STRIPE_PRICE_PRO, "pro"],
  [process.env.STRIPE_PRICE_ELITE, "elite"],
  [process.env.STRIPE_PRICE_ULTIMATE, "ultimate"],
  [process.env.STRIPE_PRICE_PRO_GBP, "pro"],
  [process.env.STRIPE_PRICE_PRO_USD, "pro"],
  [process.env.STRIPE_PRICE_PRO_EUR, "pro"],
  [process.env.STRIPE_PRICE_ELITE_GBP, "elite"],
  [process.env.STRIPE_PRICE_ELITE_USD, "elite"],
  [process.env.STRIPE_PRICE_ELITE_EUR, "elite"],
  [process.env.STRIPE_PRICE_ULTIMATE_GBP, "ultimate"],
  [process.env.STRIPE_PRICE_ULTIMATE_USD, "ultimate"],
  [process.env.STRIPE_PRICE_ULTIMATE_EUR, "ultimate"],
];

const PRICE_TO_PLAN: Record<string, string> = PRICE_TO_PLAN_ENTRIES.reduce(
  (acc, [priceId, planSlug]) => {
    if (typeof priceId === "string" && priceId.length > 0) {
      acc[priceId] = planSlug;
    }
    return acc;
  },
  {} as Record<string, string>,
);

/**
 * Get plan slug from Stripe subscription
 */
function getPlanFromSubscription(
  subscription: Stripe.Subscription,
): string | undefined {
  if (Object.keys(PRICE_TO_PLAN).length === 0) {
    logError(
      `[Webhook] PRICE_TO_PLAN mapping is empty for subscription ${subscription.id}. Plan unchanged.`,
      new Error("Empty price mapping"),
      {
        correlationId: generateCorrelationId(),
        path: "/api/stripe/webhook",
        action: "resolve_plan",
        errorType: "CONFIG_ERROR",
      },
    );
    return undefined;
  }

  const priceId = subscription.items.data[0]?.price?.id;
  if (!priceId) {
    logError(
      `[Webhook] Missing Stripe price ID on subscription ${subscription.id}. Plan unchanged.`,
      new Error("Missing price ID"),
      {
        correlationId: generateCorrelationId(),
        path: "/api/stripe/webhook",
        action: "resolve_plan",
        errorType: "CONFIG_ERROR",
      },
    );
    return undefined;
  }

  const mappedPlan = PRICE_TO_PLAN[priceId];
  if (mappedPlan) {
    return mappedPlan;
  }

  logError(
    `[Webhook] Unknown Stripe price ID ${priceId} on subscription ${subscription.id}. Plan unchanged.`,
    new Error("Unknown price ID"),
    {
      correlationId: generateCorrelationId(),
      path: "/api/stripe/webhook",
      action: "resolve_plan",
      errorType: "CONFIG_ERROR",
    },
  );
  return undefined;
}

export async function POST(req: NextRequest) {
  const correlationId = generateCorrelationId();

  if (!WEBHOOK_SECRET) {
    logError(
      "[Webhook] STRIPE_WEBHOOK_SECRET not configured",
      new Error("Missing webhook secret"),
      {
        correlationId,
        path: "/api/stripe/webhook",
        action: "webhook_auth",
      },
    );
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 500 },
    );
  }

  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    logError(
      "[Webhook] Missing Stripe signature header",
      new Error("Missing signature"),
      {
        correlationId,
        path: "/api/stripe/webhook",
        action: "webhook_auth",
        errorType: "AUTH_ERROR",
      },
    );
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, WEBHOOK_SECRET);
  } catch (err: unknown) {
    logError("[Webhook] Signature verification failed", err, {
      correlationId,
      path: "/api/stripe/webhook",
      action: "webhook_verify",
      errorType: "AUTH_ERROR",
    });
    return NextResponse.json(
      { error: `Webhook signature verification failed` },
      { status: 400 },
    );
  }

  logInfo("[Webhook] Received event", {
    action: `event:${event.type}`,
    correlationId,
  });

  const claimResult = await fetchMutation(
    stripeWebhookEventsApi.claimProcessing,
    {
      stripeEventId: event.id,
      eventType: event.type,
    },
  );

  if (claimResult.status === "already_processed") {
    logInfo("[Webhook] Duplicate event already processed", {
      action: `event:${event.type}`,
      correlationId,
    });
    return NextResponse.json({ received: true, duplicate: true });
  }

  if (claimResult.status === "already_processing") {
    logInfo("[Webhook] Duplicate event already processing", {
      action: `event:${event.type}`,
      correlationId,
    });
    return NextResponse.json(
      {
        error: "Event already processing",
        correlationId,
      },
      { status: 409 },
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(session);
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionUpdated(subscription);
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionDeleted(subscription);
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        await handlePaymentFailed(invoice);
        break;
      }

      default:
        logInfo("[Webhook] Unhandled event type", {
          action: `event:${event.type}`,
          correlationId,
        });
    }

    await fetchMutation(stripeWebhookEventsApi.markProcessed, {
      stripeEventId: event.id,
    });

    return NextResponse.json({ received: true });
  } catch (error: unknown) {
    try {
      await fetchMutation(stripeWebhookEventsApi.releaseProcessing, {
        stripeEventId: event.id,
      });
    } catch (releaseError: unknown) {
      logError("[Webhook] Failed to release event processing lease", releaseError, {
        correlationId,
        path: "/api/stripe/webhook",
        action: "webhook_release_processing",
        errorType: "PROCESSING_ERROR",
      });
    }

    // CRITICAL: Webhook received but processing failed
    // Log for manual recovery - Stripe will retry
    logError(`[Webhook] Error handling ${event.type}`, error, {
      correlationId,
      path: "/api/stripe/webhook",
      action: "webhook_process",
      errorType: "PROCESSING_ERROR",
    });

    // Return 500 to trigger Stripe retry
    // Do NOT return 200 - we need Stripe to retry
    return NextResponse.json(
      {
        error: "Processing failed",
        correlationId,
      },
      { status: 500 },
    );
  }
}

/**
 * Handle checkout.session.completed
 * Routes to credit top-up fulfillment or subscription activation based on session type.
 */
async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "webhook_processing",
      type: "checkout.session.completed",
      mode: session.mode,
      metadataType: session.metadata?.type,
    }),
  );

  // Route credit top-up sessions separately
  if (session.mode === "payment" && session.metadata?.type === "credit_topup") {
    await handleCreditTopupCompleted(session);
    return;
  }

  // --- Subscription checkout path (unchanged) ---
  const userId = session.metadata?.userId;
  const customerId = session.customer as string;
  const subscriptionId = session.subscription as string;

  if (!userId) {
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "ERROR",
        event: "webhook_missing_field",
        type: "checkout.session.completed",
        field: "userId",
      }),
    );
    throw new Error("Missing userId in checkout metadata");
  }

  if (!customerId) {
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "ERROR",
        event: "webhook_missing_field",
        type: "checkout.session.completed",
        field: "customerId",
      }),
    );
    throw new Error("Missing customer ID");
  }

  // Get subscription details
  let planSlug: string | undefined;
  let periodEnd: number | undefined;

  if (subscriptionId) {
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    planSlug = getPlanFromSubscription(subscription);
    periodEnd = subscription.current_period_end * 1000; // Convert to milliseconds
  }

  // Associate Stripe customer with user in Convex
  await fetchMutation(api.subscriptions.associateStripeCustomer, {
    userId,
    stripeCustomerId: customerId,
    stripeSubscriptionId: subscriptionId,
    subscriptionStatus: "active",
    planSlug,
    periodEnd,
  });

  // Send subscription confirmation email (fire-and-forget, never blocks webhook)
  if (planSlug) {
    try {
      const customer = await stripe.customers.retrieve(customerId);
      const email =
        !customer.deleted && "email" in customer ? customer.email : null;
      const firstName =
        !customer.deleted && "name" in customer && customer.name
          ? customer.name.split(" ")[0]
          : undefined;

      const PLAN_CREDITS: Record<string, number> = {
        pro: 800,
        elite: 2000,
        ultimate: 4000,
      };
      const credits = PLAN_CREDITS[planSlug];

      if (email && credits !== undefined) {
        await fetch(
          `${process.env.NEXT_PUBLIC_APP_URL}/api/email/subscription-confirmation`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-internal-secret": process.env.INTERNAL_API_SECRET ?? "",
            },
            body: JSON.stringify({ email, firstName, planName: planSlug, credits }),
          },
        );
      }
    } catch (emailError) {
      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: "ERROR",
          event: "subscription_confirmation_email_failed",
          planSlug,
          error: emailError instanceof Error ? emailError.message : String(emailError),
        }),
      );
    }
  }

  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "webhook_completed",
      type: "checkout.session.completed",
      planSlug,
    }),
  );
}

/**
 * Handle credit top-up checkout.session.completed
 * Fulfils the pending creditTopups record and grants credits to the user.
 */
async function handleCreditTopupCompleted(session: Stripe.Checkout.Session) {
  const stripeSessionId = session.id;
  const convexUserId = session.metadata?.convexUserId;

  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "webhook_processing",
      type: "credit_topup.checkout.completed",
      stripeSessionId: stripeSessionId.substring(0, 12) + "...",
      packageKey: session.metadata?.packageKey,
    }),
  );

  await fetchMutation(api.creditTopups.fulfillCreditTopup, {
    stripeSessionId,
    convexUserId,
  });

  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "webhook_completed",
      type: "credit_topup.checkout.completed",
      packageKey: session.metadata?.packageKey,
      credits: session.metadata?.credits,
    }),
  );
}

/**
 * Handle customer.subscription.updated
 * Updates subscription status (active, past_due, canceled, etc.)
 */
async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "webhook_processing",
      type: "customer.subscription.updated",
    }),
  );

  const customerId = subscription.customer as string;
  const subscriptionId = subscription.id;
  const status = subscription.status;
  const planSlug = getPlanFromSubscription(subscription);
  const periodEnd = subscription.current_period_end * 1000;

  await fetchMutation(api.subscriptions.updateSubscriptionFromWebhook, {
    stripeCustomerId: customerId,
    stripeSubscriptionId: subscriptionId,
    subscriptionStatus: status,
    planSlug,
    periodEnd,
  });

  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "webhook_completed",
      type: "customer.subscription.updated",
      status,
      planSlug,
    }),
  );
}

/**
 * Handle customer.subscription.deleted
 * Marks subscription as canceled
 */
async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "webhook_processing",
      type: "customer.subscription.deleted",
    }),
  );

  const customerId = subscription.customer as string;
  const subscriptionId = subscription.id;

  await fetchMutation(api.subscriptions.updateSubscriptionFromWebhook, {
    stripeCustomerId: customerId,
    stripeSubscriptionId: subscriptionId,
    subscriptionStatus: "canceled",
  });

  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "webhook_completed",
      type: "customer.subscription.deleted",
    }),
  );
}

/**
 * Handle invoice.payment_failed
 * Updates status to past_due
 */
async function handlePaymentFailed(invoice: Stripe.Invoice) {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "webhook_processing",
      type: "invoice.payment_failed",
    }),
  );

  const customerId = invoice.customer as string;
  const subscriptionId = invoice.subscription as string;

  if (!subscriptionId) {
    console.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "INFO",
        event: "webhook_skipped",
        type: "invoice.payment_failed",
        reason: "no_subscription_id",
      }),
    );
    return;
  }

  await fetchMutation(api.subscriptions.handlePaymentFailed, {
    stripeCustomerId: customerId,
    stripeSubscriptionId: subscriptionId,
  });

  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "INFO",
      event: "webhook_completed",
      type: "invoice.payment_failed",
    }),
  );
}
