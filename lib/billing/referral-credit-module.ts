import { randomUUID } from "node:crypto";
import {
  generateCorrelationId,
  logError,
  logInfo,
  logWarn,
} from "../error-tracking";

export type UUID = string;

export type PlanSlug = "pro" | "elite" | "ultimate";

export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | "unpaid"
  | "incomplete"
  | "incomplete_expired"
  | "paused";

export type ReferralStatus =
  | "generated"
  | "pending_payment"
  | "clearance_pending"
  | "rewarded"
  | "rejected";

export type BonusCreditSource =
  | "referral"
  | "training_opt_in"
  | "admin_override";

export type ReferralRewardStatus = "active" | "expired" | "revoked";

export interface BonusCreditGrant {
  id: UUID;
  source: BonusCreditSource;
  amount: number;
  remaining: number;
  awardedAt: number;
  expiresAt: number;
  referralId?: UUID;
  metadata?: Record<string, string>;
}

export interface CreditBucket {
  monthlyCredits: number;
  bonusCredits: number;
  addOnCredits: number;
  monthlyResetAt: number;
  bonusGrants: BonusCreditGrant[];
  caps: {
    monthlyCreditsCap: number;
    bonusCreditsCap: number;
    addOnCreditsCap: number;
  };
}

export interface User {
  id: UUID;
  email: string;
  verifiedEmail: string | null;
  role: "USER" | "ADMIN" | "SUPERADMIN";
  deviceFingerprint: string | null;
  ipFingerprint: string | null;
  subscriptionId: string | null;
  creditBucket: CreditBucket;
  createdAt: number;
  updatedAt: number;
}

export interface Subscription {
  id: string;
  userId: UUID;
  plan: PlanSlug;
  status: SubscriptionStatus;
  isPaid: boolean;
  bonusAwardsOptIn: boolean;
  paymentMethodFingerprint: string | null;
  currentPeriodStart: number;
  currentPeriodEnd: number;
  canceledAt: number | null;
  refundedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ReferralAntiAbuseSnapshot {
  referrerVerifiedEmail: string | null;
  referredVerifiedEmail: string | null;
  referrerPaymentMethodFingerprint: string | null;
  referredPaymentMethodFingerprint: string | null;
  referrerDeviceFingerprint: string | null;
  referredDeviceFingerprint: string | null;
  referrerIpFingerprint: string | null;
  referredIpFingerprint: string | null;
}

export interface Referral {
  id: UUID;
  code: string;
  referrerUserId: UUID;
  referredUserId: UUID | null;
  status: ReferralStatus;
  subscriptionId: string | null;
  createdAt: number;
  signedUpAt: number | null;
  paymentSucceededAt: number | null;
  clearanceWindowEndsAt: number | null;
  qualifiedAt: number | null;
  rewardedAt: number | null;
  rejectedAt: number | null;
  rejectionReason: string | null;
  billingCycleKey: string | null;
  antiAbuseSnapshot: ReferralAntiAbuseSnapshot | null;
}

export interface ReferralReward {
  id: UUID;
  referralId: UUID;
  referrerUserId: UUID;
  referredUserId: UUID;
  referrerCreditsAwarded: number;
  referredCreditsAwarded: number;
  awardedAt: number;
  expiresAt: number;
  billingCycleKey: string;
  status: ReferralRewardStatus;
}

export interface CreditBalance {
  monthlyCredits: number;
  bonusCredits: number;
  addOnCredits: number;
  totalCredits: number;
  expiringBonusCredits: number;
  nextBonusExpiryAt: number | null;
  monthlyResetAt: number;
}

export type ReferralAuditEventType =
  | "referral.generated"
  | "referral.signup_processed"
  | "referral.payment_confirmed"
  | "referral.rejected"
  | "referral.reward_awarded"
  | "credits.training_bonus_awarded"
  | "credits.consumed"
  | "credits.expired"
  | "credits.admin_override";

export interface ReferralAuditEvent {
  id: UUID;
  type: ReferralAuditEventType;
  createdAt: number;
  userId?: UUID;
  referralId?: UUID;
  rewardId?: UUID;
  metadata: Record<string, string | number | boolean | null>;
}

export interface AuditEventFilter {
  userId?: UUID;
  referralId?: UUID;
  type?: ReferralAuditEventType;
  limit?: number;
}

export interface AdminCreditOverrideRequest {
  adminUserId: UUID;
  targetUserId: UUID;
  bucket: "monthlyCredits" | "bonusCredits" | "addOnCredits";
  delta: number;
  reason: string;
  bonusExpiresAt?: number;
}

export interface ReferralCreditRepository {
  getUserById(userId: UUID): User | null;
  saveUser(user: User): void;
  listUsers(): User[];
  getSubscriptionById(subscriptionId: string): Subscription | null;
  getActivePaidSubscriptionByUserId(userId: UUID): Subscription | null;
  getReferralByCode(code: string): Referral | null;
  getReferralById(referralId: UUID): Referral | null;
  getReferralByReferredUserId(userId: UUID): Referral | null;
  saveReferral(referral: Referral): void;
  listReferralRewardsByReferrerAndCycle(
    referrerUserId: UUID,
    billingCycleKey: string,
  ): ReferralReward[];
  saveReferralReward(reward: ReferralReward): void;
  saveAuditEvent(event: ReferralAuditEvent): void;
  listAuditEvents(filter?: AuditEventFilter): ReferralAuditEvent[];
}

export interface PlanCreditPolicy {
  monthlyPriceGbp: number;
  monthlyCredits: number;
  internalUnitUsdCents: number;
}

/**
 * Credit economics policy:
 * - 1 credit ~= $0.01 internal AI cost unit.
 * - Pro: GBP 19 (~USD 24), target ~75% margin => ~USD 6 AI cost budget => 600 credits.
 * - Elite: GBP 39 (~USD 50), target ~70% margin => ~USD 15 AI cost budget => 1,500 credits.
 * - Ultimate: GBP 59 (~USD 75), target ~60-65% margin => ~USD 25-30 AI cost budget => 2,500 credits.
 *   3,000 is an upper rounding bound, but 2,500 preserves safer margin headroom.
 */
export const PLAN_CREDIT_POLICIES: Record<PlanSlug, PlanCreditPolicy> = {
  pro: { monthlyPriceGbp: 19, monthlyCredits: 800, internalUnitUsdCents: 1 },
  elite: {
    monthlyPriceGbp: 39,
    monthlyCredits: 2000,
    internalUnitUsdCents: 1,
  },
  ultimate: {
    monthlyPriceGbp: 59,
    monthlyCredits: 4000,
    internalUnitUsdCents: 1,
  },
};

const REFERRAL_REWARD_CREDITS = 250;
const REFERRAL_REWARD_CAP_PER_CYCLE = 1000;
const REFERRAL_CLEARANCE_MS = 7 * 24 * 60 * 60 * 1000;
const BONUS_CREDIT_EXPIRY_MS = 60 * 24 * 60 * 60 * 1000;
const BONUS_EXPIRING_SOON_MS = 7 * 24 * 60 * 60 * 1000;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type SelfReferralGuardFailure =
  | "missing_verified_email"
  | "matching_verified_email"
  | "missing_payment_fingerprint"
  | "matching_payment_fingerprint"
  | "missing_device_fingerprint"
  | "matching_device_fingerprint"
  | "missing_ip_fingerprint"
  | "matching_ip_fingerprint";

export class ReferralCreditError extends Error {
  constructor(
    public readonly code:
      | "INVALID_ARGUMENT"
      | "NOT_FOUND"
      | "UNAUTHORIZED"
      | "CONFLICT"
      | "FAILED_PRECONDITION",
    message: string,
  ) {
    super(message);
    this.name = "ReferralCreditError";
  }
}

export interface ReferralCreditModule {
  generateReferralCode(userId: UUID): string;
  processReferralSignup(referralCode: string, newUserId: UUID): void;
  handlePaymentSuccess(userId: UUID, subscriptionId: string): void;
  awardReferralCredits(referralId: UUID): void;
  awardTrainingOptInBonus(userId: UUID, credits: number): void;
  consumeCredits(userId: UUID, cost: number): boolean;
  expireOldBonusCredits(): void;
  getCreditBalance(userId: UUID): CreditBalance;
  getAuditEvents(filter?: AuditEventFilter): ReferralAuditEvent[];
  adminOverrideCredits(request: AdminCreditOverrideRequest): CreditBalance;
}

export function createReferralCreditModule(
  repository: ReferralCreditRepository,
  nowProvider: () => number = () => Date.now(),
): ReferralCreditModule {
  const service = new ReferralCreditService(repository, nowProvider);
  return {
    generateReferralCode: service.generateReferralCode.bind(service),
    processReferralSignup: service.processReferralSignup.bind(service),
    handlePaymentSuccess: service.handlePaymentSuccess.bind(service),
    awardReferralCredits: service.awardReferralCredits.bind(service),
    awardTrainingOptInBonus: service.awardTrainingOptInBonus.bind(service),
    consumeCredits: service.consumeCredits.bind(service),
    expireOldBonusCredits: service.expireOldBonusCredits.bind(service),
    getCreditBalance: service.getCreditBalance.bind(service),
    getAuditEvents: service.getAuditEvents.bind(service),
    adminOverrideCredits: service.adminOverrideCredits.bind(service),
  };
}

let configuredReferralCreditModule: ReferralCreditModule | null = null;

export function configureReferralCreditModule(
  module: ReferralCreditModule,
): void {
  configuredReferralCreditModule = module;
}

function getConfiguredReferralCreditModule(): ReferralCreditModule {
  if (!configuredReferralCreditModule) {
    throw new ReferralCreditError(
      "FAILED_PRECONDITION",
      "Referral credit module is not configured",
    );
  }
  return configuredReferralCreditModule;
}

export function generateReferralCode(userId: UUID): string {
  return getConfiguredReferralCreditModule().generateReferralCode(userId);
}

export function processReferralSignup(
  referralCode: string,
  newUserId: UUID,
): void {
  getConfiguredReferralCreditModule().processReferralSignup(
    referralCode,
    newUserId,
  );
}

export function handlePaymentSuccess(
  userId: UUID,
  subscriptionId: string,
): void {
  getConfiguredReferralCreditModule().handlePaymentSuccess(
    userId,
    subscriptionId,
  );
}

export function awardReferralCredits(referralId: UUID): void {
  getConfiguredReferralCreditModule().awardReferralCredits(referralId);
}

export function awardTrainingOptInBonus(userId: UUID, credits: number): void {
  getConfiguredReferralCreditModule().awardTrainingOptInBonus(userId, credits);
}

export function consumeCredits(userId: UUID, cost: number): boolean {
  return getConfiguredReferralCreditModule().consumeCredits(userId, cost);
}

export function expireOldBonusCredits(): void {
  getConfiguredReferralCreditModule().expireOldBonusCredits();
}

export function getCreditBalance(userId: UUID): CreditBalance {
  return getConfiguredReferralCreditModule().getCreditBalance(userId);
}

export function getReferralAuditEvents(
  filter?: AuditEventFilter,
): ReferralAuditEvent[] {
  return getConfiguredReferralCreditModule().getAuditEvents(filter);
}

export function adminOverrideCredits(
  request: AdminCreditOverrideRequest,
): CreditBalance {
  return getConfiguredReferralCreditModule().adminOverrideCredits(request);
}

class ReferralCreditService {
  constructor(
    private readonly repository: ReferralCreditRepository,
    private readonly nowProvider: () => number,
  ) {}

  generateReferralCode(userId: UUID): string {
    const correlationId = generateCorrelationId();
    try {
      assertUuid(userId, "userId");

      const user = this.requireUser(userId);
      const subscription = this.requireActivePaidSubscription(userId);

      if (!isActivePaidSubscription(subscription)) {
        throw new ReferralCreditError(
          "FAILED_PRECONDITION",
          "Only active paid subscribers can generate referral codes",
        );
      }

      const now = this.nowProvider();
      const code = this.generateUniqueReferralCode();
      const referral: Referral = {
        id: randomUUID(),
        code,
        referrerUserId: user.id,
        referredUserId: null,
        status: "generated",
        subscriptionId: null,
        createdAt: now,
        signedUpAt: null,
        paymentSucceededAt: null,
        clearanceWindowEndsAt: null,
        qualifiedAt: null,
        rewardedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        billingCycleKey: null,
        antiAbuseSnapshot: null,
      };

      this.repository.saveReferral(referral);
      this.recordAuditEvent({
        type: "referral.generated",
        userId,
        referralId: referral.id,
        metadata: { code },
      });
      logInfo("Referral code generated", {
        correlationId,
        action: "generate_referral_code",
      });

      return code;
    } catch (error) {
      logError("Failed to generate referral code", error, {
        correlationId,
        userId,
        action: "generate_referral_code",
        errorType: "BUSINESS_LOGIC_ERROR",
      });
      throw normalizeError(error);
    }
  }

  processReferralSignup(referralCode: string, newUserId: UUID): void {
    const correlationId = generateCorrelationId();
    try {
      assertUuid(newUserId, "newUserId");
      const normalizedCode = normalizeCode(referralCode);
      if (!normalizedCode) {
        throw new ReferralCreditError(
          "INVALID_ARGUMENT",
          "Referral code is required",
        );
      }

      const referral = this.repository.getReferralByCode(normalizedCode);
      if (!referral) {
        throw new ReferralCreditError("NOT_FOUND", "Referral code not found");
      }

      if (referral.status !== "generated") {
        throw new ReferralCreditError(
          "CONFLICT",
          "Referral code has already been used",
        );
      }

      const referrer = this.requireUser(referral.referrerUserId);
      const referredUser = this.requireUser(newUserId);

      if (referrer.id === referredUser.id) {
        this.rejectReferral(referral, "self_referral_same_user");
        throw new ReferralCreditError(
          "FAILED_PRECONDITION",
          "Self-referrals are blocked",
        );
      }

      const existingReferral = this.repository.getReferralByReferredUserId(
        referredUser.id,
      );
      if (existingReferral && existingReferral.id !== referral.id) {
        throw new ReferralCreditError(
          "CONFLICT",
          "User already has a referral attached",
        );
      }

      if (this.repository.getActivePaidSubscriptionByUserId(referredUser.id)) {
        this.rejectReferral(referral, "referred_user_not_new");
        throw new ReferralCreditError(
          "FAILED_PRECONDITION",
          "Only net-new users may qualify through referral",
        );
      }

      referral.referredUserId = referredUser.id;
      referral.status = "pending_payment";
      referral.signedUpAt = this.nowProvider();
      referral.antiAbuseSnapshot = {
        referrerVerifiedEmail: normalizeEmail(referrer.verifiedEmail),
        referredVerifiedEmail: normalizeEmail(referredUser.verifiedEmail),
        referrerPaymentMethodFingerprint: null,
        referredPaymentMethodFingerprint: null,
        referrerDeviceFingerprint: referrer.deviceFingerprint,
        referredDeviceFingerprint: referredUser.deviceFingerprint,
        referrerIpFingerprint: referrer.ipFingerprint,
        referredIpFingerprint: referredUser.ipFingerprint,
      };

      this.repository.saveReferral(referral);
      this.recordAuditEvent({
        type: "referral.signup_processed",
        userId: referredUser.id,
        referralId: referral.id,
        metadata: { referralCode: referral.code },
      });

      logInfo("Referral signup processed", {
        correlationId,
        action: "process_referral_signup",
      });
    } catch (error) {
      logError("Failed to process referral signup", error, {
        correlationId,
        userId: newUserId,
        action: "process_referral_signup",
        errorType: "BUSINESS_LOGIC_ERROR",
      });
      throw normalizeError(error);
    }
  }

  handlePaymentSuccess(userId: UUID, subscriptionId: string): void {
    const correlationId = generateCorrelationId();
    try {
      assertUuid(userId, "userId");
      if (!subscriptionId) {
        throw new ReferralCreditError(
          "INVALID_ARGUMENT",
          "subscriptionId is required",
        );
      }

      const subscription = this.repository.getSubscriptionById(subscriptionId);
      if (!subscription) {
        throw new ReferralCreditError("NOT_FOUND", "Subscription not found");
      }

      if (subscription.userId !== userId) {
        throw new ReferralCreditError(
          "CONFLICT",
          "Subscription does not belong to user",
        );
      }

      if (!isActivePaidSubscription(subscription)) {
        throw new ReferralCreditError(
          "FAILED_PRECONDITION",
          "Payment success requires active paid subscription",
        );
      }

      const referral = this.repository.getReferralByReferredUserId(userId);
      if (!referral || referral.status !== "pending_payment") {
        logInfo("Payment success had no pending referral", {
          correlationId,
          action: "payment_success_no_referral",
        });
        return;
      }

      const referrer = this.requireUser(referral.referrerUserId);
      const referredUser = this.requireUser(userId);
      const referrerSubscription =
        this.repository.getActivePaidSubscriptionByUserId(
          referral.referrerUserId,
        );
      const now = this.nowProvider();

      referral.subscriptionId = subscriptionId;
      referral.status = "clearance_pending";
      referral.paymentSucceededAt = now;
      referral.clearanceWindowEndsAt = now + REFERRAL_CLEARANCE_MS;
      referral.antiAbuseSnapshot = {
        referrerVerifiedEmail: normalizeEmail(referrer.verifiedEmail),
        referredVerifiedEmail: normalizeEmail(referredUser.verifiedEmail),
        referrerPaymentMethodFingerprint:
          referrerSubscription?.paymentMethodFingerprint ?? null,
        referredPaymentMethodFingerprint:
          subscription.paymentMethodFingerprint ?? null,
        referrerDeviceFingerprint: referrer.deviceFingerprint,
        referredDeviceFingerprint: referredUser.deviceFingerprint,
        referrerIpFingerprint: referrer.ipFingerprint,
        referredIpFingerprint: referredUser.ipFingerprint,
      };

      this.repository.saveReferral(referral);
      this.recordAuditEvent({
        type: "referral.payment_confirmed",
        userId,
        referralId: referral.id,
        metadata: {
          subscriptionId,
          clearanceWindowEndsAt: referral.clearanceWindowEndsAt,
        },
      });

      logInfo("Referral moved to clearance pending", {
        correlationId,
        action: "handle_payment_success",
      });
    } catch (error) {
      logError("Failed to handle payment success", error, {
        correlationId,
        userId,
        action: "handle_payment_success",
        errorType: "WEBHOOK_PROCESSING_ERROR",
      });
      throw normalizeError(error);
    }
  }

  awardReferralCredits(referralId: UUID): void {
    const correlationId = generateCorrelationId();
    try {
      assertUuid(referralId, "referralId");
      const referral = this.repository.getReferralById(referralId);
      if (!referral) {
        throw new ReferralCreditError("NOT_FOUND", "Referral not found");
      }

      if (referral.status === "rewarded") {
        return;
      }

      if (referral.status !== "clearance_pending") {
        throw new ReferralCreditError(
          "FAILED_PRECONDITION",
          "Referral is not in clearance state",
        );
      }

      if (!referral.referredUserId || !referral.subscriptionId) {
        throw new ReferralCreditError(
          "FAILED_PRECONDITION",
          "Referral is missing required linkage",
        );
      }

      const now = this.nowProvider();
      if (
        !referral.clearanceWindowEndsAt ||
        now < referral.clearanceWindowEndsAt
      ) {
        throw new ReferralCreditError(
          "FAILED_PRECONDITION",
          "Referral clearance window has not elapsed",
        );
      }

      const referrer = this.requireUser(referral.referrerUserId);
      const referredUser = this.requireUser(referral.referredUserId);
      const referrerSubscription = this.requireActivePaidSubscription(
        referrer.id,
      );
      const referredSubscription = this.repository.getSubscriptionById(
        referral.subscriptionId,
      );

      if (!referredSubscription) {
        this.rejectReferral(referral, "missing_referred_subscription");
        return;
      }

      if (
        !this.isClearOfRefundOrCancellation(
          referredSubscription,
          referral.clearanceWindowEndsAt,
        )
      ) {
        this.rejectReferral(referral, "refund_or_cancellation_within_7_days");
        return;
      }

      if (!referrerSubscription.bonusAwardsOptIn) {
        this.rejectReferral(referral, "referrer_not_opted_in_to_bonus_awards");
        return;
      }

      if (!referredSubscription.bonusAwardsOptIn) {
        this.rejectReferral(referral, "referred_not_opted_in_to_bonus_awards");
        return;
      }

      const antiAbuseFailure = evaluateSelfReferralGuards(
        referral.antiAbuseSnapshot ?? {
          referrerVerifiedEmail: normalizeEmail(referrer.verifiedEmail),
          referredVerifiedEmail: normalizeEmail(referredUser.verifiedEmail),
          referrerPaymentMethodFingerprint:
            referrerSubscription.paymentMethodFingerprint,
          referredPaymentMethodFingerprint:
            referredSubscription.paymentMethodFingerprint,
          referrerDeviceFingerprint: referrer.deviceFingerprint,
          referredDeviceFingerprint: referredUser.deviceFingerprint,
          referrerIpFingerprint: referrer.ipFingerprint,
          referredIpFingerprint: referredUser.ipFingerprint,
        },
      );
      if (antiAbuseFailure) {
        this.rejectReferral(referral, antiAbuseFailure);
        return;
      }

      const billingCycleKey = this.getBillingCycleKey(referrerSubscription);
      const cycleRewards =
        this.repository.listReferralRewardsByReferrerAndCycle(
          referrer.id,
          billingCycleKey,
        );
      const creditsAwardedThisCycle = cycleRewards.reduce(
        (sum, reward) => sum + reward.referrerCreditsAwarded,
        0,
      );

      if (
        creditsAwardedThisCycle + REFERRAL_REWARD_CREDITS >
        REFERRAL_REWARD_CAP_PER_CYCLE
      ) {
        this.rejectReferral(referral, "referral_cycle_cap_reached");
        return;
      }

      this.refreshUserCreditState(referrer);
      this.refreshUserCreditState(referredUser);

      if (
        !this.canApplyBonusGrant(referrer, REFERRAL_REWARD_CREDITS) ||
        !this.canApplyBonusGrant(referredUser, REFERRAL_REWARD_CREDITS)
      ) {
        this.rejectReferral(referral, "bonus_credit_cap_exceeded");
        return;
      }

      const expiresAt = now + BONUS_CREDIT_EXPIRY_MS;
      this.applyBonusGrant(
        referrer,
        REFERRAL_REWARD_CREDITS,
        expiresAt,
        "referral",
        referral.id,
      );
      this.applyBonusGrant(
        referredUser,
        REFERRAL_REWARD_CREDITS,
        expiresAt,
        "referral",
        referral.id,
      );

      this.repository.saveUser(referrer);
      this.repository.saveUser(referredUser);

      const reward: ReferralReward = {
        id: randomUUID(),
        referralId: referral.id,
        referrerUserId: referrer.id,
        referredUserId: referredUser.id,
        referrerCreditsAwarded: REFERRAL_REWARD_CREDITS,
        referredCreditsAwarded: REFERRAL_REWARD_CREDITS,
        awardedAt: now,
        expiresAt,
        billingCycleKey,
        status: "active",
      };

      referral.status = "rewarded";
      referral.rewardedAt = now;
      referral.qualifiedAt = now;
      referral.billingCycleKey = billingCycleKey;
      this.repository.saveReferral(referral);
      this.repository.saveReferralReward(reward);
      this.recordAuditEvent({
        type: "referral.reward_awarded",
        userId: referrer.id,
        referralId: referral.id,
        rewardId: reward.id,
        metadata: {
          referrerCreditsAwarded: REFERRAL_REWARD_CREDITS,
          referredCreditsAwarded: REFERRAL_REWARD_CREDITS,
          expiresAt,
          billingCycleKey,
        },
      });

      logInfo("Referral credits awarded", {
        correlationId,
        action: "award_referral_credits",
      });
    } catch (error) {
      logError("Failed to award referral credits", error, {
        correlationId,
        action: "award_referral_credits",
        errorType: "BUSINESS_LOGIC_ERROR",
      });
      throw normalizeError(error);
    }
  }

  awardTrainingOptInBonus(userId: UUID, credits: number): void {
    const correlationId = generateCorrelationId();
    try {
      assertUuid(userId, "userId");
      if (!Number.isFinite(credits) || credits <= 0) {
        throw new ReferralCreditError(
          "INVALID_ARGUMENT",
          "credits must be a positive number",
        );
      }

      const subscription = this.requireActivePaidSubscription(userId);
      if (!subscription.bonusAwardsOptIn) {
        throw new ReferralCreditError(
          "FAILED_PRECONDITION",
          "Subscription is not opted in to bonus awards",
        );
      }

      const user = this.requireUser(userId);
      this.refreshUserCreditState(user);
      const awardAmount = Math.trunc(credits);
      if (!this.canApplyBonusGrant(user, awardAmount)) {
        throw new ReferralCreditError(
          "FAILED_PRECONDITION",
          "Bonus credit cap exceeded",
        );
      }

      this.applyBonusGrant(
        user,
        awardAmount,
        this.nowProvider() + BONUS_CREDIT_EXPIRY_MS,
        "training_opt_in",
      );
      user.updatedAt = this.nowProvider();
      this.repository.saveUser(user);
      this.recordAuditEvent({
        type: "credits.training_bonus_awarded",
        userId: user.id,
        metadata: {
          creditsAwarded: awardAmount,
        },
      });

      logInfo("Training opt-in bonus awarded", {
        correlationId,
        userId,
        action: "award_training_opt_in_bonus",
      });
    } catch (error) {
      logError("Failed training bonus award", error, {
        correlationId,
        userId,
        action: "award_training_opt_in_bonus",
        errorType: "BUSINESS_LOGIC_ERROR",
      });
      throw normalizeError(error);
    }
  }

  consumeCredits(userId: UUID, cost: number): boolean {
    const correlationId = generateCorrelationId();
    try {
      assertUuid(userId, "userId");
      if (!Number.isFinite(cost) || cost <= 0) {
        throw new ReferralCreditError(
          "INVALID_ARGUMENT",
          "cost must be a positive number",
        );
      }

      const requestedCost = Math.floor(cost);
      const user = this.requireUser(userId);
      this.refreshUserCreditState(user);

      const totalAvailable = getTotalCredits(user.creditBucket);
      if (totalAvailable < requestedCost) {
        logWarn("Credit consumption denied due to insufficient credits", {
          correlationId,
          userId,
          action: "consume_credits_insufficient",
        });
        return false;
      }

      let remaining = requestedCost;
      let monthlyUsed = 0;
      let bonusUsed = 0;
      let addOnUsed = 0;

      if (remaining > 0 && user.creditBucket.monthlyCredits > 0) {
        monthlyUsed = Math.min(user.creditBucket.monthlyCredits, remaining);
        user.creditBucket.monthlyCredits -= monthlyUsed;
        remaining -= monthlyUsed;
      }

      if (remaining > 0 && user.creditBucket.bonusCredits > 0) {
        user.creditBucket.bonusGrants.sort((a, b) => a.expiresAt - b.expiresAt);
        for (const grant of user.creditBucket.bonusGrants) {
          if (remaining <= 0) {
            break;
          }
          const used = Math.min(grant.remaining, remaining);
          grant.remaining -= used;
          bonusUsed += used;
          remaining -= used;
        }
        user.creditBucket.bonusGrants = user.creditBucket.bonusGrants.filter(
          (grant) => grant.remaining > 0,
        );
        synchronizeBonusBucket(user.creditBucket);
      }

      if (remaining > 0 && user.creditBucket.addOnCredits > 0) {
        addOnUsed = Math.min(user.creditBucket.addOnCredits, remaining);
        user.creditBucket.addOnCredits -= addOnUsed;
        remaining -= addOnUsed;
      }

      if (remaining !== 0) {
        throw new ReferralCreditError(
          "FAILED_PRECONDITION",
          "Credit allocation failed integrity checks",
        );
      }

      user.updatedAt = this.nowProvider();
      this.repository.saveUser(user);
      this.recordAuditEvent({
        type: "credits.consumed",
        userId: user.id,
        metadata: {
          requestedCost,
          monthlyUsed,
          bonusUsed,
          addOnUsed,
        },
      });

      logInfo("Credits consumed", {
        correlationId,
        userId,
        action: "consume_credits",
      });

      return true;
    } catch (error) {
      logError("Failed to consume credits", error, {
        correlationId,
        userId,
        action: "consume_credits",
        errorType: "BUSINESS_LOGIC_ERROR",
      });
      throw normalizeError(error);
    }
  }

  expireOldBonusCredits(): void {
    const correlationId = generateCorrelationId();
    try {
      const now = this.nowProvider();
      for (const user of this.repository.listUsers()) {
        const expiredAmount = this.expireBonusGrants(user, now);
        this.resetMonthlyBucketIfNeeded(user, now);
        if (expiredAmount > 0) {
          user.updatedAt = now;
          this.repository.saveUser(user);
          this.recordAuditEvent({
            type: "credits.expired",
            userId: user.id,
            metadata: { expiredAmount },
          });
        }
      }

      logInfo("Bonus credit expiry sweep completed", {
        correlationId,
        action: "expire_old_bonus_credits",
      });
    } catch (error) {
      logError("Failed to expire old bonus credits", error, {
        correlationId,
        action: "expire_old_bonus_credits",
        errorType: "JOB_ERROR",
      });
      throw normalizeError(error);
    }
  }

  getCreditBalance(userId: UUID): CreditBalance {
    const correlationId = generateCorrelationId();
    try {
      assertUuid(userId, "userId");
      const user = this.requireUser(userId);
      this.refreshUserCreditState(user);
      this.repository.saveUser(user);

      const now = this.nowProvider();
      const expiringBonusCredits = user.creditBucket.bonusGrants.reduce(
        (sum, grant) =>
          grant.expiresAt <= now + BONUS_EXPIRING_SOON_MS
            ? sum + grant.remaining
            : sum,
        0,
      );
      const nextBonusExpiryAt =
        user.creditBucket.bonusGrants.length > 0
          ? Math.min(
              ...user.creditBucket.bonusGrants.map((grant) => grant.expiresAt),
            )
          : null;

      return {
        monthlyCredits: user.creditBucket.monthlyCredits,
        bonusCredits: user.creditBucket.bonusCredits,
        addOnCredits: user.creditBucket.addOnCredits,
        totalCredits: getTotalCredits(user.creditBucket),
        expiringBonusCredits,
        nextBonusExpiryAt,
        monthlyResetAt: user.creditBucket.monthlyResetAt,
      };
    } catch (error) {
      logError("Failed to get credit balance", error, {
        correlationId,
        userId,
        action: "get_credit_balance",
        errorType: "BUSINESS_LOGIC_ERROR",
      });
      throw normalizeError(error);
    }
  }

  getAuditEvents(filter: AuditEventFilter = {}): ReferralAuditEvent[] {
    return this.repository.listAuditEvents(filter);
  }

  adminOverrideCredits(request: AdminCreditOverrideRequest): CreditBalance {
    const correlationId = generateCorrelationId();
    try {
      assertUuid(request.adminUserId, "adminUserId");
      assertUuid(request.targetUserId, "targetUserId");
      if (!Number.isFinite(request.delta) || request.delta === 0) {
        throw new ReferralCreditError(
          "INVALID_ARGUMENT",
          "delta must be a non-zero number",
        );
      }
      if (!request.reason.trim()) {
        throw new ReferralCreditError(
          "INVALID_ARGUMENT",
          "reason is required for admin overrides",
        );
      }

      const admin = this.requireUser(request.adminUserId);
      if (admin.role !== "ADMIN" && admin.role !== "SUPERADMIN") {
        throw new ReferralCreditError(
          "UNAUTHORIZED",
          "Admin role is required for overrides",
        );
      }

      const user = this.requireUser(request.targetUserId);
      this.refreshUserCreditState(user);
      const now = this.nowProvider();
      const delta = Math.trunc(request.delta);

      if (request.bucket === "bonusCredits") {
        if (delta > 0) {
          const expiresAt =
            request.bonusExpiresAt && request.bonusExpiresAt > now
              ? request.bonusExpiresAt
              : now + BONUS_CREDIT_EXPIRY_MS;
          const capacity =
            user.creditBucket.caps.bonusCreditsCap -
            user.creditBucket.bonusCredits;
          const applied = Math.min(delta, Math.max(0, capacity));
          if (applied <= 0) {
            throw new ReferralCreditError(
              "FAILED_PRECONDITION",
              "User bonus credit cap reached",
            );
          }
          this.applyBonusGrant(user, applied, expiresAt, "admin_override");
        } else {
          this.consumeBonusCredits(user, Math.abs(delta));
        }
      } else if (request.bucket === "monthlyCredits") {
        user.creditBucket.monthlyCredits = clamp(
          user.creditBucket.monthlyCredits + delta,
          0,
          user.creditBucket.caps.monthlyCreditsCap,
        );
      } else {
        user.creditBucket.addOnCredits = clamp(
          user.creditBucket.addOnCredits + delta,
          0,
          user.creditBucket.caps.addOnCreditsCap,
        );
      }

      user.updatedAt = now;
      this.repository.saveUser(user);

      this.recordAuditEvent({
        type: "credits.admin_override",
        userId: user.id,
        metadata: {
          adminUserId: admin.id,
          bucket: request.bucket,
          delta,
          reason: request.reason,
        },
      });
      logWarn("Admin credit override applied", {
        correlationId,
        userId: user.id,
        action: "admin_override_credits",
      });

      return this.getCreditBalance(user.id);
    } catch (error) {
      logError("Failed admin credit override", error, {
        correlationId,
        userId: request.targetUserId,
        action: "admin_override_credits",
        errorType: "ADMIN_ACTION_ERROR",
      });
      throw normalizeError(error);
    }
  }

  private requireUser(userId: UUID): User {
    const user = this.repository.getUserById(userId);
    if (!user) {
      throw new ReferralCreditError("NOT_FOUND", `User not found: ${userId}`);
    }
    return user;
  }

  private requireActivePaidSubscription(userId: UUID): Subscription {
    const subscription =
      this.repository.getActivePaidSubscriptionByUserId(userId);
    if (!subscription) {
      throw new ReferralCreditError(
        "FAILED_PRECONDITION",
        "User does not have an active paid subscription",
      );
    }
    return subscription;
  }

  private generateUniqueReferralCode(): string {
    for (let i = 0; i < 8; i += 1) {
      const code = createReferralCode();
      if (!this.repository.getReferralByCode(code)) {
        return code;
      }
    }
    throw new ReferralCreditError(
      "FAILED_PRECONDITION",
      "Unable to generate unique referral code",
    );
  }

  private refreshUserCreditState(user: User): void {
    const now = this.nowProvider();
    this.expireBonusGrants(user, now);
    this.resetMonthlyBucketIfNeeded(user, now);
    synchronizeBonusBucket(user.creditBucket);
  }

  private expireBonusGrants(user: User, now: number): number {
    const before = user.creditBucket.bonusCredits;
    user.creditBucket.bonusGrants = user.creditBucket.bonusGrants.filter(
      (grant) => grant.remaining > 0 && grant.expiresAt > now,
    );
    synchronizeBonusBucket(user.creditBucket);
    return Math.max(0, before - user.creditBucket.bonusCredits);
  }

  private resetMonthlyBucketIfNeeded(user: User, now: number): void {
    if (now < user.creditBucket.monthlyResetAt) {
      return;
    }

    const activeSubscription =
      this.repository.getActivePaidSubscriptionByUserId(user.id);
    const monthlyCredits = activeSubscription
      ? PLAN_CREDIT_POLICIES[activeSubscription.plan].monthlyCredits
      : 0;

    user.creditBucket.monthlyCredits = Math.min(
      monthlyCredits,
      user.creditBucket.caps.monthlyCreditsCap,
    );
    user.creditBucket.monthlyResetAt = getNextMonthStart(now);
  }

  private getBillingCycleKey(subscription: Subscription): string {
    return `${subscription.currentPeriodStart}:${subscription.currentPeriodEnd}`;
  }

  private canApplyBonusGrant(user: User, amount: number): boolean {
    return (
      user.creditBucket.bonusCredits + amount <=
      user.creditBucket.caps.bonusCreditsCap
    );
  }

  private applyBonusGrant(
    user: User,
    amount: number,
    expiresAt: number,
    source: BonusCreditSource,
    referralId?: UUID,
  ): void {
    const grant: BonusCreditGrant = {
      id: randomUUID(),
      source,
      amount,
      remaining: amount,
      awardedAt: this.nowProvider(),
      expiresAt,
      referralId,
    };
    user.creditBucket.bonusGrants.push(grant);
    synchronizeBonusBucket(user.creditBucket);
    if (
      user.creditBucket.bonusCredits > user.creditBucket.caps.bonusCreditsCap
    ) {
      throw new ReferralCreditError(
        "FAILED_PRECONDITION",
        "Bonus credit cap exceeded",
      );
    }
  }

  private consumeBonusCredits(user: User, amount: number): void {
    if (amount <= 0) {
      return;
    }

    if (user.creditBucket.bonusCredits < amount) {
      throw new ReferralCreditError(
        "FAILED_PRECONDITION",
        "Insufficient bonus credits for override",
      );
    }

    let remaining = amount;
    user.creditBucket.bonusGrants.sort((a, b) => a.expiresAt - b.expiresAt);
    for (const grant of user.creditBucket.bonusGrants) {
      if (remaining <= 0) {
        break;
      }
      const used = Math.min(grant.remaining, remaining);
      grant.remaining -= used;
      remaining -= used;
    }
    user.creditBucket.bonusGrants = user.creditBucket.bonusGrants.filter(
      (grant) => grant.remaining > 0,
    );
    synchronizeBonusBucket(user.creditBucket);
  }

  private rejectReferral(referral: Referral, reason: string): void {
    referral.status = "rejected";
    referral.rejectedAt = this.nowProvider();
    referral.rejectionReason = reason;
    this.repository.saveReferral(referral);
    this.recordAuditEvent({
      type: "referral.rejected",
      userId: referral.referredUserId ?? undefined,
      referralId: referral.id,
      metadata: { reason },
    });
  }

  private isClearOfRefundOrCancellation(
    subscription: Subscription,
    windowEndsAt: number,
  ): boolean {
    const refundedInsideWindow =
      subscription.refundedAt !== null &&
      subscription.refundedAt <= windowEndsAt;
    const canceledInsideWindow =
      subscription.canceledAt !== null &&
      subscription.canceledAt <= windowEndsAt;
    return !refundedInsideWindow && !canceledInsideWindow;
  }

  private recordAuditEvent(
    input: Omit<ReferralAuditEvent, "id" | "createdAt">,
  ): void {
    this.repository.saveAuditEvent({
      id: randomUUID(),
      createdAt: this.nowProvider(),
      ...input,
    });
  }
}

export class InMemoryReferralCreditRepository
  implements ReferralCreditRepository
{
  private readonly users = new Map<UUID, User>();
  private readonly subscriptions = new Map<string, Subscription>();
  private readonly referrals = new Map<UUID, Referral>();
  private readonly referralCodeIndex = new Map<string, UUID>();
  private readonly referralByReferredUser = new Map<UUID, UUID>();
  private readonly rewards = new Map<UUID, ReferralReward>();
  private readonly auditEvents: ReferralAuditEvent[] = [];

  constructor(seed?: {
    users?: User[];
    subscriptions?: Subscription[];
    referrals?: Referral[];
    rewards?: ReferralReward[];
    auditEvents?: ReferralAuditEvent[];
  }) {
    seed?.users?.forEach((user) => this.users.set(user.id, deepClone(user)));
    seed?.subscriptions?.forEach((subscription) =>
      this.subscriptions.set(subscription.id, deepClone(subscription)),
    );
    seed?.referrals?.forEach((referral) => {
      this.referrals.set(referral.id, deepClone(referral));
      this.referralCodeIndex.set(normalizeCode(referral.code), referral.id);
      if (referral.referredUserId) {
        this.referralByReferredUser.set(referral.referredUserId, referral.id);
      }
    });
    seed?.rewards?.forEach((reward) =>
      this.rewards.set(reward.id, deepClone(reward)),
    );
    seed?.auditEvents?.forEach((event) =>
      this.auditEvents.push(deepClone(event)),
    );
  }

  getUserById(userId: UUID): User | null {
    return deepClone(this.users.get(userId) ?? null);
  }

  saveUser(user: User): void {
    this.users.set(user.id, deepClone(user));
  }

  listUsers(): User[] {
    return Array.from(this.users.values()).map((user) => deepClone(user));
  }

  getSubscriptionById(subscriptionId: string): Subscription | null {
    return deepClone(this.subscriptions.get(subscriptionId) ?? null);
  }

  getActivePaidSubscriptionByUserId(userId: UUID): Subscription | null {
    for (const subscription of this.subscriptions.values()) {
      if (subscription.userId !== userId) {
        continue;
      }
      if (isActivePaidSubscription(subscription)) {
        return deepClone(subscription);
      }
    }
    return null;
  }

  getReferralByCode(code: string): Referral | null {
    const referralId = this.referralCodeIndex.get(normalizeCode(code));
    if (!referralId) {
      return null;
    }
    return deepClone(this.referrals.get(referralId) ?? null);
  }

  getReferralById(referralId: UUID): Referral | null {
    return deepClone(this.referrals.get(referralId) ?? null);
  }

  getReferralByReferredUserId(userId: UUID): Referral | null {
    const referralId = this.referralByReferredUser.get(userId);
    if (!referralId) {
      return null;
    }
    return deepClone(this.referrals.get(referralId) ?? null);
  }

  saveReferral(referral: Referral): void {
    this.referrals.set(referral.id, deepClone(referral));
    this.referralCodeIndex.set(normalizeCode(referral.code), referral.id);
    if (referral.referredUserId) {
      this.referralByReferredUser.set(referral.referredUserId, referral.id);
    }
  }

  listReferralRewardsByReferrerAndCycle(
    referrerUserId: UUID,
    billingCycleKey: string,
  ): ReferralReward[] {
    return Array.from(this.rewards.values())
      .filter(
        (reward) =>
          reward.referrerUserId === referrerUserId &&
          reward.billingCycleKey === billingCycleKey,
      )
      .map((reward) => deepClone(reward));
  }

  saveReferralReward(reward: ReferralReward): void {
    this.rewards.set(reward.id, deepClone(reward));
  }

  saveAuditEvent(event: ReferralAuditEvent): void {
    this.auditEvents.push(deepClone(event));
  }

  listAuditEvents(filter?: AuditEventFilter): ReferralAuditEvent[] {
    const limit = filter?.limit && filter.limit > 0 ? filter.limit : 100;
    return this.auditEvents
      .filter((event) => !filter?.userId || event.userId === filter.userId)
      .filter(
        (event) =>
          !filter?.referralId || event.referralId === filter.referralId,
      )
      .filter((event) => !filter?.type || event.type === filter.type)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit)
      .map((event) => deepClone(event));
  }
}

function evaluateSelfReferralGuards(
  snapshot: ReferralAntiAbuseSnapshot,
): SelfReferralGuardFailure | null {
  const referrerEmail = normalizeEmail(snapshot.referrerVerifiedEmail);
  const referredEmail = normalizeEmail(snapshot.referredVerifiedEmail);
  if (!referrerEmail || !referredEmail) {
    return "missing_verified_email";
  }
  if (referrerEmail === referredEmail) {
    return "matching_verified_email";
  }

  if (
    !snapshot.referrerPaymentMethodFingerprint ||
    !snapshot.referredPaymentMethodFingerprint
  ) {
    return "missing_payment_fingerprint";
  }
  if (
    snapshot.referrerPaymentMethodFingerprint ===
    snapshot.referredPaymentMethodFingerprint
  ) {
    return "matching_payment_fingerprint";
  }

  if (
    !snapshot.referrerDeviceFingerprint ||
    !snapshot.referredDeviceFingerprint
  ) {
    return "missing_device_fingerprint";
  }
  if (
    snapshot.referrerDeviceFingerprint === snapshot.referredDeviceFingerprint
  ) {
    return "matching_device_fingerprint";
  }

  if (!snapshot.referrerIpFingerprint || !snapshot.referredIpFingerprint) {
    return "missing_ip_fingerprint";
  }
  if (snapshot.referrerIpFingerprint === snapshot.referredIpFingerprint) {
    return "matching_ip_fingerprint";
  }

  return null;
}

function isActivePaidSubscription(subscription: Subscription): boolean {
  return subscription.isPaid && subscription.status === "active";
}

function assertUuid(value: string, label: string): asserts value is UUID {
  if (!UUID_REGEX.test(value)) {
    throw new ReferralCreditError(
      "INVALID_ARGUMENT",
      `${label} must be a valid UUID`,
    );
  }
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

function normalizeEmail(email: string | null): string | null {
  if (!email) {
    return null;
  }
  const normalized = email.trim().toLowerCase();
  return normalized.length > 0 ? normalized : null;
}

function synchronizeBonusBucket(bucket: CreditBucket): void {
  bucket.bonusCredits = bucket.bonusGrants.reduce(
    (sum, grant) => sum + Math.max(0, grant.remaining),
    0,
  );
}

function createReferralCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "REF-";
  for (let i = 0; i < 10; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function getNextMonthStart(inputMs: number): number {
  const date = new Date(inputMs);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
}

function getTotalCredits(bucket: CreditBucket): number {
  return bucket.monthlyCredits + bucket.bonusCredits + bucket.addOnCredits;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function normalizeError(error: unknown): ReferralCreditError {
  if (error instanceof ReferralCreditError) {
    return error;
  }
  if (error instanceof Error) {
    return new ReferralCreditError("FAILED_PRECONDITION", error.message);
  }
  return new ReferralCreditError(
    "FAILED_PRECONDITION",
    "Unexpected referral credit system error",
  );
}
