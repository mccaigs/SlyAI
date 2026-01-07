# Production Lock-Down & Week-1 Safety Net

**Status:** ✅ PRODUCTION READY  
**Last Updated:** 2026-01-06  
**Version:** 1.0

This document is the **single source of truth** for production deployment and emergency response.

---

## 🎯 Overview

StudentlyAI is hardened for production with:
- ✅ Environment safety enforcement
- ✅ Global kill-switch capability
- ✅ Rate limiting & abuse protection
- ✅ Cost & spend guardrails
- ✅ Incident logging & categorization
- ✅ Safe degradation rules
- ✅ User-facing calm failure modes

**Guiding Principle:** *"If something goes wrong at 3am, the system should fail quietly, safely, and cheaply."*

---

## 🔒 PART 1: Environment Safety

### Environment Separation

Three environments with strict separation:
- **Development** - Local development, debug logging enabled
- **Staging** - Pre-production testing, info logging
- **Production** - Live system, warn/error logging only

### Blocked Operations in Production

The following operations are **automatically blocked** in production:
- `prisma db push` (schema auto-sync)
- Debug logging to external services
- Test routes and endpoints
- Development-only features

### Production Configuration Validation

On startup, production environment validates:

**Required Environment Variables:**
```bash
DATABASE_URL          # Must NOT contain "localhost"
NEXTAUTH_SECRET       # Required for auth
NEXTAUTH_URL          # Must NOT contain "localhost"
ENCRYPTION_MASTER_KEY # Must be exactly 64 hex characters (32 bytes)
NODE_ENV=production   # Must be set
```

**Forbidden Settings:**
```bash
DEBUG=true            # Must be disabled
DATABASE_URL=localhost # Cannot point to localhost
```

**Validation Behavior:**
- ❌ If validation fails → Process exits immediately with error
- ✅ If validation passes → Server starts normally

### Files

- `lib/environment.ts` - Environment validation and safety checks

---

## 🚨 PART 2: Emergency Controls

### Global Kill-Switch

Platform can be frozen instantly via feature flags (no redeploy required):

**Kill-Switch Flags:**
```typescript
platform_enabled           // Master switch - freezes entire platform
ai_execution_enabled       // Disables all AI features
read_only_mode            // Allows reads, blocks writes
provider_{id}_enabled     // Disable specific AI provider
```

**How to Activate:**

1. **Via Database:**
   ```sql
   -- Freeze entire platform
   UPDATE "FeatureFlag" 
   SET enabled = false 
   WHERE slug = 'platform_enabled';

   -- Disable AI execution only
   UPDATE "FeatureFlag" 
   SET enabled = false 
   WHERE slug = 'ai_execution_enabled';

   -- Enable read-only mode
   UPDATE "FeatureFlag" 
   SET enabled = true 
   WHERE slug = 'read_only_mode';
   ```

2. **Via Admin API** (when implemented):
   ```bash
   POST /api/admin/emergency/freeze
   POST /api/admin/emergency/disable-ai
   POST /api/admin/emergency/read-only
   ```

**User Experience:**
- Platform frozen → "We're performing essential maintenance. Back shortly."
- AI disabled → "AI features temporarily unavailable. Other features working."
- Read-only → "Platform in read-only mode. View content, cannot make changes."

**Admin Access:**
- Kill-switch requires SUPERADMIN role
- All changes logged in `AdminAuditLog`
- Changes take effect immediately (no cache delay)

### Files

- `lib/emergency.ts` - Emergency controls and kill-switch logic
- `lib/safe-degradation.ts` - User-facing messages

---

## 🛡️ PART 3: Rate Limiting

### Rate Limit Tiers

**General API Limits (per minute):**
```
Free:       10 requests/min
Basic:      30 requests/min
Premium:   100 requests/min
Enterprise: 500 requests/min
```

**AI Execution Limits (stricter, per minute):**
```
Free:        5 AI requests/min
Basic:      15 AI requests/min
Premium:    50 AI requests/min
Enterprise: 200 AI requests/min
```

**Auth Endpoints (global):**
```
All users: 5 requests/min
```

**IP-Based Limits (global):**
```
All IPs: 100 requests/min
```

### Rate Limit Enforcement

- ✅ Server-side only (not client-side)
- ✅ In-memory store (upgrade to Redis for production scale)
- ✅ Automatic cleanup of expired entries
- ✅ Returns `429 Too Many Requests` with `Retry-After` header

### Rate Limit Headers

API responses include:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 87
X-RateLimit-Reset: 1704567890
```

### Abuse Protection

Rate limits prevent:
- Credit drain attacks
- Provider API abuse
- DDoS attempts
- Credential stuffing (auth endpoints)

### Files

- `lib/rate-limit.ts` - Rate limiting implementation

---

## 💰 PART 4: Cost Guardrails

### Spend Caps

**Daily Caps (per user):**
```
Free:       $0.50/day
Basic:      $2.00/day
Premium:   $10.00/day
Enterprise: $50.00/day
```

**Monthly Caps (per user):**
```
Free:       $5.00/month
Basic:     $50.00/month
Premium:  $250.00/month
Enterprise: $1,500.00/month
```

**Global Emergency Ceiling:**
```
Platform-wide: $1,000/day (configurable via GLOBAL_DAILY_SPEND_CEILING)
```

### Enforcement Rules

1. **Pre-execution checks** - Cost estimated before AI call
2. **Hard limits** - Request rejected if cap would be exceeded
3. **No silent overruns** - Always fails safely with clear message
4. **Atomic updates** - Spend tracking uses database transactions

### Spend Limit Behavior

**Daily Limit Hit:**
- ❌ Request blocked
- 💬 "You've reached your daily limit. Resets tomorrow."
- ✅ Retryable: Yes (after reset)

**Monthly Limit Hit:**
- ❌ Request blocked
- 💬 "You've reached your monthly limit. Upgrade for more usage."
- ✅ Retryable: No (must upgrade)

**Global Ceiling Hit:**
- ❌ All requests blocked
- 💬 "AI services experiencing high demand. Try again shortly."
- 🚨 CRITICAL incident logged
- ✅ Retryable: Yes (after spend drops)

### Cost Anomaly Detection

System logs incident if:
- Actual cost > 3x estimated cost
- Triggers investigation
- Does not block request (already executed)

### Files

- `lib/cost-guardrails.ts` - Spend cap enforcement

---

## 📊 PART 5: Incident Logging

### Incident Categories

All incidents are categorized for rapid response:

1. **provider_outage** - AI provider unavailable
2. **cost_anomaly** - Unexpected cost spike
3. **auth_failure** - Authentication issues
4. **data_integrity** - Database consistency issues
5. **rate_limit_breach** - Rate limit exceeded
6. **spend_limit_breach** - Cost cap exceeded
7. **circuit_breaker_open** - Provider circuit opened
8. **encryption_failure** - Encryption/decryption failed
9. **gdpr_failure** - GDPR operation failed
10. **unknown** - Uncategorized error

### Incident Severity

- **Critical** - Immediate action required (data loss, security breach)
- **High** - Significant impact (provider outage, cost anomaly)
- **Medium** - Moderate impact (rate limits, auth failures)
- **Low** - Minor issues (expected errors)

### Incident Logging

Every incident includes:
- ✅ Correlation ID (end-to-end tracing)
- ✅ Category and severity
- ✅ User ID (if applicable)
- ✅ Provider ID (if applicable)
- ✅ Error message and stack trace
- ✅ Timestamp
- ✅ Metadata (context-specific)

### Incident Storage

Incidents stored in:
- `RequestLog` table (queryable)
- Console logs (structured JSON)
- Application logs (via Logger)

### Querying Incidents

```typescript
// Get recent incidents
const incidents = await getRecentIncidents("provider_outage", 50);

// Get incident statistics
const stats = await getIncidentStats(24); // Last 24 hours
console.log(`Critical incidents: ${stats.critical}`);
console.log(`By category:`, stats.byCategory);
```

### Files

- `lib/incident.ts` - Incident logging and categorization

---

## 🎭 PART 6: Safe Degradation

### Degradation Principles

1. **Never expose internals** - No stack traces to users
2. **Calm messaging** - Clear, reassuring language
3. **Actionable guidance** - Tell users what to do
4. **Retryability** - Indicate if retry will help

### User-Facing Messages

**Platform Frozen:**
```
"We're performing essential maintenance. The platform will be back shortly."
```

**AI Disabled:**
```
"AI features are temporarily unavailable while we perform updates."
```

**Rate Limited:**
```
"You're making requests too quickly. Please wait 30 seconds."
```

**Daily Spend Cap:**
```
"You've reached your daily AI usage limit. Your limit will reset tomorrow."
```

**Monthly Spend Cap:**
```
"You've reached your monthly AI usage limit. Upgrade your plan for more usage."
```

**Provider Outage:**
```
"This AI service is temporarily unavailable. Please try a different model."
```

**Internal Error:**
```
"Something went wrong. We've been notified and are looking into it."
```

### Error Response Format

All API errors return:
```json
{
  "error": {
    "message": "User-friendly message",
    "code": "ERROR_CODE",
    "retryable": true,
    "retryAfter": 30
  }
}
```

### Degradation Scenarios

**All Providers Down:**
- Show: "AI services temporarily unavailable."
- Action: User can browse, cannot use AI features
- Logging: High severity incident

**Cost Limit Hit:**
- Show: "You've reached your usage limit."
- Action: User must wait or upgrade
- Logging: Medium severity (expected behavior)

**Database Error:**
- Show: "Technical difficulties. Please try again."
- Action: User should retry
- Logging: Critical incident

### Files

- `lib/safe-degradation.ts` - Safe error responses and messaging

---

## ✅ PART 7: Pre-Launch Checklist

### Environment Variables

**Required:**
```bash
# Database
DATABASE_URL="postgresql://..."

# Auth
NEXTAUTH_URL="https://studentlyai.com"
NEXTAUTH_SECRET="<generate-with-openssl-rand-base64-32>"

# Encryption
ENCRYPTION_MASTER_KEY="<generate-with-openssl-rand-hex-32>"

# Environment
NODE_ENV="production"

# API Keys (encrypted in database)
# Set via admin panel after deployment
```

**Optional:**
```bash
# Cost Controls
GLOBAL_DAILY_SPEND_CEILING="1000"  # Default: $1000/day

# Stripe (if using payments)
STRIPE_SECRET_KEY="sk_live_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_live_..."
```

### Database Setup

1. **Run migrations:**
   ```bash
   npx prisma migrate deploy
   ```

2. **Verify tables exist:**
   ```sql
   SELECT table_name FROM information_schema.tables 
   WHERE table_schema = 'public' 
   ORDER BY table_name;
   ```

   Should include:
   - `PlanModel`
   - `PlanFeature`
   - `FeatureFlag`
   - `RequestLog`
   - `ProviderHealthLog`
   - `CircuitBreakerState`
   - `DataDeletionRequest`
   - `EncryptedSecret`

3. **Migrate API keys to encryption:**
   ```typescript
   import { migrateApiKeysToEncryption } from '@/lib/encryption';
   const result = await migrateApiKeysToEncryption();
   console.log(`Migrated ${result.migrated} keys`);
   ```

### Feature Flags Setup

Create initial feature flags:

```sql
-- Enable platform by default
INSERT INTO "FeatureFlag" (id, slug, name, enabled, environment)
VALUES (gen_random_uuid(), 'platform_enabled', 'Platform Enabled', true, 'production');

-- Enable AI execution by default
INSERT INTO "FeatureFlag" (id, slug, name, enabled, environment)
VALUES (gen_random_uuid(), 'ai_execution_enabled', 'AI Execution Enabled', true, 'production');

-- Disable read-only mode by default
INSERT INTO "FeatureFlag" (id, slug, name, enabled, environment)
VALUES (gen_random_uuid(), 'read_only_mode', 'Read Only Mode', false, 'production');
```

### Plan-Model Configuration

Map AI models to plans:

```sql
-- Example: Map GPT-4 to Premium plan
INSERT INTO "PlanModel" (id, "planId", "aiModelId", priority, "maxTokens", "monthlyCapUsd", enabled)
VALUES (
  gen_random_uuid(),
  '<premium-plan-id>',
  '<gpt4-model-id>',
  1,
  8000,
  100.00,
  true
);
```

### Verification Steps

**1. Environment Validation:**
```bash
# Should start without errors
npm run build
npm start
```

**2. Kill-Switch Test:**
```sql
-- Freeze platform
UPDATE "FeatureFlag" SET enabled = false WHERE slug = 'platform_enabled';
-- Try to access site - should show maintenance message
-- Unfreeze
UPDATE "FeatureFlag" SET enabled = true WHERE slug = 'platform_enabled';
```

**3. Rate Limit Test:**
```bash
# Make 20 rapid requests as free user
# Should get 429 after 10 requests
for i in {1..20}; do curl https://api.studentlyai.com/test; done
```

**4. Cost Limit Test:**
```typescript
// Simulate user hitting daily cap
// Should block request with clear message
```

**5. GDPR Test:**
```bash
# Export user data
curl https://studentlyai.com/api/gdpr/export

# Request deletion
curl -X POST https://studentlyai.com/api/gdpr/delete
```

**6. Incident Logging Test:**
```typescript
// Trigger an error
// Check RequestLog table for incident
// Verify correlation ID is present
```

### Launch GO / NO-GO Criteria

**GO if:**
- ✅ All environment variables set
- ✅ Database migrations applied
- ✅ API keys encrypted
- ✅ Feature flags configured
- ✅ Kill-switch tested and working
- ✅ Rate limits enforced
- ✅ Cost caps enforced
- ✅ GDPR endpoints working
- ✅ Incidents logging correctly
- ✅ Error messages are user-friendly

**NO-GO if:**
- ❌ Any environment variable missing
- ❌ Plaintext API keys in database
- ❌ Kill-switch not working
- ❌ Cost caps not enforced
- ❌ Stack traces exposed to users
- ❌ Critical incidents not logging

---

## 🚑 Emergency Response

### 3am Incident Response

**Step 1: Assess Severity**

Check incident logs:
```sql
SELECT * FROM "RequestLog" 
WHERE method = 'INCIDENT' 
AND "createdAt" > NOW() - INTERVAL '1 hour'
ORDER BY "createdAt" DESC;
```

**Step 2: Immediate Actions**

**If provider outage:**
```sql
-- Disable failing provider
UPDATE "FeatureFlag" 
SET enabled = false 
WHERE slug = 'provider_openai_enabled';
```

**If cost runaway:**
```sql
-- Freeze AI execution
UPDATE "FeatureFlag" 
SET enabled = false 
WHERE slug = 'ai_execution_enabled';
```

**If data integrity issue:**
```sql
-- Enable read-only mode
UPDATE "FeatureFlag" 
SET enabled = true 
WHERE slug = 'read_only_mode';
```

**If complete failure:**
```sql
-- Freeze entire platform
UPDATE "FeatureFlag" 
SET enabled = false 
WHERE slug = 'platform_enabled';
```

**Step 3: Investigate**

Use correlation IDs to trace requests:
```sql
SELECT * FROM "RequestLog" 
WHERE "correlationId" = 'req_abc123'
ORDER BY "createdAt";
```

Check provider health:
```sql
SELECT * FROM "CircuitBreakerState"
WHERE state = 'open';
```

Check global spend:
```sql
SELECT SUM("costUsd") as total_spend
FROM "UsageLog"
WHERE "createdAt" > CURRENT_DATE;
```

**Step 4: Communicate**

- Update status page
- Notify users via email (if extended outage)
- Post to social media (if public-facing)

**Step 5: Resolve & Re-enable**

Once fixed:
```sql
-- Re-enable systems
UPDATE "FeatureFlag" 
SET enabled = true 
WHERE slug = 'platform_enabled';
```

### Emergency Contacts

- **On-Call Engineer:** [Contact info]
- **Database Admin:** [Contact info]
- **Infrastructure:** [Contact info]

### Runbooks

**Provider Outage:**
1. Disable provider via feature flag
2. Check circuit breaker state
3. Verify other providers working
4. Monitor for recovery
5. Re-enable when stable

**Cost Runaway:**
1. Freeze AI execution immediately
2. Check global spend vs ceiling
3. Identify high-spend users
4. Investigate cost anomalies
5. Adjust caps if needed
6. Re-enable with monitoring

**Database Issues:**
1. Enable read-only mode
2. Check database connection
3. Verify migrations applied
4. Check for locks/deadlocks
5. Restore from backup if needed
6. Re-enable writes when stable

---

## 📈 Monitoring & Alerts

### Critical Alerts

**Set up alerts for:**

1. **Global spend > 80% of ceiling**
   - Alert: Slack/PagerDuty
   - Action: Review spend, consider raising ceiling

2. **Circuit breaker opens**
   - Alert: Slack
   - Action: Check provider status

3. **Critical incidents**
   - Alert: PagerDuty
   - Action: Immediate investigation

4. **Platform frozen**
   - Alert: PagerDuty
   - Action: Verify intentional

5. **GDPR deletion failures**
   - Alert: Email + Slack
   - Action: Manual intervention required

### Monitoring Queries

**Daily spend check:**
```sql
SELECT SUM("costUsd") as daily_spend
FROM "UsageLog"
WHERE "createdAt" > CURRENT_DATE;
```

**Incident count:**
```sql
SELECT COUNT(*) as incident_count
FROM "RequestLog"
WHERE method = 'INCIDENT'
AND "createdAt" > NOW() - INTERVAL '1 hour';
```

**Rate limit violations:**
```sql
SELECT COUNT(*) as rate_limit_hits
FROM "RequestLog"
WHERE "statusCode" = 429
AND "createdAt" > NOW() - INTERVAL '1 hour';
```

**Provider health:**
```sql
SELECT "providerId", state, "failureCount"
FROM "CircuitBreakerState"
WHERE state != 'closed';
```

---

## 📚 Additional Resources

- **Production Readiness:** `docs/PRODUCTION_READINESS.md`
- **Deployment Summary:** `DEPLOYMENT_SUMMARY.md`
- **Prisma Schema:** `prisma/schema.prisma`
- **Environment Example:** `.env.example`

---

## 🎯 Week-1 Success Metrics

**Platform Stability:**
- Uptime > 99.5%
- No critical incidents
- No cost overruns

**Safety Systems:**
- Kill-switch tested and working
- Rate limits preventing abuse
- Cost caps preventing overruns
- All incidents categorized and logged

**User Experience:**
- No stack traces exposed
- Clear error messages
- Graceful degradation
- Fast incident response (< 5 min)

---

**Document Owner:** Engineering Team  
**Review Frequency:** Weekly for first month, then monthly  
**Last Reviewed:** 2026-01-06

**Emergency Hotline:** [To be configured]  
**Status Page:** [To be configured]
