# Admin Operations Guide

**Version:** 1.0  
**Status:** Production Ready  
**Last Updated:** 2026-01-06

This document describes how to operate StudentlyAI at scale, including emergency procedures and cost controls.

---

## 🎯 Overview

This guide is for platform administrators who need to:
- Monitor platform health
- Control costs
- Manage features
- Respond to incidents
- Adjust plan limits

**All admin operations are:**
- ✅ Logged in audit trail
- ✅ Require admin role
- ✅ Take effect immediately
- ✅ Reversible

---

## 🔐 Admin Access

### Required Role
Operations require `ADMIN` or `SUPERADMIN` role in database:

```sql
-- Check user role
SELECT id, email, role FROM "User" WHERE email = 'admin@example.com';

-- Grant admin role
UPDATE "User" SET role = 'ADMIN' WHERE email = 'admin@example.com';

-- Grant superadmin role (highest privilege)
UPDATE "User" SET role = 'SUPERADMIN' WHERE email = 'admin@example.com';
```

### Admin API Authentication
All admin endpoints require:
1. Valid session (authenticated user)
2. Admin or superadmin role
3. Actions logged with IP address

---

## 🚨 Emergency Procedures

### 1. Freeze Platform Immediately

**When to use:**
- Critical security breach
- Runaway costs
- Data integrity issue
- Major bug affecting all users

**How to freeze:**

```sql
-- Via database (fastest)
UPDATE "FeatureFlag" 
SET enabled = false 
WHERE slug = 'platform_enabled';
```

```typescript
// Via admin API
await emergencyFreezePlatform({
  adminId: 'admin-user-id',
  reason: 'Critical security issue detected',
  ipAddress: req.ip,
});
```

**What happens:**
- All users see: "We're performing essential maintenance. Back shortly."
- No data loss
- Existing sessions remain
- New requests blocked

**How to unfreeze:**

```sql
UPDATE "FeatureFlag" 
SET enabled = true 
WHERE slug = 'platform_enabled';
```

---

### 2. Disable AI Execution Only

**When to use:**
- AI provider outage
- Cost spike
- AI quality issues

**How to disable:**

```sql
UPDATE "FeatureFlag" 
SET enabled = false 
WHERE slug = 'ai_execution_enabled';
```

**What happens:**
- Users can still use documents, files, citations
- AI features show: "AI features temporarily unavailable"
- No AI costs incurred

---

### 3. Enable Read-Only Mode

**When to use:**
- Database maintenance
- Data migration
- Investigating data corruption

**How to enable:**

```sql
UPDATE "FeatureFlag" 
SET enabled = true 
WHERE slug = 'read_only_mode';
```

**What happens:**
- Users can view all content
- Write operations blocked
- Clear message: "Platform in read-only mode"

---

### 4. Disable Specific Provider

**When to use:**
- Provider outage
- Provider API issues
- Cost control

**How to disable:**

```sql
-- Disable OpenAI
UPDATE "FeatureFlag" 
SET enabled = false 
WHERE slug = 'provider_openai_enabled';

-- Disable Anthropic
UPDATE "FeatureFlag" 
SET enabled = false 
WHERE slug = 'provider_anthropic_enabled';
```

---

## 💰 Cost Management

### Monitor Global Spend

**Check current daily spend:**

```sql
SELECT SUM("costUsd") as daily_spend
FROM "UsageLog"
WHERE "createdAt" > CURRENT_DATE;
```

**Check if near ceiling:**

```typescript
const status = await getGlobalSpendStatus();
console.log(`Daily spend: $${status.dailySpent} / $${status.dailyCeiling}`);
console.log(`Percent used: ${status.percentUsed}%`);
console.log(`Near limit: ${status.isNearLimit}`);
```

**Alert thresholds:**
- 80% = Warning
- 90% = Critical
- 100% = Platform blocks AI requests

---

### Adjust Global Spend Ceiling

**Via environment variable:**

```bash
# .env
GLOBAL_DAILY_SPEND_CEILING="2000"  # $2000/day
```

**Requires restart to take effect.**

---

### Monitor Cost by Plan

```typescript
const costSummary = await getCostSummary(adminId);

console.log('Cost by plan:');
costSummary.byPlan.forEach(p => {
  console.log(`  ${p.planId}: $${p.costUsd} (${p.requests} requests)`);
});

console.log('Top spending users:');
costSummary.topUsers.forEach(u => {
  console.log(`  ${u.userId}: $${u.costUsd}`);
});
```

---

### Investigate Cost Anomalies

**Find high-cost requests:**

```sql
SELECT 
  "userId",
  "type",
  "modelId",
  "costUsd",
  "createdAt"
FROM "UsageLog"
WHERE "costUsd" > 1.00  -- Requests over $1
ORDER BY "costUsd" DESC
LIMIT 20;
```

**Check for cost anomaly incidents:**

```sql
SELECT * FROM "RequestLog"
WHERE method = 'INCIDENT'
AND endpoint = 'incident:cost_anomaly'
ORDER BY "createdAt" DESC
LIMIT 10;
```

---

## 🎛️ Feature Management

### Enable/Disable Features Globally

**Enable a feature:**

```typescript
await adminEnableFeature({
  adminId: 'admin-user-id',
  featureSlug: 'documents_enabled',
  environment: 'production',
  ipAddress: req.ip,
});
```

**Disable a feature:**

```typescript
await adminDisableFeature({
  adminId: 'admin-user-id',
  featureSlug: 'ai_transcription',
  ipAddress: req.ip,
});
```

**Common feature flags:**
- `platform_enabled` - Master switch
- `ai_execution_enabled` - All AI features
- `documents_enabled` - Document editor
- `file_upload_enabled` - File uploads
- `citations_enabled` - Citation management
- `audio_enabled` - Audio recording
- `groups_enabled` - Group collaboration
- `ai_document_editing` - AI document actions
- `ai_file_processing` - AI file analysis
- `ai_citations` - AI citation generation
- `ai_transcription` - Audio transcription
- `ai_file_chat` - Chat with files

---

### Enable/Disable Features Per Plan

**Enable for specific plan:**

```typescript
await adminEnablePlanFeature({
  adminId: 'admin-user-id',
  planId: 'premium-plan-id',
  featureSlug: 'ai_file_chat',
  ipAddress: req.ip,
});
```

**Disable for specific plan:**

```typescript
await adminDisablePlanFeature({
  adminId: 'admin-user-id',
  planId: 'free-plan-id',
  featureSlug: 'ai_transcription',
  ipAddress: req.ip,
});
```

---

## 📊 Plan Limit Management

### View Current Limits

```typescript
const plans = await listPlansWithLimits(adminId);

plans.forEach(plan => {
  console.log(`\n${plan.name}:`);
  console.log(`  Documents: ${plan.planLimits?.maxDocuments}`);
  console.log(`  Files: ${plan.planLimits?.maxFiles}`);
  console.log(`  Storage: ${plan.planLimits?.maxTotalStorage} bytes`);
  console.log(`  Citations: ${plan.planLimits?.maxCitations}`);
  console.log(`  Groups: ${plan.planLimits?.maxGroups}`);
});
```

---

### Update Plan Limits

```typescript
await adminUpdatePlanLimits({
  adminId: 'admin-user-id',
  planId: 'premium-plan-id',
  limits: {
    maxDocuments: 500,
    maxDocumentSize: 300000,
    maxFiles: 200,
    maxFileSize: 104857600, // 100MB
    maxTotalStorage: 5368709120, // 5GB
    maxCitations: 2000,
    maxGroups: 20,
    maxGroupMembers: 50,
    transcriptionEnabled: true,
  },
  ipAddress: req.ip,
});
```

**Changes take effect immediately for new operations.**

---

## 📈 Platform Monitoring

### Get Usage Summary

```typescript
const summary = await getUsageSummary(adminId);

console.log('Users:');
console.log(`  Total: ${summary.users.total}`);
console.log(`  Active this month: ${summary.users.activeThisMonth}`);

console.log('\nUsage Today:');
console.log(`  Requests: ${summary.usage.today.requests}`);
console.log(`  Tokens: ${summary.usage.today.inputTokens + summary.usage.today.outputTokens}`);
console.log(`  Cost: $${summary.usage.today.costUsd}`);

console.log('\nUsage This Month:');
console.log(`  Requests: ${summary.usage.month.requests}`);
console.log(`  Cost: $${summary.usage.month.costUsd}`);

console.log('\nContent:');
console.log(`  Documents: ${summary.documents.total}`);
console.log(`  Files: ${summary.files.total}`);
console.log(`  Citations: ${summary.citations.total}`);
console.log(`  Groups: ${summary.groups.total}`);
```

---

### Check Platform Health

```typescript
const health = await getPlatformHealth(adminId);

console.log('Emergency Status:');
console.log(`  Platform frozen: ${health.emergency.platformFrozen}`);
console.log(`  AI enabled: ${health.emergency.aiExecutionEnabled}`);
console.log(`  Read-only: ${health.emergency.readOnlyMode}`);

console.log('\nCircuit Breakers:');
health.circuitBreakers.forEach(cb => {
  console.log(`  ${cb.providerId}: ${cb.state}`);
  if (cb.state === 'open') {
    console.log(`    Failures: ${cb.failureCount}`);
    console.log(`    Next retry: ${cb.nextRetryAt}`);
  }
});

console.log('\nIncidents (24h):');
console.log(`  Total: ${health.incidents.total}`);
console.log(`  Critical: ${health.incidents.critical}`);
console.log(`  By category:`, health.incidents.byCategory);
```

---

### View Recent Incidents

```sql
-- Last 24 hours
SELECT 
  "errorMessage",
  "metadata"->>'category' as category,
  "metadata"->>'severity' as severity,
  "createdAt"
FROM "RequestLog"
WHERE method = 'INCIDENT'
AND "createdAt" > NOW() - INTERVAL '24 hours'
ORDER BY "createdAt" DESC;
```

```typescript
const incidents = await getRecentIncidents('provider_outage', 50);
incidents.forEach(i => {
  console.log(`[${i.severity}] ${i.category}: ${i.message}`);
});
```

---

### Check Circuit Breaker States

```sql
SELECT 
  "providerId",
  state,
  "failureCount",
  "lastFailureAt",
  "nextRetryAt"
FROM "CircuitBreakerState"
WHERE state != 'closed';
```

**Manual reset if needed:**

```sql
UPDATE "CircuitBreakerState"
SET 
  state = 'closed',
  "failureCount" = 0,
  "lastFailureAt" = NULL,
  "openedAt" = NULL,
  "nextRetryAt" = NULL
WHERE "providerId" = 'openai';
```

---

## 👤 User Management

### View User Details

```typescript
const userDetails = await getUserDetails(adminId, userId);

console.log('User:', userDetails.user);
console.log('Subscription:', userDetails.subscription);
console.log('Content counts:', userDetails.counts);
console.log('Usage:', userDetails.usage);
```

---

### Manually Adjust User Limits

**Grant temporary access:**

```sql
-- Temporarily upgrade user to premium
UPDATE "Subscription"
SET plan = 'premium'
WHERE "userId" = 'user-id';
```

**Reset user's daily spend:**

```sql
-- Delete today's usage logs (use with caution)
DELETE FROM "UsageLog"
WHERE "userId" = 'user-id'
AND "createdAt" > CURRENT_DATE;
```

---

## 📝 Audit Trail

### View Admin Actions

```typescript
const auditLog = await getAdminAuditLog(adminId, 100);

auditLog.forEach(entry => {
  console.log(`[${entry.createdAt}] ${entry.User.email}`);
  console.log(`  Action: ${entry.action}`);
  console.log(`  Summary: ${entry.summary}`);
  if (entry.metadata) {
    console.log(`  Details:`, entry.metadata);
  }
});
```

---

### Query Audit Log

```sql
-- All feature flag changes
SELECT * FROM "AdminAuditLog"
WHERE action IN ('enable_feature', 'disable_feature')
ORDER BY "createdAt" DESC;

-- All emergency actions
SELECT * FROM "AdminAuditLog"
WHERE action LIKE 'emergency_%'
ORDER BY "createdAt" DESC;

-- Actions by specific admin
SELECT * FROM "AdminAuditLog"
WHERE "adminId" = 'admin-user-id'
ORDER BY "createdAt" DESC
LIMIT 50;
```

---

## 🔍 Debugging

### Trace Request by Correlation ID

```sql
-- Find all logs for a request
SELECT * FROM "RequestLog"
WHERE "correlationId" = 'req_abc123'
ORDER BY "createdAt";

-- Find related usage
SELECT * FROM "UsageLog"
WHERE "sessionId" IN (
  SELECT "sessionId" FROM "RequestLog"
  WHERE "correlationId" = 'req_abc123'
);
```

---

### Find Slow Requests

```sql
SELECT 
  endpoint,
  method,
  "durationMs",
  "statusCode",
  "createdAt"
FROM "RequestLog"
WHERE "durationMs" > 5000  -- Over 5 seconds
ORDER BY "durationMs" DESC
LIMIT 20;
```

---

### Check Provider Performance

```sql
SELECT 
  "providerId",
  "requestCount",
  "successCount",
  "failureCount",
  "avgLatencyMs",
  "p95LatencyMs",
  "totalCostUsd",
  "windowStart",
  "windowEnd"
FROM "ProviderHealthLog"
WHERE "createdAt" > NOW() - INTERVAL '24 hours'
ORDER BY "createdAt" DESC;
```

---

## 🛠️ Maintenance Tasks

### Clean Up Old Logs

```sql
-- Delete request logs older than 30 days
DELETE FROM "RequestLog"
WHERE "createdAt" < NOW() - INTERVAL '30 days'
AND method != 'INCIDENT';  -- Keep incidents longer

-- Delete usage logs older than 90 days
DELETE FROM "UsageLog"
WHERE "createdAt" < NOW() - INTERVAL '90 days';

-- Delete provider health logs older than 7 days
DELETE FROM "ProviderHealthLog"
WHERE "createdAt" < NOW() - INTERVAL '7 days';
```

---

### Vacuum Database

```sql
-- Reclaim space after deletions
VACUUM ANALYZE "RequestLog";
VACUUM ANALYZE "UsageLog";
VACUUM ANALYZE "ProviderHealthLog";
```

---

### Rotate Encryption Keys

```typescript
// Rotate all encryption keys
// This re-encrypts all secrets with new key
await rotateAllEncryptionKeys();
```

**Note:** This is a long-running operation. Schedule during low-traffic periods.

---

## 📊 Reporting

### Monthly Cost Report

```sql
SELECT 
  DATE_TRUNC('day', "createdAt") as date,
  COUNT(*) as requests,
  SUM("inputTokens") as input_tokens,
  SUM("outputTokens") as output_tokens,
  SUM("costUsd") as cost_usd
FROM "UsageLog"
WHERE "createdAt" >= DATE_TRUNC('month', CURRENT_DATE)
GROUP BY DATE_TRUNC('day', "createdAt")
ORDER BY date;
```

---

### User Growth Report

```sql
SELECT 
  DATE_TRUNC('day', "createdAt") as date,
  COUNT(*) as new_users
FROM "User"
WHERE "createdAt" >= DATE_TRUNC('month', CURRENT_DATE)
GROUP BY DATE_TRUNC('day', "createdAt")
ORDER BY date;
```

---

### Feature Usage Report

```sql
-- Document creation by plan
SELECT 
  s.plan,
  COUNT(d.id) as documents_created
FROM "Document" d
JOIN "User" u ON d."userId" = u.id
JOIN "Subscription" s ON u.id = s."userId"
WHERE d."createdAt" >= DATE_TRUNC('month', CURRENT_DATE)
GROUP BY s.plan;

-- File uploads by plan
SELECT 
  s.plan,
  COUNT(f.id) as files_uploaded,
  SUM(f."fileSize") as total_bytes
FROM "UserFile" f
JOIN "User" u ON f."userId" = u.id
JOIN "Subscription" s ON u.id = s."userId"
WHERE f."uploadedAt" >= DATE_TRUNC('month', CURRENT_DATE)
GROUP BY s.plan;
```

---

## 🚨 Alerts & Monitoring

### Recommended Alerts

**Critical (PagerDuty):**
1. Platform frozen
2. Global spend > 90% of ceiling
3. Critical incidents
4. All circuit breakers open
5. Database connection failures

**High (Slack):**
1. Global spend > 80% of ceiling
2. Circuit breaker opens
3. High severity incidents
4. Slow request rate > 10%
5. Error rate > 5%

**Medium (Email):**
1. Daily cost report
2. Weekly usage summary
3. Feature flag changes
4. Plan limit updates

---

### Monitoring Queries

**Run every 5 minutes:**

```sql
-- Check global spend
SELECT SUM("costUsd") as daily_spend
FROM "UsageLog"
WHERE "createdAt" > CURRENT_DATE;

-- Check error rate
SELECT 
  COUNT(*) FILTER (WHERE "statusCode" >= 500) as errors,
  COUNT(*) as total,
  (COUNT(*) FILTER (WHERE "statusCode" >= 500)::float / COUNT(*)) * 100 as error_rate
FROM "RequestLog"
WHERE "createdAt" > NOW() - INTERVAL '5 minutes';

-- Check circuit breakers
SELECT COUNT(*) as open_circuits
FROM "CircuitBreakerState"
WHERE state = 'open';
```

---

## 📞 Escalation

### When to Escalate

**Immediate escalation:**
- Platform frozen unexpectedly
- Data loss detected
- Security breach suspected
- Costs exceeding budget by 200%

**Next business day:**
- Feature requests
- Plan limit adjustments
- Performance optimization
- Non-critical bugs

---

### Escalation Contacts

- **On-Call Engineer:** [Contact info]
- **Database Admin:** [Contact info]
- **Security Team:** [Contact info]
- **Finance:** [Contact info]

---

## 📚 Additional Resources

- **Production Lockdown:** `docs/PRODUCTION_LOCKDOWN.md`
- **V1 Features:** `docs/V1_FEATURES.md`
- **Production Readiness:** `docs/PRODUCTION_READINESS.md`
- **Deployment Summary:** `DEPLOYMENT_SUMMARY.md`

---

**Document Version:** 1.0  
**Last Updated:** 2026-01-06  
**Maintained By:** Engineering Team  
**Review Frequency:** Monthly
