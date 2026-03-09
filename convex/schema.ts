// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * StudentlyAI – Convex Database Schema
 *
 * Rules:
 * - Raw chat is append-only
 * - Training / metadata is derived, never blocking
 * - Consent is explicit and auditable
 */

export default defineSchema({
  /**
   * Application user profile (linked to auth subject)
   */
  users: defineTable({
    subject: v.optional(v.string()), // auth subject — optional for pre-created (PENDING_INVITE) users
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    imageUrl: v.optional(v.string()),

    role: v.union(
      v.literal("USER"),
      v.literal("ADMIN"),
      v.literal("SUPERADMIN"),
    ),

    // Account status
    status: v.optional(
      v.union(
        v.literal("ACTIVE"),
        v.literal("PENDING_INVITE"),
        v.literal("DISABLED"),
      ),
    ),

    plan: v.optional(v.string()),
    planExpiresAt: v.optional(v.number()),

    // Stripe subscription fields (AUTHORITATIVE for billing state)
    stripeCustomerId: v.optional(v.string()),
    stripeSubscriptionId: v.optional(v.string()),
    subscriptionStatus: v.optional(v.string()), // "active", "canceled", "past_due", etc.

    appKey: v.optional(v.string()), // "studentlyai"

    // Onboarding fields (Phase 3 — non-blocking, quality-driven)
    onboardingCompleted: v.optional(v.boolean()),
    onboardingStep: v.optional(v.number()),
    onboardingData: v.optional(v.any()),

    // Referral programme controls (independent of account status)
    referralBanned: v.optional(v.boolean()),
    referralPaused: v.optional(v.boolean()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_subject", ["subject"])
    .index("by_email", ["email"])
    .index("by_appKey", ["appKey"])
    .index("by_stripeCustomerId", ["stripeCustomerId"]),

  /**
   * User-uploaded files (stored in Convex _storage)
   */
  files: defineTable({
    userId: v.id("users"),
    storageId: v.optional(v.id("_storage")),
    filename: v.string(),
    mimeType: v.string(),
    size: v.number(),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_createdAt", ["userId", "createdAt"]),

  /**
   * User-owned notes
   */
  notes: defineTable({
    userId: v.id("users"),
    title: v.string(),
    content: v.string(),
    workspaceId: v.optional(v.id("workspaces")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_updatedAt", ["userId", "updatedAt"])
    .index("by_workspace", ["workspaceId"]),

  /**
   * Workspaces — collaborative academic containers
   */
  workspaces: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    description: v.optional(v.string()),
    color: v.optional(v.string()),
    icon: v.optional(v.string()),
    inviteCode: v.optional(v.string()),
    memoryScope: v.optional(v.union(v.literal("PROJECT_ONLY"), v.literal("GLOBAL"))),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_inviteCode", ["inviteCode"]),

  /**
   * Workspace membership (join table)
   */
  workspaceMembers: defineTable({
    workspaceId: v.id("workspaces"),
    userId: v.id("users"),
    role: v.union(v.literal("owner"), v.literal("member")),
    joinedAt: v.number(),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_user", ["userId"])
    .index("by_workspace_user", ["workspaceId", "userId"]),

  /**
   * Groups — paid-only collaborative AI spaces
   */
  groups: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    description: v.optional(v.string()),
    instructions: v.optional(v.string()),
    inviteCode: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_inviteCode", ["inviteCode"]),

  /**
   * Group membership (join table)
   */
  groupMembers: defineTable({
    groupId: v.id("groups"),
    userId: v.id("users"),
    role: v.union(v.literal("owner"), v.literal("member")),
    joinedAt: v.number(),
  })
    .index("by_group", ["groupId"])
    .index("by_user", ["userId"])
    .index("by_group_user", ["groupId", "userId"]),

  /**
   * User-owned AI agents (Phase 6 foundation)
   */
  agents: defineTable({
    userId: v.id("users"),

    slug: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    systemPrompt: v.string(),
    allowedTools: v.array(v.string()),

    status: v.union(v.literal("active"), v.literal("disabled")),
    isPrebuilt: v.boolean(),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_slug", ["userId", "slug"])
    .index("by_user_updatedAt", ["userId", "updatedAt"]),

  /**
   * Chat sessions
   */
  chatSessions: defineTable({
    userId: v.id("users"),
    appKey: v.optional(v.string()),

    title: v.optional(v.string()),
    status: v.union(v.literal("active"), v.literal("ended")),
    client: v.optional(v.union(v.literal("web"), v.literal("mobile"))),
    workspaceId: v.optional(v.string()),

    createdAt: v.number(),
    updatedAt: v.number(),
    endedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_user_status", ["userId", "status"])
    .index("by_appKey_createdAt", ["appKey", "createdAt"]),

  /**
   * Raw chat messages (append-only)
   */
  chatMessages: defineTable({
    sessionId: v.id("chatSessions"),
    userId: v.id("users"),
    appKey: v.optional(v.string()),

    role: v.union(
      v.literal("system"),
      v.literal("user"),
      v.literal("assistant"),
    ),

    content: v.string(),

    model: v.optional(v.string()),
    provider: v.optional(v.string()),
    latencyMs: v.optional(v.number()),
    tokenCount: v.optional(v.number()),

    createdAt: v.number(),
  })
    .index("by_session_createdAt", ["sessionId", "createdAt"])
    .index("by_user_createdAt", ["userId", "createdAt"])
    .index("by_appKey_createdAt", ["appKey", "createdAt"]),

  /**
   * Derived interaction metadata (training / analytics)
   */
  chatInteractionMeta: defineTable({
    sessionId: v.id("chatSessions"),
    userId: v.id("users"),
    appKey: v.optional(v.string()),

    messageStartId: v.id("chatMessages"),
    messageEndId: v.id("chatMessages"),

    intent: v.optional(
      v.union(
        v.literal("explain"),
        v.literal("direct_answer"),
        v.literal("worked_solution"),
        v.literal("mixed"),
        v.literal("unknown"),
      ),
    ),

    urgency: v.optional(
      v.union(
        v.literal("low"),
        v.literal("medium"),
        v.literal("high"),
        v.literal("unknown"),
      ),
    ),

    subject: v.optional(v.string()),
    educationLevel: v.optional(v.string()),

    answerAccepted: v.optional(v.union(v.boolean(), v.null())),
    confidenceScore: v.optional(v.number()),

    // Controls whether this interaction can be exported for training
    trainingEligible: v.union(v.literal(true), v.literal(false)),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_session", ["sessionId"])
    .index("by_user_createdAt", ["userId", "createdAt"])
    .index("by_trainingEligible_createdAt", ["trainingEligible", "createdAt"]),

  /**
   * Optional user feedback on an interaction
   */
  chatInteractionFeedback: defineTable({
    interactionMetaId: v.id("chatInteractionMeta"),
    sessionId: v.id("chatSessions"),
    userId: v.id("users"),
    appKey: v.optional(v.string()),

    rating: v.union(v.literal(1), v.literal(-1)),
    note: v.optional(v.string()),

    createdAt: v.number(),
  })
    .index("by_interaction", ["interactionMetaId"])
    .index("by_user_createdAt", ["userId", "createdAt"]),

  /**
   * Assignment submissions (plagiarism / AI detection)
   */
  assignmentSubmissions: defineTable({
    userId: v.id("users"),
    appKey: v.optional(v.string()),

    contentText: v.optional(v.string()),
    contentFileId: v.optional(v.id("_storage")),

    contentHash: v.string(),
    wordCount: v.optional(v.number()),
    language: v.optional(v.string()),
    subject: v.optional(v.string()),
    educationLevel: v.optional(v.string()),

    plagiarismScore: v.optional(v.number()),
    aiLikelihoodScore: v.optional(v.number()),
    reportJson: v.optional(v.any()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user_createdAt", ["userId", "createdAt"])
    .index("by_hash", ["contentHash"])
    .index("by_appKey_createdAt", ["appKey", "createdAt"]),

  /**
   * Explicit, immutable consent records
   */
  dataUsageConsent: defineTable({
    userId: v.id("users"),
    appKey: v.optional(v.string()),

    sourceType: v.union(v.literal("chat"), v.literal("assignment")),
    sourceId: v.string(),

    consentScope: v.literal("model_training"),
    consentGiven: v.boolean(),
    consentVersion: v.string(), // e.g. "v1"

    recordedAt: v.number(),
  })
    .index("by_user_recordedAt", ["userId", "recordedAt"])
    .index("by_source", ["sourceType", "sourceId"])
    .index("by_appKey_recordedAt", ["appKey", "recordedAt"]),

  /**
   * Offline training export jobs
   */
  trainingExportJobs: defineTable({
    appKey: v.optional(v.string()),

    status: v.union(
      v.literal("queued"),
      v.literal("running"),
      v.literal("done"),
      v.literal("failed"),
    ),

    source: v.union(v.literal("chat"), v.literal("assignment")),
    params: v.any(),

    outputFileId: v.optional(v.id("_storage")),
    error: v.optional(v.string()),

    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_status_createdAt", ["status", "createdAt"]),

  /**
   * Subscription plans
   * Schema mirrors Prisma Plan table structure
   * Phase 1: Empty table is valid - data import deferred to Phase 2
   */
  plans: defineTable({
    // Plan slug (e.g., "pro", "elite", "ultimate")
    slug: v.string(),

    // Display name
    name: v.string(),

    // Brand identifier
    brand: v.string(),

    // Whether plan is active
    isActive: v.boolean(),

    // Whether to highlight this plan
    isHighlighted: v.boolean(),

    // Display order
    displayOrder: v.number(),

    // Plan description
    description: v.optional(v.string()),

    // Fair use flag
    isFairUse: v.boolean(),

    // Public visibility
    isPublic: v.boolean(),

    // Default model for auto mode
    defaultAutoModelId: v.optional(v.string()),

    // Monthly credit allocation for this plan (unified credit pool)
    monthlyCredits: v.optional(v.number()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_isActive", ["isActive"])
    .index("by_displayOrder", ["displayOrder"]),

  /**
   * Plan pricing per currency
   * Schema mirrors Prisma PlanPrice table structure
   */
  planPrices: defineTable({
    // References plan slug (e.g., "pro", "elite", "ultimate")
    planSlug: v.string(),

    // ISO 4217 currency code (e.g., "GBP", "USD", "EUR")
    currency: v.string(),

    // Price in smallest currency unit (e.g., pence/cents)
    amount: v.number(),

    // Stripe price ID (optional, for checkout integration)
    stripePriceId: v.optional(v.string()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_planSlug", ["planSlug"])
    .index("by_planSlug_currency", ["planSlug", "currency"]),

  /**
   * Global AI model governance policy
   * Central source of truth for model-level billing + safety controls.
   */
  models: defineTable({
    // Canonical model identifier (e.g., "anthropic/claude-3.5-sonnet")
    modelId: v.string(),

    // Model modality
    type: v.union(
      v.literal("text"),
      v.literal("image"),
      v.literal("code"),
      v.literal("embedding"),
      v.literal("tool"),
    ),

    // Global enable/disable
    enabled: v.boolean(),

    // Economic tuning
    multiplier: v.number(),
    bufferFactor: v.number(),

    // Optional display badge (e.g. "#1 Academia", "1M context")
    badge: v.optional(v.string()),

    // Request caps
    maxUsdPerRequest: v.optional(v.number()),
    maxTokensPerRequest: v.optional(v.number()),
    maxImagesPerRequest: v.optional(v.number()),
    maxToolCallsPerRequest: v.optional(v.number()),
    maxExecutionSeconds: v.optional(v.number()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_modelId", ["modelId"])
    .index("by_enabled", ["enabled"])
    .index("by_type_enabled", ["type", "enabled"]),

  /**
   * Plan to AI Model mapping (join table)
   * Schema mirrors Prisma PlanModel table structure
   * Phase 1: Empty table is valid - data import deferred to Phase 2
   */
  planModels: defineTable({
    // References plan.slug (e.g., "pro", "elite", "ultimate")
    planId: v.string(),

    // Canonical model identifier (e.g., "deepseek/deepseek-v3.2")
    aiModelId: v.string(),

    // Routing priority (1 = highest priority)
    priority: v.number(),

    // Per-request token limit (optional)
    maxTokens: v.optional(v.number()),

    // Monthly USD spending cap (optional, cents as integer)
    monthlyCapUsd: v.optional(v.number()),

    // Current month's accumulated spend (cents as integer)
    currentMonthUsd: v.optional(v.number()),

    // Last cap reset timestamp
    lastCapReset: v.optional(v.number()),

    // Daily token limit (optional)
    dailyTokenLimit: v.optional(v.number()),

    // Monthly token limit (optional)
    monthlyTokenLimit: v.optional(v.number()),

    // Whether this model is enabled for this plan
    enabled: v.boolean(),

    // Plan-specific billing overrides
    multiplierOverride: v.optional(v.number()),
    bufferOverride: v.optional(v.number()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_planId", ["planId"])
    .index("by_aiModelId", ["aiModelId"])
    .index("by_planId_enabled", ["planId", "enabled"])
    .index("by_planId_aiModelId", ["planId", "aiModelId"]),

  /**
   * Plan feature toggles (feature matrix by plan)
   */
  planFeatures: defineTable({
    // References plan.slug
    planSlug: v.string(),

    // Stable feature identifier (e.g., "chat", "deep_search")
    featureSlug: v.string(),

    // Whether the feature is enabled for this plan
    enabled: v.boolean(),

    // Optional metadata for feature-specific tuning
    metadata: v.optional(v.any()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_planSlug", ["planSlug"])
    .index("by_featureSlug", ["featureSlug"])
    .index("by_planSlug_featureSlug", ["planSlug", "featureSlug"]),

  /**
   * Plan usage limits/config
   */
  planLimits: defineTable({
    // References plan.slug
    planSlug: v.string(),

    // Core limits used by the admin comparison matrix
    chatResponsesPerMonth: v.optional(v.number()),
    agentInvocationsPerMonth: v.optional(v.number()),
    fileUploadsPerMonth: v.optional(v.number()),
    storageLimitMb: v.optional(v.number()),
    deepSearchEnabled: v.optional(v.boolean()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_planSlug", ["planSlug"])
    .index("by_updatedAt", ["updatedAt"]),

  /**
   * Usage logs for AI model tracking
   * Schema mirrors Prisma UsageLog table structure
   * Phase 1: Empty table is valid - data import deferred to Phase 2
   */
  usageLogs: defineTable({
    // User who made the request
    userId: v.string(),

    // Session identifier (optional)
    sessionId: v.optional(v.string()),

    // Type of usage (chat, structured_output, etc.)
    type: v.string(),

    // Model identifier used for the request (provider format)
    modelId: v.string(),

    // Input tokens consumed
    inputTokens: v.number(),

    // Output tokens consumed
    outputTokens: v.number(),

    // Cost in cents
    costCents: v.number(),

    // Cost in USD (string for precision)
    costUsd: v.optional(v.string()),

    // Real provider cost for this request (USD)
    providerCostUsd: v.optional(v.number()),

    // Internal credit charge
    creditsCharged: v.optional(v.number()),

    // Final billing coefficients used
    multiplierApplied: v.optional(v.number()),
    bufferApplied: v.optional(v.number()),

    // Model modality used for this request
    modelType: v.optional(
      v.union(
        v.literal("text"),
        v.literal("image"),
        v.literal("code"),
        v.literal("embedding"),
        v.literal("tool"),
      ),
    ),

    // Optional usage modality counters
    imageCount: v.optional(v.number()),
    toolCallCount: v.optional(v.number()),
    executionSeconds: v.optional(v.number()),

    // Fine-grained cost breakdown (USD)
    breakdown: v.optional(
      v.object({
        tokenCostUsd: v.optional(v.number()),
        imageCostUsd: v.optional(v.number()),
        toolCostUsd: v.optional(v.number()),
        executionCostUsd: v.optional(v.number()),
      }),
    ),

    // Profitability signal: credits * unit_usd - provider cost
    marginDeltaUsd: v.optional(v.number()),

    // Internal unit conversion at charge time (for auditability)
    internalUnitUsd: v.optional(v.number()),

    // Soft anomaly markers
    anomalyFlags: v.optional(v.array(v.string())),

    // Plan ID at time of request
    planId: v.optional(v.string()),

    // AI model ID reference (canoncial identifier)
    aiModelId: v.optional(v.string()),

    createdAt: v.number(),
  })
    .index("by_user_createdAt", ["userId", "createdAt"])
    .index("by_modelId", ["modelId"])
    .index("by_aiModelId", ["aiModelId"])
    .index("by_planId", ["planId"]),

  /**
   * Billing config table for credit-engine conversion constants.
   * Usually one row with key = "default".
   */
  billingConfig: defineTable({
    key: v.string(),
    internalUnitUsd: v.number(),
    updatedBy: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  /**
   * Admin audit log for accountability and traceability
   * Records all admin mutations with before/after state
   * Immutable - no updates or deletes allowed
   */
  adminAuditLog: defineTable({
    // Admin who performed the action
    adminUserId: v.id("users"),
    adminEmail: v.optional(v.string()),

    // Action details
    action: v.string(), // e.g., "model.enable", "model.disable"
    targetType: v.string(), // e.g., "PlanModel", "Plan", "User"
    targetId: v.string(), // ID or composite key

    // Human-readable summary
    summary: v.string(),

    // Structured metadata (before/after values, etc.)
    metadata: v.any(),

    // Request context (if available)
    ipAddress: v.optional(v.string()),
    userAgent: v.optional(v.string()),

    // Success/failure tracking
    success: v.boolean(),
    errorMessage: v.optional(v.string()),

    createdAt: v.number(),
  })
    .index("by_admin_createdAt", ["adminUserId", "createdAt"])
    .index("by_action", ["action"])
    .index("by_targetType_targetId", ["targetType", "targetId"])
    .index("by_createdAt", ["createdAt"]),

  /**
   * User writing style profiles (Phase 12 — Style Intelligence v1)
   * One profile per user. Re-analysis overwrites, not versions.
   * Raw writing sample is NEVER stored.
   * Deleting user deletes style profile.
   */
  userStyleProfiles: defineTable({
    userId: v.id("users"),

    // Inferred writing traits (server-authoritative)
    writingTone: v.union(
      v.literal("formal"),
      v.literal("semi-formal"),
      v.literal("informal"),
    ),
    academicVoice: v.union(
      v.literal("descriptive"),
      v.literal("analytical"),
      v.literal("argumentative"),
    ),
    sentenceLengthBias: v.union(
      v.literal("short"),
      v.literal("balanced"),
      v.literal("long"),
    ),
    vocabularyComplexity: v.union(
      v.literal("basic"),
      v.literal("intermediate"),
      v.literal("advanced"),
    ),
    formalityLevel: v.number(), // 1–5
    referencingStyle: v.union(
      v.literal("harvard"),
      v.literal("apa"),
      v.literal("mla"),
      v.literal("chicago"),
      v.literal("none"),
      v.literal("unknown"),
    ),
    languageVariant: v.literal("en-GB"), // locked

    // Optional accessibility hints
    accessibilityHints: v.optional(
      v.object({
        prefersBullets: v.optional(v.boolean()),
        prefersShortParagraphs: v.optional(v.boolean()),
        avoidsDenseText: v.optional(v.boolean()),
      }),
    ),

    analysedAt: v.string(), // ISO date string

    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  /**
   * Writer documents (Phase 13 — StudentlyAI Writer v1)
   * Rich text documents stored as structured JSON.
   * Each document is also represented as a File entry (type: "document").
   * Deleting the file deletes the document.
   * One owner per document. No collaboration.
   */
  writerDocuments: defineTable({
    userId: v.id("users"),
    fileId: v.optional(v.id("files")),
    title: v.string(),
    content: v.string(), // Tiptap JSON stringified
    wordCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_updatedAt", ["userId", "updatedAt"])
    .index("by_fileId", ["fileId"]),

  /**
   * Spreadsheets (Phase 14 — StudentlyAI Sheets v1)
   * Each spreadsheet stores its data as a JSON string of sheets/cells.
   * One owner per spreadsheet. No collaboration.
   */
  spreadsheets: defineTable({
    userId: v.id("users"),
    title: v.string(),
    data: v.string(), // JSON stringified sheets data
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_updatedAt", ["userId", "updatedAt"]),

  /**
   * Presentations (Phase 14 — StudentlyAI Presentations v1)
   * Each presentation stores slides as a JSON string.
   * One owner per presentation. No collaboration.
   */
  presentations: defineTable({
    userId: v.id("users"),
    title: v.string(),
    data: v.string(), // JSON stringified slides data
    theme: v.optional(v.union(v.literal("light"), v.literal("dark"))),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_updatedAt", ["userId", "updatedAt"]),

  /**
   * Referral anti-cheat: every referral attempt with all signals (immutable log)
   */
  referralEvents: defineTable({
    referralCode: v.optional(v.string()),
    referrerId: v.optional(v.id("users")),
    referredId: v.optional(v.id("users")),
    status: v.union(
      v.literal("signup_attempt"),
      v.literal("passed"),
      v.literal("flagged"),
      v.literal("rejected"),
    ),
    signals: v.object({
      ipAddress: v.optional(v.string()),
      deviceFingerprintHash: v.optional(v.string()),
      emailDomain: v.optional(v.string()),
      isDisposableEmail: v.optional(v.boolean()),
      ipSignupCount30d: v.optional(v.number()),
      referrerVelocity24h: v.optional(v.number()),
      accountAgeMs: v.optional(v.number()),
      hasAiInteraction: v.optional(v.boolean()),
      selfReferralSignals: v.optional(v.array(v.string())),
    }),
    flagReasons: v.optional(v.array(v.string())),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_referrer", ["referrerId"])
    .index("by_referred", ["referredId"])
    .index("by_status_createdAt", ["status", "createdAt"]),

  /**
   * Referral anti-cheat: flagged referrals pending admin review
   */
  referralFlags: defineTable({
    referralEventId: v.id("referralEvents"),
    referrerId: v.optional(v.id("users")),
    referredId: v.optional(v.id("users")),
    reasonCodes: v.array(v.string()),
    status: v.union(
      v.literal("pending_review"),
      v.literal("approved"),
      v.literal("rejected"),
    ),
    reviewedBy: v.optional(v.id("users")),
    reviewedAt: v.optional(v.number()),
    reviewNote: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_status_createdAt", ["status", "createdAt"])
    .index("by_referrer", ["referrerId"])
    .index("by_referralEvent", ["referralEventId"]),

  /**
   * Referral anti-cheat: browser fingerprint hash → userId mapping
   */
  deviceFingerprints: defineTable({
    userId: v.id("users"),
    fingerprintHash: v.string(),
    userAgent: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_hash", ["fingerprintHash"]),

  /**
   * Referral anti-cheat: IP address signup history
   */
  ipSignups: defineTable({
    userId: v.id("users"),
    ipAddress: v.string(),
    whitelisted: v.optional(v.boolean()),
    whitelistedReason: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_ip", ["ipAddress"])
    .index("by_ip_createdAt", ["ipAddress", "createdAt"]),

  /**
   * Referral anti-cheat: admin-managed blocklist of disposable email domains
   */
  disposableEmailDomains: defineTable({
    domain: v.string(),
    addedBy: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_domain", ["domain"]),

  /**
   * Referral credits held in pending state until all conditions are met
   */
  pendingCredits: defineTable({
    referralEventId: v.id("referralEvents"),
    referrerId: v.id("users"),
    referredId: v.id("users"),
    referrerCredits: v.number(),
    referredCredits: v.number(),
    status: v.union(
      v.literal("pending"),
      v.literal("released"),
      v.literal("forfeited"),
    ),
    heldAt: v.number(),
    releasedAt: v.optional(v.number()),
    forfeitedAt: v.optional(v.number()),
    forfeitReason: v.optional(v.string()),
    releaseChecks: v.object({
      emailVerified: v.optional(v.boolean()),
      accountAge24h: v.optional(v.boolean()),
      hasAiInteraction: v.optional(v.boolean()),
      noActiveFlags: v.optional(v.boolean()),
    }),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_referrer", ["referrerId"])
    .index("by_referred", ["referredId"])
    .index("by_status_createdAt", ["status", "createdAt"])
    .index("by_referralEvent", ["referralEventId"]),

  /**
   * Credit top-up purchases (one-time Stripe payments)
   * Each row represents a student's credit top-up purchase.
   */
  creditTopups: defineTable({
    userId: v.id("users"),
    stripeSessionId: v.string(),
    stripePriceId: v.string(),
    packageKey: v.string(),
    credits: v.number(),
    amountGbp: v.number(),
    status: v.union(
      v.literal("pending"),
      v.literal("fulfilled"),
      v.literal("failed"),
    ),
    fulfilledAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_stripeSessionId", ["stripeSessionId"])
    .index("by_userId_createdAt", ["userId", "createdAt"])
    .index("by_status_createdAt", ["status", "createdAt"]),

  /**
   * Credit top-up product catalogue (seeded from Stripe)
   * Stores the 4 top-up packages with their Stripe Price IDs.
   */
  creditTopupPrices: defineTable({
    packageKey: v.string(),
    label: v.string(),
    credits: v.number(),
    amountGbp: v.number(),
    stripePriceId: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_packageKey", ["packageKey"]),

  stripeWebhookEvents: defineTable({
    stripeEventId: v.string(),
    eventType: v.string(),
    status: v.union(v.literal("processing"), v.literal("processed")),
    processingLeaseExpiresAt: v.optional(v.number()),
    claimedAt: v.number(),
    processedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_stripeEventId", ["stripeEventId"])
    .index("by_status_updatedAt", ["status", "updatedAt"]),

  /**
   * Feature flags for kill switches and admin controls
   * DB-backed feature toggles that can be changed without redeploying
   */
  featureFlags: defineTable({
    // Unique key for the flag (e.g., "chat_enabled", "ai_global_enabled")
    key: v.string(),

    // Whether the feature is enabled
    enabled: v.boolean(),

    // Admin who last updated this flag
    updatedBy: v.optional(v.string()),

    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),
});
