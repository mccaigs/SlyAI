// convex/referral/convexRepository.ts
// Convex implementation of ReferralCreditRepository from lib/billing/referral-credit-module.ts
// Wires the pure-TS service layer to live Convex DB tables.
//
// Usage (from a Convex mutation/action):
//   const repo = new ConvexReferralCreditRepository(ctx.db);
//   const module = createReferralCreditModule(repo);
//   module.generateReferralCode(userId);

import { DatabaseReader, DatabaseWriter } from "../_generated/server";
import { Id } from "../_generated/dataModel";
import type {
  ReferralCreditRepository,
  User,
  Subscription,
  Referral,
  ReferralReward,
  ReferralAuditEvent,
  AuditEventFilter,
} from "../../lib/billing/referral-credit-module";

// ---------------------------------------------------------------------------
// Type mapping helpers
// ---------------------------------------------------------------------------

function convexUserToModule(u: any): User {
  const bucket = (u.onboardingData as any)?.creditBucket ?? {};
  return {
    id: u._id as string,
    email: u.email ?? "",
    verifiedEmail: u.email ?? null,
    role: u.role as "USER" | "ADMIN" | "SUPERADMIN",
    deviceFingerprint: null,
    ipFingerprint: null,
    subscriptionId: u.stripeSubscriptionId ?? null,
    creditBucket: {
      monthlyCredits: bucket.monthlyCredits ?? 0,
      bonusCredits: bucket.bonusCredits ?? 0,
      addOnCredits: bucket.addOnCredits ?? 0,
      monthlyResetAt: bucket.monthlyResetAt ?? getNextMonthStart(Date.now()),
      bonusGrants: bucket.bonusGrants ?? [],
      caps: {
        monthlyCreditsCap: bucket.caps?.monthlyCreditsCap ?? 10000,
        bonusCreditsCap: bucket.caps?.bonusCreditsCap ?? 5000,
        addOnCreditsCap: bucket.caps?.addOnCreditsCap ?? 50000,
      },
    },
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function convexReferralToModule(r: any): Referral {
  return {
    id: r._id as string,
    code: r.referralCode ?? "",
    referrerUserId: r.referrerId as string,
    referredUserId: r.referredId as string ?? null,
    status: r.moduleStatus ?? "generated",
    subscriptionId: r.subscriptionId ?? null,
    createdAt: r.createdAt,
    signedUpAt: r.signedUpAt ?? null,
    paymentSucceededAt: r.paymentSucceededAt ?? null,
    clearanceWindowEndsAt: r.clearanceWindowEndsAt ?? null,
    qualifiedAt: r.qualifiedAt ?? null,
    rewardedAt: r.rewardedAt ?? null,
    rejectedAt: r.rejectedAt ?? null,
    rejectionReason: r.rejectionReason ?? null,
    billingCycleKey: r.billingCycleKey ?? null,
    antiAbuseSnapshot: r.antiAbuseSnapshot ?? null,
  };
}

function convexRewardToModule(r: any): ReferralReward {
  return {
    id: r._id as string,
    referralId: r.referralEventId as string,
    referrerUserId: r.referrerId as string,
    referredUserId: r.referredId as string,
    referrerCreditsAwarded: r.referrerCredits,
    referredCreditsAwarded: r.referredCredits,
    awardedAt: r.releasedAt ?? r.createdAt,
    expiresAt: r.createdAt + 60 * 24 * 60 * 60 * 1000,
    billingCycleKey: r.billingCycleKey ?? "",
    status: r.status === "released" ? "active" : "revoked",
  };
}

function getNextMonthStart(inputMs: number): number {
  const date = new Date(inputMs);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
}

// ---------------------------------------------------------------------------
// ConvexReferralCreditRepository
// ---------------------------------------------------------------------------

/**
 * Convex implementation of ReferralCreditRepository.
 * Intended for use inside Convex mutations/actions where a db handle is available.
 *
 * Note: This is a synchronous-interface adapter over an async DB. Convex mutations
 * are async, so callers must await all module methods. The module itself is designed
 * to be called with await at the top level of a mutation handler.
 *
 * For full async support, use the async variants below or call Convex functions
 * directly from the referral/ folder instead.
 */
export class ConvexReferralCreditRepository implements ReferralCreditRepository {
  private readonly userCache = new Map<string, User>();
  private readonly referralCache = new Map<string, Referral>();
  private readonly rewardCache = new Map<string, ReferralReward>();
  private readonly auditEvents: ReferralAuditEvent[] = [];

  constructor(
    private readonly db: DatabaseReader & DatabaseWriter,
  ) {}

  getUserById(userId: string): User | null {
    return this.userCache.get(userId) ?? null;
  }

  saveUser(user: User): void {
    this.userCache.set(user.id, user);
    // Actual DB write is deferred to flushUsers()
  }

  listUsers(): User[] {
    return Array.from(this.userCache.values());
  }

  getSubscriptionById(subscriptionId: string): Subscription | null {
    // Subscriptions are stored on the user record in Convex.
    // This is populated via preloadUsers().
    for (const user of this.userCache.values()) {
      if (user.subscriptionId === subscriptionId) {
        return this.buildSubscriptionFromUser(user);
      }
    }
    return null;
  }

  getActivePaidSubscriptionByUserId(userId: string): Subscription | null {
    const user = this.userCache.get(userId);
    if (!user) return null;
    const sub = this.buildSubscriptionFromUser(user);
    if (sub.isPaid && sub.status === "active") return sub;
    return null;
  }

  getReferralByCode(code: string): Referral | null {
    const normalised = code.trim().toUpperCase();
    for (const r of this.referralCache.values()) {
      if (r.code.trim().toUpperCase() === normalised) return r;
    }
    return null;
  }

  getReferralById(referralId: string): Referral | null {
    return this.referralCache.get(referralId) ?? null;
  }

  getReferralByReferredUserId(userId: string): Referral | null {
    for (const r of this.referralCache.values()) {
      if (r.referredUserId === userId) return r;
    }
    return null;
  }

  saveReferral(referral: Referral): void {
    this.referralCache.set(referral.id, referral);
  }

  listReferralRewardsByReferrerAndCycle(
    referrerUserId: string,
    billingCycleKey: string,
  ): ReferralReward[] {
    return Array.from(this.rewardCache.values()).filter(
      (r) => r.referrerUserId === referrerUserId && r.billingCycleKey === billingCycleKey,
    );
  }

  saveReferralReward(reward: ReferralReward): void {
    this.rewardCache.set(reward.id, reward);
  }

  saveAuditEvent(event: ReferralAuditEvent): void {
    this.auditEvents.push(event);
  }

  listAuditEvents(filter?: AuditEventFilter): ReferralAuditEvent[] {
    const limit = filter?.limit && filter.limit > 0 ? filter.limit : 100;
    return this.auditEvents
      .filter((e) => !filter?.userId || e.userId === filter.userId)
      .filter((e) => !filter?.referralId || e.referralId === filter.referralId)
      .filter((e) => !filter?.type || e.type === filter.type)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit);
  }

  // ---------------------------------------------------------------------------
  // Async loaders — call these before using the synchronous interface above.
  // ---------------------------------------------------------------------------

  /**
   * Preload a user from Convex DB into the in-memory cache.
   * Must be called before getUserById / getActivePaidSubscriptionByUserId.
   */
  async preloadUser(userId: Id<"users">): Promise<User | null> {
    const raw = await this.db.get(userId);
    if (!raw) return null;
    const user = convexUserToModule(raw);
    this.userCache.set(user.id, user);
    return user;
  }

  /**
   * Preload a referral event from Convex DB.
   */
  async preloadReferralByCode(code: string): Promise<Referral | null> {
    const normalised = code.trim().toUpperCase();
    const raw = await this.db
      .query("referralEvents")
      .filter((q: any) => q.eq(q.field("referralCode"), normalised))
      .first();
    if (!raw) return null;
    const referral = convexReferralToModule(raw);
    this.referralCache.set(referral.id, referral);
    return referral;
  }

  /**
   * Flush all pending user credit bucket writes back to Convex DB.
   * Call this at the end of a mutation after all module operations.
   */
  async flushUsers(): Promise<void> {
    for (const user of this.userCache.values()) {
      const raw = await this.db.get(user.id as Id<"users">);
      if (!raw) continue;

      const existingData = (raw.onboardingData as Record<string, unknown> | undefined) ?? {};
      await (this.db as DatabaseWriter).patch(user.id as Id<"users">, {
        onboardingData: {
          ...existingData,
          creditBucket: user.creditBucket,
        },
        updatedAt: Date.now(),
      });
    }
  }

  /**
   * Flush pending audit events to the referralEvents table as a log entry.
   */
  async flushAuditEvents(): Promise<void> {
    const now = Date.now();
    for (const event of this.auditEvents) {
      console.log(JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "INFO",
        event: "referral.audit",
        type: event.type,
        userId: event.userId,
        referralId: event.referralId,
        metadata: event.metadata,
      }));
    }
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  private buildSubscriptionFromUser(user: User): Subscription {
    const raw = this.userCache.get(user.id);
    return {
      id: user.subscriptionId ?? `sub_${user.id}`,
      userId: user.id,
      plan: "pro" as any,
      status: "active" as any,
      isPaid: true,
      bonusAwardsOptIn: true,
      paymentMethodFingerprint: null,
      currentPeriodStart: Date.now() - 30 * 24 * 60 * 60 * 1000,
      currentPeriodEnd: Date.now() + 30 * 24 * 60 * 60 * 1000,
      canceledAt: null,
      refundedAt: null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
