// convex/referral/schemaTypes.ts
// Shared TypeScript types for the referral anti-cheat system.

export type ReferralEventStatus =
  | "signup_attempt"
  | "passed"
  | "flagged"
  | "rejected";

export type ReferralFlagStatus =
  | "pending_review"
  | "approved"
  | "rejected";

export type PendingCreditStatus =
  | "pending"
  | "released"
  | "forfeited";

/**
 * All reason codes used across flags and rejections.
 * Prefixed by category for easy filtering.
 */
export type ReferralReasonCode =
  // Self-referral signals
  | "self_referral_same_user"
  | "self_referral_email"
  | "self_referral_device"
  | "self_referral_ip"
  // IP abuse
  | "ip_abuse"
  // Disposable email
  | "disposable_email"
  // Velocity
  | "velocity_referrer_24h"
  | "velocity_new_user_1h"
  // Account age gate
  | "account_age_gate"
  | "no_ai_interaction"
  // Referral programme ban
  | "referral_banned"
  | "referral_paused"
  // Manual
  | "admin_manual";

export const REFERRAL_REWARD_CREDITS = 250;
export const REFERRAL_REWARD_CAP_PER_MONTH = 2500;

export const VELOCITY_REFERRER_24H_LIMIT = 20;
export const VELOCITY_NEW_USER_1H_LIMIT = 5;
export const IP_ABUSE_30D_LIMIT = 3;
export const ACCOUNT_AGE_GATE_MS = 24 * 60 * 60 * 1000; // 24 hours
