# Launch Quick Reference Guide

**For:** Platform Operators & Launch Team  
**Status:** Phase 5 Complete - Awaiting Legal Pages

---

## 🚦 Current Launch Status

### ✅ READY
- Production configuration validated
- Rate limiting active
- Security hardened
- Admin protection enforced
- GDPR endpoints functional
- Kill switches operational
- Error boundaries created
- Emergency procedures documented

### ❌ BLOCKERS
- No Privacy Policy
- No Terms of Service
- No Cookie Notice
- No company identity/contact info

### ⏱️ ESTIMATED TIME TO LAUNCH
- **Private Beta:** Can launch today (invite-only, simplified terms)
- **Soft Launch:** 1-2 weeks (after legal pages created)
- **Public Launch:** 3-4 weeks (after legal review + load testing)

---

## 🔥 Emergency Quick Actions

### Platform Frozen? Users Can't Access?
```sql
-- Check if platform is frozen
SELECT * FROM "FeatureFlag" WHERE key = 'platform_enabled';

-- Unfreeze
UPDATE "FeatureFlag" SET enabled = true WHERE key = 'platform_enabled';
```

### AI Not Working?
```sql
-- Check AI execution status
SELECT * FROM "FeatureFlag" WHERE key = 'ai_execution_enabled';

-- Enable AI
UPDATE "FeatureFlag" SET enabled = true WHERE key = 'ai_execution_enabled';
```

### Specific Provider Down?
```sql
-- Check provider status
SELECT slug, "isEnabled", "isKilled" FROM "ApiProvider";

-- Enable provider
UPDATE "ApiProvider" SET "isEnabled" = true WHERE slug = 'openai';
```

### Cost Overrun?
```sql
-- Check spending
SELECT slug, "currentSpendCents" / 100.0 AS spend_dollars, 
       "monthlyBudgetCents" / 100.0 AS budget_dollars
FROM "ApiProvider" ORDER BY "currentSpendCents" DESC;

-- Disable expensive provider
UPDATE "ApiProvider" SET "isEnabled" = false WHERE slug = 'openai';
```

---

## 📋 Pre-Launch Checklist (Critical Path)

### Must Complete Before Any Launch
- [ ] Set `NEXTAUTH_URL` to production domain
- [ ] Set `NEXTAUTH_SECRET` (generate: `openssl rand -base64 32`)
- [ ] Set `ENCRYPTION_KEY` (generate: `node -e "console.log(crypto.randomBytes(32).toString('base64'))"`)
- [ ] Set `DATABASE_URL` to production database
- [ ] Configure Stripe keys (production mode)
- [ ] Test error boundaries (trigger error, verify styled page)
- [ ] Test 404 page (visit non-existent route)
- [ ] Verify admin routes protected (try accessing without admin role)

### For Private Beta (Invite-Only)
- [ ] Create simplified terms via email agreement
- [ ] Invite 10-50 beta users
- [ ] Set up monitoring dashboard
- [ ] Create feedback collection mechanism
- [ ] Document known issues

### For Soft/Public Launch
- [ ] Create Privacy Policy (use template in `docs/LEGAL_PAGES_TEMPLATES.md`)
- [ ] Create Terms of Service (use template)
- [ ] Create Cookie Policy (use template)
- [ ] Create Contact page (use template)
- [ ] Add footer links to legal pages
- [ ] Get legal review from UK/EU lawyer
- [ ] Test GDPR export endpoint
- [ ] Test GDPR delete endpoint
- [ ] Perform load testing (10-50 concurrent users)
- [ ] Set up error monitoring (Sentry/similar)

---

## 🎯 Key Metrics to Monitor

### Day 1-7
- [ ] Error rate (should be <1%)
- [ ] AI execution success rate (should be >95%)
- [ ] Average response time (should be <3s)
- [ ] User signups per day
- [ ] Active users per day
- [ ] Rate limit hits (should be minimal)

### Week 1-4
- [ ] User retention (day 7, day 30)
- [ ] AI cost per user
- [ ] Provider distribution (which models used most)
- [ ] Feature adoption rates
- [ ] Support ticket volume
- [ ] Circuit breaker activations

### SQL Queries for Monitoring

```sql
-- Error rate (last 24h)
SELECT 
  COUNT(*) FILTER (WHERE "statusCode" >= 500) * 100.0 / COUNT(*) AS error_rate_percent
FROM "ApiRequestLog"
WHERE "createdAt" > NOW() - INTERVAL '24 hours';

-- AI success rate (last 24h)
SELECT 
  COUNT(*) FILTER (WHERE status = 'completed') * 100.0 / COUNT(*) AS success_rate_percent
FROM "AiExecution"
WHERE "createdAt" > NOW() - INTERVAL '24 hours';

-- Daily active users
SELECT DATE("createdAt") AS date, COUNT(DISTINCT "userId") AS active_users
FROM "ApiRequestLog"
WHERE "createdAt" > NOW() - INTERVAL '7 days'
GROUP BY DATE("createdAt")
ORDER BY date DESC;

-- Cost per user (last 30 days)
SELECT 
  AVG("totalCostCents") / 100.0 AS avg_cost_per_execution_dollars
FROM "AiExecution"
WHERE "createdAt" > NOW() - INTERVAL '30 days'
  AND status = 'completed';
```

---

## 🔗 Important URLs

### Production (Update These)
- **App:** https://studentlyai.com
- **Admin:** https://studentlyai.com/admin
- **API:** https://studentlyai.com/api
- **GDPR Export:** https://studentlyai.com/api/gdpr/export
- **GDPR Delete:** https://studentlyai.com/api/gdpr/delete

### Admin Panel Sections
- `/admin` - Dashboard
- `/admin/users` - User management
- `/admin/providers` - AI provider management
- `/admin/plans` - Subscription plans
- `/admin/analytics` - Cost analytics
- `/admin/audit` - Audit logs

### Documentation
- `PHASE_5_PRODUCTION_READINESS_AUDIT.md` - Full audit report
- `docs/EMERGENCY_PROCEDURES.md` - Kill switches & rollback
- `docs/LEGAL_PAGES_TEMPLATES.md` - Privacy/Terms templates
- `docs/AI_EXECUTION_LAYER.md` - AI architecture
- `docs/COST_ANALYTICS.md` - Cost tracking

---

## 🛠️ Common Operations

### Deploy New Version
1. Push to main branch (triggers Vercel deploy)
2. Monitor deployment in Vercel dashboard
3. Check error logs after deploy
4. Verify key features working
5. If issues: Roll back in Vercel dashboard

### Add New AI Provider
1. Go to `/admin/providers`
2. Click "Add Provider"
3. Enter: slug, name, base URL, API key
4. Set monthly budget
5. Enable provider
6. Test with chat interface

### Upgrade User Plan
```sql
UPDATE "Subscription" 
SET plan = 'premium', "updatedAt" = NOW()
WHERE "userId" = 'user_id_here';
```

### Check User's Usage
```sql
SELECT 
  COUNT(*) AS total_executions,
  SUM("totalCostCents") / 100.0 AS total_cost_dollars,
  AVG("durationMs") AS avg_duration_ms
FROM "AiExecution"
WHERE "userId" = 'user_id_here'
  AND "createdAt" > NOW() - INTERVAL '30 days';
```

### Reset User's Rate Limit
Rate limits are in-memory - wait 1 minute or restart server (not recommended in production).

**Better:** Upgrade user's plan temporarily.

---

## 🚨 When Things Go Wrong

### Scenario: High Error Rate
1. Check `ApiRequestLog` for error patterns
2. Check `AiExecution` for AI failures
3. Check provider status pages (OpenAI, OpenRouter)
4. If provider issue: Disable provider, system falls back
5. If platform issue: Check logs, consider rollback

### Scenario: Cost Spike
1. Check provider spending: `SELECT * FROM "ApiProvider"`
2. Identify expensive users: Check `AiExecution` grouped by `userId`
3. Disable expensive provider or AI execution entirely
4. Investigate root cause (abuse? bug? legitimate usage?)

### Scenario: Database Slow
1. Enable read-only mode: `UPDATE "FeatureFlag" SET enabled = true WHERE key = 'read_only_mode'`
2. Check slow queries in database dashboard
3. Add indexes if needed
4. Scale database if needed
5. Re-enable writes when resolved

### Scenario: Security Breach
1. **IMMEDIATELY:** Freeze platform (`platform_enabled = false`)
2. Rotate all secrets (API keys, NEXTAUTH_SECRET, ENCRYPTION_KEY)
3. Investigate breach scope
4. Notify affected users (GDPR requirement)
5. Document incident
6. Report to ICO if required (within 72 hours)

---

## 📞 Emergency Contacts

- **Platform Owner:** david@mccaigs.ai
- **Database (Neon):** [Support URL]
- **Hosting (Vercel):** [Support URL]
- **OpenAI Support:** https://platform.openai.com/support
- **Stripe Support:** https://support.stripe.com

---

## 📚 Further Reading

- **Full Audit Report:** `PHASE_5_PRODUCTION_READINESS_AUDIT.md`
- **Emergency Procedures:** `docs/EMERGENCY_PROCEDURES.md`
- **Legal Templates:** `docs/LEGAL_PAGES_TEMPLATES.md`
- **AI Architecture:** `docs/AI_EXECUTION_LAYER.md`
- **Admin Operations:** `docs/ADMIN_OPERATIONS.md`

---

**Last Updated:** January 7, 2026  
**Next Review:** After first 100 users
