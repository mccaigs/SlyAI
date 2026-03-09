import { mutation } from "./_generated/server";
import { v } from "convex/values";

const PROCESSING_LEASE_MS = 5 * 60 * 1000;

export const claimProcessing = mutation({
  args: {
    stripeEventId: v.string(),
    eventType: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const leaseExpiresAt = now + PROCESSING_LEASE_MS;
    const db = ctx.db as any;

    const existingRows = await db
      .query("stripeWebhookEvents")
      .withIndex("by_stripeEventId", (q: any) => q.eq("stripeEventId", args.stripeEventId))
      .collect();

    const processedRow = existingRows.find((row: any) => row.status === "processed");
    if (processedRow) {
      return {
        status: "already_processed" as const,
        leaseExpiresAt: processedRow.processedAt ?? null,
      };
    }

    const activeProcessingRow = existingRows.find(
      (row: any) =>
        row.status === "processing" &&
        typeof row.processingLeaseExpiresAt === "number" &&
        row.processingLeaseExpiresAt > now,
    );

    if (activeProcessingRow) {
      return {
        status: "already_processing" as const,
        leaseExpiresAt: activeProcessingRow.processingLeaseExpiresAt,
      };
    }

    const reusableRow = existingRows[0];

    if (reusableRow) {
      await db.patch(reusableRow._id, {
        eventType: args.eventType,
        status: "processing",
        processingLeaseExpiresAt: leaseExpiresAt,
        claimedAt: now,
        processedAt: undefined,
        updatedAt: now,
      });
    } else {
      await db.insert("stripeWebhookEvents", {
        stripeEventId: args.stripeEventId,
        eventType: args.eventType,
        status: "processing",
        processingLeaseExpiresAt: leaseExpiresAt,
        claimedAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }

    return {
      status: "claimed" as const,
      leaseExpiresAt,
    };
  },
});

export const markProcessed = mutation({
  args: {
    stripeEventId: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const db = ctx.db as any;
    const rows = await db
      .query("stripeWebhookEvents")
      .withIndex("by_stripeEventId", (q: any) => q.eq("stripeEventId", args.stripeEventId))
      .collect();

    if (rows.length === 0) {
      throw new Error(`Stripe webhook event not claimed: ${args.stripeEventId}`);
    }

    await Promise.all(
      rows.map((row: any) =>
        db.patch(row._id, {
          status: "processed",
          processingLeaseExpiresAt: undefined,
          processedAt: now,
          updatedAt: now,
        }),
      ),
    );

    return { success: true };
  },
});

export const releaseProcessing = mutation({
  args: {
    stripeEventId: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const db = ctx.db as any;
    const rows = await db
      .query("stripeWebhookEvents")
      .withIndex("by_stripeEventId", (q: any) => q.eq("stripeEventId", args.stripeEventId))
      .collect();

    await Promise.all(
      rows
        .filter((row: any) => row.status === "processing")
        .map((row: any) =>
          db.patch(row._id, {
            processingLeaseExpiresAt: now - 1,
            updatedAt: now,
          }),
        ),
    );

    return { success: true };
  },
});
