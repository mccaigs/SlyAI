# Emergency Procedures & Kill Switches

**Last Updated:** January 7, 2026  
**Owner:** Platform Operations  
**Severity:** CRITICAL - Keep Updated

---

## 🚨 Emergency Contacts

- **Platform Owner:** david@mccaigs.ai
- **On-Call:** [TBD]
- **Escalation:** [TBD]

---

## 1. Kill Switches (Instant, No Redeploy)

### 1.1 Freeze Entire Platform

**When to Use:** Critical security breach, data corruption, legal emergency

```sql
-- Connect to production database
UPDATE "FeatureFlag" 
SET enabled = false 
WHERE key = 'platform_enabled' AND environment = 'production';
```

**Effect:** All requests blocked with maintenance message  
**User Message:** "We're performing essential maintenance. The platform will be back shortly."  
**Rollback:** Set `enabled = true`

---

### 1.2 Disable AI Execution

**When to Use:** Provider outage, cost overrun, quality issues

```sql
UPDATE "FeatureFlag" 
SET enabled = false 
WHERE key = 'ai_execution_enabled' AND environment = 'production';
```

**Effect:** AI features disabled, users can still access notes/settings  
**User Message:** "AI features are temporarily unavailable while we perform updates."  
**Rollback:** Set `enabled = true`

---

### 1.3 Disable Specific AI Provider

**When to Use:** Provider-specific outage, API key compromise, quality degradation

```sql
-- Option 1: Via feature flag (preferred)
UPDATE "FeatureFlag" 
SET enabled = false 
WHERE key = 'provider_openai_enabled' AND environment = 'production';

-- Option 2: Via provider table
UPDATE "ApiProvider" 
SET "isEnabled" = false 
WHERE slug = 'openai';
```

**Effect:** Provider skipped, system falls back to alternatives  
**User Message:** "This AI service is temporarily unavailable. Please try a different model."  
**Rollback:** Set `enabled = true` or `isEnabled = true`

---

### 1.4 Enable Read-Only Mode

**When to Use:** Database maintenance, data integrity concerns, investigation

```sql
-- Create flag if doesn't exist
INSERT INTO "FeatureFlag" (id, key, enabled, environment, createdAt, updatedAt)
VALUES (gen_random_uuid(), 'read_only_mode', true, 'production', NOW(), NOW())
ON CONFLICT (key, environment) DO UPDATE SET enabled = true;
```

**Effect:** Users can read but not write (chat, notes, settings)  
**User Message:** "The platform is currently in read-only mode. You can view content but cannot make changes."  
**Rollback:** Set `enabled = false`

---

### 1.5 Disable New Signups

**When to Use:** Capacity limits, abuse wave, controlled rollout

**⚠️ Requires Code Change** - Not currently implemented

```sql
-- Prepare flag (for future implementation)
INSERT INTO "FeatureFlag" (id, key, enabled, environment, createdAt, updatedAt)
VALUES (gen_random_uuid(), 'signups_enabled', false, 'production', NOW(), NOW())
ON CONFLICT (key, environment) DO UPDATE SET enabled = false;
```

**TODO:** Add check in `/api/register` route  
**Effect:** Registration page shows "Signups temporarily closed"  
**Rollback:** Set `enabled = true`

---

### 1.6 Kill Specific Provider (Hard Kill)

**When to Use:** Provider billing issue, terms violation, permanent removal

```sql
UPDATE "ApiProvider" 
SET "isKilled" = true, "isEnabled" = false 
WHERE slug = 'provider_slug';
```

**Effect:** Provider permanently disabled, admin must manually re-enable  
**User Message:** System falls back to other providers  
**Rollback:** Set `isKilled = false`, `isEnabled = true` (admin only)

---

## 2. Deployment Rollback

### 2.1 Vercel Rollback (Instant)

1. Go to Vercel Dashboard → Project → Deployments
2. Find last known good deployment
3. Click "..." → "Promote to Production"
4. Confirm promotion

**Time to Rollback:** ~30 seconds  
**Effect:** Instant revert to previous code version  
**Note:** Database migrations are NOT rolled back

---

### 2.2 Database Migration Rollback

**⚠️ DANGEROUS - Test in Staging First**

```bash
# List migrations
npx prisma migrate status

# Mark migration as rolled back (doesn't undo changes)
npx prisma migrate resolve --rolled-back <migration_name>

# Manual rollback (write SQL to undo changes)
# Example: If migration added column, drop it
psql $DATABASE_URL -c "ALTER TABLE users DROP COLUMN new_column;"
```

**Important:** Prisma doesn't support automatic rollback - you must write manual SQL

---

## 3. API Key & Secret Rotation

### 3.1 Rotate Encryption Master Key

**When to Use:** Key compromise, security audit requirement, annual rotation

```bash
# 1. Generate new key
node -e "console.log(crypto.randomBytes(32).toString('base64'))"

# 2. Set NEW_ENCRYPTION_KEY in environment (don't replace old one yet)
# Vercel: Settings → Environment Variables → Add NEW_ENCRYPTION_KEY

# 3. Run migration script
npx tsx scripts/migrate-encrypt-api-keys.ts

# 4. Verify migration succeeded (check logs)

# 5. Update ENCRYPTION_KEY to new value
# Vercel: Settings → Environment Variables → Edit ENCRYPTION_KEY

# 6. Remove NEW_ENCRYPTION_KEY

# 7. Redeploy
```

**Downtime:** ~5 minutes  
**Risk:** High - test in staging first

---

### 3.2 Rotate Provider API Key

**When to Use:** Key compromise, provider requires rotation

```sql
-- 1. Disable provider
UPDATE "ApiProvider" 
SET "isEnabled" = false 
WHERE slug = 'openai';

-- 2. Update key via Admin Panel
-- Navigate to /admin/providers → Edit → Update API Key

-- 3. Re-enable provider
UPDATE "ApiProvider" 
SET "isEnabled" = true 
WHERE slug = 'openai';
```

**Alternative:** Use Admin UI at `/admin/providers`

---

### 3.3 Rotate NextAuth Secret

**When to Use:** Secret compromise, security audit

```bash
# 1. Generate new secret
openssl rand -base64 32

# 2. Update NEXTAUTH_SECRET in environment
# Vercel: Settings → Environment Variables → Edit NEXTAUTH_SECRET

# 3. Redeploy

# 4. All users will be logged out (JWT invalidated)
```

**Effect:** All active sessions invalidated  
**Downtime:** None (users just need to re-login)

---

### 3.4 Rotate Stripe Keys

**When to Use:** Key compromise, Stripe requires rotation

```bash
# 1. Generate new keys in Stripe Dashboard
# Dashboard → Developers → API Keys → Roll keys

# 2. Update environment variables
# STRIPE_SECRET_KEY
# STRIPE_WEBHOOK_SECRET (requires webhook re-registration)
# NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY

# 3. Update webhook endpoint in Stripe
# Dashboard → Developers → Webhooks → Update endpoint

# 4. Redeploy
```

**Downtime:** ~2 minutes (during redeploy)

---

## 4. Circuit Breaker Management

### 4.1 Check Circuit Breaker Status

```sql
SELECT 
  "providerId",
  "failureCount",
  "lastFailureAt",
  metadata
FROM "CircuitBreaker"
WHERE "lastFailureAt" > NOW() - INTERVAL '1 hour'
ORDER BY "failureCount" DESC;
```

---

### 4.2 Reset Circuit Breaker

**When to Use:** Provider recovered, false positive failures

```sql
UPDATE "CircuitBreaker" 
SET "failureCount" = 0, "lastFailureAt" = NULL 
WHERE "providerId" = 'provider_id_here';
```

---

### 4.3 Force Circuit Open (Manual Kill)

```sql
UPDATE "CircuitBreaker" 
SET "failureCount" = 999, "lastFailureAt" = NOW() 
WHERE "providerId" = 'provider_id_here';
```

**Effect:** Provider will be skipped for 5 minutes (configurable)

---

## 5. Rate Limit Management

### 5.1 Current Limitation

⚠️ **Rate limits are in-memory (per-instance)**

- Single instance: Works as designed
- Multiple instances: Rate limits are per-instance, not global
- **Solution:** Upgrade to Redis for distributed rate limiting

---

### 5.2 Temporarily Disable Rate Limiting

**⚠️ EMERGENCY ONLY - Creates Abuse Risk**

```typescript
// In lib/rate-limit.ts (requires code change + redeploy)
// Comment out rate limit checks temporarily

export async function checkUserRateLimit(userId: string, logger?: Logger): Promise<void> {
  // EMERGENCY: Rate limiting disabled
  return;
}
```

**Better Alternative:** Increase rate limits for specific user

```sql
-- Upgrade user to higher plan temporarily
UPDATE "Subscription" 
SET plan = 'enterprise' 
WHERE "userId" = 'user_id_here';
```

---

## 6. Monitoring & Alerts

### 6.1 Check Platform Health

```sql
-- Recent errors
SELECT 
  route,
  method,
  "statusCode",
  "errorMessage",
  "createdAt"
FROM "ApiRequestLog"
WHERE "statusCode" >= 500
  AND "createdAt" > NOW() - INTERVAL '1 hour'
ORDER BY "createdAt" DESC
LIMIT 50;
```

---

### 6.2 Check AI Execution Health

```sql
-- Recent AI failures
SELECT 
  "taskType",
  "modelId",
  status,
  "errorCode",
  "errorMessage",
  "createdAt"
FROM "AiExecution"
WHERE status = 'failed'
  AND "createdAt" > NOW() - INTERVAL '1 hour'
ORDER BY "createdAt" DESC
LIMIT 50;
```

---

### 6.3 Check Cost Overruns

```sql
-- Provider spending today
SELECT 
  slug,
  name,
  "currentSpendCents" / 100.0 AS current_spend_dollars,
  "monthlyBudgetCents" / 100.0 AS budget_dollars,
  ROUND(("currentSpendCents"::float / NULLIF("monthlyBudgetCents", 0)) * 100, 2) AS percent_used
FROM "ApiProvider"
WHERE "monthlyBudgetCents" IS NOT NULL
ORDER BY percent_used DESC;
```

---

## 7. User Management

### 7.1 Disable User Account

```sql
UPDATE "User" 
SET status = 'suspended' 
WHERE email = 'user@example.com';
```

**Effect:** User cannot login (check auth logic)  
**TODO:** Verify status check in auth flow

---

### 7.2 Force Logout User

**⚠️ JWT sessions are stateless - cannot force logout without:**
1. Token blacklist (not implemented)
2. Rotating NEXTAUTH_SECRET (logs out everyone)
3. Short JWT expiry + refresh tokens (not implemented)

**Current Limitation:** User stays logged in until JWT expires

---

### 7.3 Delete User Account (GDPR)

```sql
-- Trigger GDPR deletion
INSERT INTO "DeletionRequest" (id, "userId", status, "requestedAt")
VALUES (gen_random_uuid(), 'user_id_here', 'pending', NOW());

-- Process deletion (runs async)
-- See lib/gdpr/data-deletion.ts for implementation
```

---

## 8. Incident Response Checklist

### When Something Goes Wrong

1. **Assess Severity**
   - [ ] Is user data at risk? → Freeze platform
   - [ ] Is billing out of control? → Disable AI execution
   - [ ] Is one provider failing? → Disable that provider
   - [ ] Is it a bug? → Roll back deployment

2. **Take Action**
   - [ ] Execute appropriate kill switch (see above)
   - [ ] Notify users (if public-facing)
   - [ ] Start incident log

3. **Investigate**
   - [ ] Check error logs (ApiRequestLog)
   - [ ] Check AI execution logs (AiExecution)
   - [ ] Check circuit breakers
   - [ ] Check provider status pages

4. **Communicate**
   - [ ] Update status page (if exists)
   - [ ] Email affected users (if needed)
   - [ ] Post in community (if exists)

5. **Resolve**
   - [ ] Fix root cause
   - [ ] Test in staging
   - [ ] Deploy fix
   - [ ] Re-enable services

6. **Post-Mortem**
   - [ ] Document what happened
   - [ ] Document what was done
   - [ ] Document how to prevent recurrence
   - [ ] Update this document

---

## 9. Common Scenarios

### Scenario 1: OpenAI API Down

```sql
-- Disable OpenAI
UPDATE "ApiProvider" SET "isEnabled" = false WHERE slug = 'openai';

-- System automatically falls back to OpenRouter
-- Monitor fallback performance
```

---

### Scenario 2: Cost Overrun

```sql
-- Check current spend
SELECT slug, "currentSpendCents" / 100.0 AS spend_dollars 
FROM "ApiProvider" 
ORDER BY "currentSpendCents" DESC;

-- Disable expensive provider
UPDATE "ApiProvider" SET "isEnabled" = false WHERE slug = 'openai';

-- Or disable all AI
UPDATE "FeatureFlag" SET enabled = false 
WHERE key = 'ai_execution_enabled';
```

---

### Scenario 3: Abuse Attack

```sql
-- Find abusive user
SELECT "userId", COUNT(*) as request_count
FROM "ApiRequestLog"
WHERE "createdAt" > NOW() - INTERVAL '1 hour'
GROUP BY "userId"
ORDER BY request_count DESC
LIMIT 10;

-- Suspend user
UPDATE "User" SET status = 'suspended' WHERE id = 'user_id_here';

-- Or enable read-only mode globally
UPDATE "FeatureFlag" SET enabled = true 
WHERE key = 'read_only_mode';
```

---

### Scenario 4: Database Performance Issue

```sql
-- Check slow queries (if pg_stat_statements enabled)
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 20;

-- Enable read-only mode to reduce load
UPDATE "FeatureFlag" SET enabled = true 
WHERE key = 'read_only_mode';

-- Investigate and optimize queries
-- Re-enable writes when resolved
```

---

## 10. Testing Emergency Procedures

### Staging Environment Testing

```bash
# Test platform freeze
psql $STAGING_DATABASE_URL -c "UPDATE \"FeatureFlag\" SET enabled = false WHERE key = 'platform_enabled';"

# Verify users see maintenance message
curl https://staging.studentlyai.com/api/chat

# Restore
psql $STAGING_DATABASE_URL -c "UPDATE \"FeatureFlag\" SET enabled = true WHERE key = 'platform_enabled';"
```

**Recommendation:** Test all kill switches in staging monthly

---

## 11. Automation Opportunities

### Future Improvements

1. **Auto-disable on budget threshold**
   ```sql
   -- Trigger when provider hits 90% of budget
   CREATE OR REPLACE FUNCTION check_provider_budget()
   RETURNS TRIGGER AS $$
   BEGIN
     IF NEW."currentSpendCents" >= NEW."monthlyBudgetCents" * 0.9 THEN
       NEW."isEnabled" := false;
     END IF;
     RETURN NEW;
   END;
   $$ LANGUAGE plpgsql;
   ```

2. **Auto-circuit breaker reset**
   - Cron job to reset circuit breakers after cooldown period

3. **Alerting integration**
   - PagerDuty / Slack alerts on kill switch activation
   - Email notifications to admins

4. **Status page integration**
   - Auto-update status page when kill switches activated

---

## 12. Contact Information

### Service Providers

- **Database (Neon):** [Support URL]
- **Hosting (Vercel):** [Support URL]
- **OpenAI:** https://platform.openai.com/support
- **OpenRouter:** https://openrouter.ai/support
- **Stripe:** https://support.stripe.com

### Internal

- **Admin Panel:** https://studentlyai.com/admin
- **Database Console:** [Neon Dashboard URL]
- **Vercel Dashboard:** [Vercel Project URL]

---

## 📝 Maintenance Log

| Date | Action | Reason | Performed By |
|------|--------|--------|--------------|
| 2026-01-07 | Document created | Phase 5 audit | Launch Team |
| | | | |

---

**Remember:** Test all procedures in staging before using in production.
