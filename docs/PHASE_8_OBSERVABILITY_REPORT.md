# Phase 8: Observe & Stabilise — Observability Report

**Date:** 2026-02-09
**Scope:** Post-launch hardening — operational visibility and safety improvements only.
**Constraint:** No new features, no schema changes, no UX changes, no new routes.

---

## 1. What Was Audited

### API Routes
- `/api/chat/route.ts` — all error paths in enforcement, AI execution, usage logging, message persistence
- `/api/plagiarism/route.ts` — all error paths in enforcement, AI analysis, result parsing, usage logging
- `/api/stripe/webhook/route.ts` — all webhook handler paths (checkout, subscription update/delete, payment failure)

### Convex Actions & Mutations
- `convex/chatAction.ts` — enforcement helpers (subscription, feature flags, usage limits), AI execution, usage logging
- `convex/usageEnforcement.ts` — `logUsage` mutation, `checkUsageLimits` query
- `convex/subscriptions.ts` — `checkSubscriptionAccess`, webhook-driven mutations
- `convex/featureFlags.ts` — `checkAIAccess` query
- `convex/onboarding.ts` — onboarding state management (read-only audit, no changes)
- `convex/chat.ts` — message persistence, session management (read-only audit, no changes)

### Supporting Libraries
- `lib/error-tracking.ts` — structured logging utilities (already well-structured, no changes needed)
- `lib/ai-reliability.ts` — circuit breaker, timeout, error classification (already well-structured, no changes needed)
- `lib/execution/usage-logger.ts` — usage log creation and cost calculation
- `lib/execution/execution-profile.ts` — execution profiles (read-only audit, no changes)
- `lib/onboarding-context.ts` — onboarding context builder (read-only audit, no changes)
- `lib/environment.ts` — production config validation
- `lib/api-error.ts` — standardised error responses (already well-structured, no changes needed)

---

## 2. What Was Added

### 2.1 Structured JSON Logging (Task 1)

All unstructured `console.error("[Tag] message", error)` and `console.log("[Tag] message")` calls in critical paths were converted to structured JSON objects with consistent shape:

```json
{
  "timestamp": "ISO-8601",
  "level": "ERROR|WARN|INFO|FATAL",
  "event": "descriptive_event_name",
  "route|source": "origin identifier",
  "error": { "name": "...", "message": "..." }
}
```

**Files changed:**
- `app/api/chat/route.ts` — 4 enforcement error paths + 1 access denied path
- `app/api/plagiarism/route.ts` — 4 enforcement error paths + 1 access denied path + 1 dedup warning
- `convex/chatAction.ts` — 3 enforcement error paths (subscription, feature flag, usage limits)
- `app/api/stripe/webhook/route.ts` — 10 webhook handler log points (processing, completed, errors, skipped)
- `lib/execution/usage-logger.ts` — 1 error path in `logToolUsage`
- `lib/environment.ts` — 1 fatal production config validation path

### 2.2 Cost & Usage Drift Detection (Task 2)

Added centralised warning log when cost is recorded but token count is zero or missing. This fires in two locations to catch drift at both source and sink:

- **`convex/usageEnforcement.ts` → `logUsage`** — warns with event `usage_drift_detected` when `costCents > 0 && totalTokens === 0`
- **`lib/execution/usage-logger.ts` → `createUsageLog`** — warns with event `usage_drift_at_source` at calculation time

No pricing logic was changed. No dashboards were added.

### 2.3 Onboarding → Chat Quality Verification Hooks (Task 3)

Added non-invasive server-side logging in `app/api/chat/route.ts` at the onboarding enrichment section. Every chat request now emits an `onboarding_context_check` log entry containing:

- `enrichmentEnabled` — whether the `ENABLE_ONBOARDING_ENRICHMENT` flag is on
- `onboardingCompleted` — whether the user completed onboarding
- `contextInjected` — whether onboarding context was actually appended to the system prompt
- `contextLength` — length of injected context (0 if skipped)
- `detail` — reason for skip (`no_user_data`, `fetch_failed`, or absent)

Logs are:
- Server-side only (never sent to client)
- Non-identifying (no user IDs, no PII)
- Additive (no behavioural change — enrichment logic is untouched)

### 2.4 Production-Only Edge Case Guards (Task 4)

| Guard | File | Description |
|-------|------|-------------|
| Malformed JSON body | `app/api/chat/route.ts` | `req.json()` was unguarded — malformed body caused unhandled exception. Now wrapped in try/catch returning 400. |
| Empty messages array | `app/api/chat/route.ts` | Added validation that `messages` is a non-empty array before proceeding. |
| Empty AI response | `convex/chatAction.ts` | Added warning log when `completion.choices` is empty or content is blank (provider edge case). Fails open — writes empty string as before. |
| Structured webhook logs | `app/api/stripe/webhook/route.ts` | All webhook handler console calls converted to structured JSON for production log aggregation. |

All guards fail open and preserve existing behaviour.

---

## 3. What Was Explicitly NOT Changed

| Item | Reason |
|------|--------|
| Database schema | Phase 8 rule: no schema diffs |
| Pricing/cost calculation logic | Phase 8 rule: no pricing changes |
| Onboarding flow or UX | Phase 8 rule: no feature changes |
| `lib/ai-reliability.ts` | Already well-structured with circuit breaker, timeouts, and error classification |
| `lib/error-tracking.ts` | Already outputs structured JSON — no changes needed |
| `lib/api-error.ts` | Already outputs structured JSON with server-side logging — no changes needed |
| `convex/onboarding.ts` | Read-only audit — onboarding mutations are correct and well-guarded |
| `convex/chat.ts` | Read-only audit — message persistence is correct |
| `convex/subscriptions.ts` mutations | Already use structured logging via `console.log` in Convex — adequate for current scale |
| `process.exit(1)` in `environment.ts` | Deliberate fail-fast for production misconfiguration — changing would alter safety behaviour |
| `Id<"chatSessions">` type mismatch in `chat/route.ts:448` | Pre-existing type issue where API receives `string` but Convex expects `Id<"chatSessions">`. Fixing requires a type cast or schema change — deferred to avoid refactor. |
| New routes, tools, or features | Phase 8 rule: none added |

---

## 4. Known Risks Still Accepted

1. **`sessionId` type mismatch** — `app/api/chat/route.ts` passes a plain `string` sessionId to `api.chat.appendChatMessage` which expects `Id<"chatSessions">`. Works at runtime due to Convex's string-based ID system, but TypeScript reports an error. Low risk, cosmetic.

2. **Token estimation fallback** — When OpenRouter doesn't return `usage` data (e.g. streaming responses), tokens are estimated from string length (`Math.ceil(length / 4)`). This is a known approximation. The new drift detection will surface cases where this produces zero tokens with non-zero cost.

3. **Circuit breaker is in-memory** — `lib/ai-reliability.ts` uses an in-memory `Map` for circuit breaker state. On serverless (Vercel), each cold start resets the breaker. Acceptable for current scale but won't protect against sustained provider outages across instances.

4. **`process.exit(1)` on config validation** — `lib/environment.ts` calls `process.exit(1)` if production config validation fails at module load. On serverless platforms this causes silent cold-start failures. Accepted as deliberate fail-fast — the alternative (running with bad config) is worse.

5. **Onboarding enrichment is OFF by default** — The `ENABLE_ONBOARDING_ENRICHMENT` flag defaults to `"false"`. Until explicitly enabled, onboarding context is never injected. The new logging will make this visible in production logs.

6. **Webhook `PRICE_TO_PLAN` mapping** — If Stripe price environment variables are missing, the mapping is empty and plan resolution silently returns `undefined`. Already logged via `logError` — no additional guard needed.

---

## 5. Deployment Notes

- **No schema migrations required**
- **No new environment variables required**
- **No new dependencies**
- All changes are additive logging — safe to deploy with zero downtime
- Structured logs are JSON and compatible with any log aggregation service (Vercel Logs, Datadog, etc.)
