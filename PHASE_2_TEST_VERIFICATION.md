# Phase 2: Test Verification Guide

## Overview
This document provides instructions for verifying all Phase 2 requirements have been successfully implemented.

## Test Scenarios

### 1. Observability & Request Tracking

#### Test: Verify requestId is logged throughout execution
**Steps:**
1. Make a chat request via `/api/chat`
2. Check console logs for structured JSON output
3. Verify the following fields are present:
   - `requestId` (consistent across all logs for the request)
   - `userId`
   - `planId`
   - `taskType`
   - `modelId`
   - `provider`
   - `inputTokens`
   - `outputTokens`
   - `costUsd`
   - `durationMs`

**Expected Result:**
- All logs for a single request share the same `requestId`
- Logs are structured JSON with all required fields
- Latency metrics are recorded

**Verification Command:**
```bash
# Check logs for a specific requestId
grep "req_" logs/app.log | jq .
```

---

### 2. Chat API Uses Executor Exclusively

#### Test: Verify no direct streamText calls
**Steps:**
1. Search codebase for direct `streamText` usage in chat API
2. Verify chat API calls `executeAiTaskStream()`
3. Make a chat request and verify it goes through executor

**Expected Result:**
- Chat API does NOT import or call `streamText` directly
- All AI execution flows through `executeAiTaskStream()`
- Usage is finalized after stream completes

**Verification Command:**
```bash
# Should return no results
grep -n "streamText" app/api/chat/route.ts
```

---

### 3. Usage & Cost Logging

#### Test: Verify usage is recorded in database
**Steps:**
1. Make a chat request
2. Query the `UsageLog` table
3. Verify the following are recorded:
   - `userId`
   - `planId`
   - `aiModelId`
   - `inputTokens`
   - `outputTokens`
   - `costUsd`
   - `type` (e.g., "chat")

**Expected Result:**
- Usage log entry created with accurate token counts
- Cost calculated correctly based on model pricing
- Plan limits are enforced (request fails if limit exceeded)

**Verification Query:**
```sql
SELECT * FROM "UsageLog" 
WHERE "userId" = 'test_user_id' 
ORDER BY "createdAt" DESC 
LIMIT 10;
```

---

### 4. Plan Limits Enforcement

#### Test: Verify plan limits block requests
**Steps:**
1. Create a test plan with very low token limits (e.g., 100 tokens)
2. Assign user to this plan
3. Make a chat request that exceeds the limit
4. Verify request is rejected with appropriate error

**Expected Result:**
- Request fails with `PLAN_LIMIT_REACHED` error code
- User-friendly error message returned
- No AI execution occurs
- No usage is logged

**Expected Error:**
```json
{
  "code": "PLAN_LIMIT_REACHED",
  "message": "You've reached your plan's AI usage limit. Please try again later or upgrade your plan."
}
```

---

### 5. Circuit Breaker: Provider Failure Detection

#### Test: Simulate provider failures
**Steps:**
1. Manually set a provider's circuit breaker to "open" state:
   ```sql
   INSERT INTO "CircuitBreakerState" ("id", "providerId", "state", "failureCount", "lastFailureAt", "openedAt", "nextRetryAt")
   VALUES ('test_cb_1', 'provider_id_here', 'open', 5, NOW(), NOW(), NOW() + INTERVAL '1 minute');
   ```
2. Make a chat request that would use this provider
3. Verify fallback to alternative provider

**Expected Result:**
- Request does NOT fail
- Logs show "Circuit breaker open, attempting fallback"
- Alternative provider is used
- Usage is logged against fallback provider

**Verification in Logs:**
```json
{
  "level": "warn",
  "message": "Circuit breaker open, attempting fallback",
  "providerId": "failed_provider_id"
}
{
  "level": "info",
  "message": "Fallback execution succeeded",
  "providerId": "fallback_provider_id"
}
```

---

### 6. Circuit Breaker: State Transitions

#### Test: Verify circuit breaker opens after failures
**Steps:**
1. Configure circuit breaker threshold (default: 5 failures)
2. Simulate 5 consecutive provider failures
3. Check circuit breaker state in database
4. Verify state is "open"
5. Wait for reset timeout
6. Verify state transitions to "half_open"

**Expected Result:**
- After 5 failures: state = "open"
- After reset timeout: state = "half_open"
- After successful request in half_open: state = "closed"

**Verification Query:**
```sql
SELECT "providerId", "state", "failureCount", "lastFailureAt", "nextRetryAt"
FROM "CircuitBreakerState"
WHERE "providerId" = 'test_provider_id';
```

---

### 7. Circuit Breaker: All Providers Down

#### Test: Verify graceful degradation when all providers fail
**Steps:**
1. Set all providers' circuit breakers to "open"
2. Make a chat request
3. Verify graceful error response

**Expected Result:**
- Request fails with user-friendly error
- Error message: "The AI service is temporarily unavailable. Please try again in a few moments."
- No crash or unhandled exception
- Error is logged with full context

---

### 8. Latency Metrics Recording

#### Test: Verify P50/P95/P99 metrics are tracked
**Steps:**
1. Make 100 chat requests
2. Query latency metrics
3. Verify P50, P95, P99 are calculated

**Expected Result:**
- Metrics stored in memory
- Accessible via admin API
- Percentiles calculated correctly

**Verification (via admin API):**
```bash
curl http://localhost:3000/api/admin/metrics/latency
```

---

### 9. Streaming with Usage Finalization

#### Test: Verify streaming finalizes usage correctly
**Steps:**
1. Make a streaming chat request
2. Consume entire stream
3. Verify `finalizeUsage()` is called
4. Check usage log for accurate token counts

**Expected Result:**
- Usage log created AFTER stream completes
- Token counts reflect actual usage (not estimates)
- Cost calculated from actual tokens

---

### 10. Provider Timeout Handling

#### Test: Verify timeouts are handled gracefully
**Steps:**
1. Configure circuit breaker timeout (default: 30s)
2. Simulate a slow provider (>30s response)
3. Verify request times out
4. Verify circuit breaker records failure

**Expected Result:**
- Request times out after 30 seconds
- Error message: "Provider request timeout"
- Circuit breaker failure count increments
- Fallback provider is attempted

---

## Manual Testing Checklist

- [ ] Chat API returns streaming responses
- [ ] RequestId appears in response headers (`X-Request-ID`)
- [ ] Model ID appears in response headers (`X-Model-ID`)
- [ ] Logs are structured JSON
- [ ] Usage is recorded in database
- [ ] Plan limits are enforced
- [ ] Circuit breaker opens after failures
- [ ] Fallback providers are used when primary fails
- [ ] Graceful error when all providers down
- [ ] Latency metrics are tracked
- [ ] No direct `streamText` calls in chat API
- [ ] Phase 1 observability code is untouched

---

## Integration Test Script

```typescript
// test/integration/phase2-executor.test.ts
import { executeAiTaskStream } from '@/lib/ai/executor';
import { prisma } from '@/lib/prisma';

describe('Phase 2: AI Execution Hardening', () => {
  it('should execute through executor with requestId', async () => {
    const result = await executeAiTaskStream({
      requestId: 'test_req_123',
      userId: 'test_user',
      planId: 'test_plan',
      taskType: 'chat',
      messages: [{ role: 'user', content: 'Hello' }],
    });

    expect(result.metadata.modelId).toBeDefined();
    expect(result.stream).toBeDefined();
    expect(result.finalizeUsage).toBeDefined();
  });

  it('should record usage after stream completes', async () => {
    const result = await executeAiTaskStream({
      requestId: 'test_req_124',
      userId: 'test_user',
      planId: 'test_plan',
      taskType: 'chat',
      messages: [{ role: 'user', content: 'Test' }],
    });

    // Consume stream
    const reader = result.stream.getReader();
    while (true) {
      const { done } = await reader.read();
      if (done) break;
    }

    // Finalize usage
    const usage = await result.finalizeUsage();

    // Verify usage logged
    const usageLog = await prisma.usageLog.findFirst({
      where: { userId: 'test_user' },
      orderBy: { createdAt: 'desc' },
    });

    expect(usageLog).toBeDefined();
    expect(usageLog!.inputTokens).toBe(usage.inputTokens);
    expect(usageLog!.outputTokens).toBe(usage.outputTokens);
  });

  it('should enforce plan limits', async () => {
    // Create plan with 0 token limit
    const plan = await prisma.plan.create({
      data: {
        slug: 'zero-limit-plan',
        name: 'Zero Limit Plan',
        // ... other fields
      },
    });

    await expect(
      executeAiTaskStream({
        requestId: 'test_req_125',
        userId: 'test_user',
        planId: plan.id,
        taskType: 'chat',
        messages: [{ role: 'user', content: 'Test' }],
      })
    ).rejects.toThrow('PLAN_LIMIT_REACHED');
  });

  it('should use fallback when circuit breaker is open', async () => {
    // Set primary provider circuit to open
    await prisma.circuitBreakerState.create({
      data: {
        providerId: 'primary_provider',
        state: 'open',
        failureCount: 5,
        lastFailureAt: new Date(),
        openedAt: new Date(),
        nextRetryAt: new Date(Date.now() + 60000),
      },
    });

    const result = await executeAiTaskStream({
      requestId: 'test_req_126',
      userId: 'test_user',
      planId: 'test_plan',
      taskType: 'chat',
      messages: [{ role: 'user', content: 'Test' }],
    });

    // Should succeed with fallback provider
    expect(result.metadata.modelId).toBeDefined();
    expect(result.metadata.modelId).not.toContain('primary_provider');
  });
});
```

---

## Performance Benchmarks

### Expected Latency Targets
- **P50**: < 2000ms
- **P95**: < 5000ms
- **P99**: < 10000ms

### Expected Overhead
- Observability overhead: < 5ms per request
- Circuit breaker check: < 1ms per request
- Usage logging: < 10ms per request (async)

---

## Rollback Plan

If Phase 2 causes issues in production:

1. **Immediate**: Revert chat API to use `streamText` directly
2. **Monitor**: Check circuit breaker states
3. **Reset**: Clear circuit breaker states if needed:
   ```sql
   UPDATE "CircuitBreakerState" SET "state" = 'closed', "failureCount" = 0;
   ```
4. **Investigate**: Review logs for root cause
5. **Fix**: Address issues and redeploy

---

## Success Criteria Summary

✅ All AI requests go through executor
✅ RequestId tracked throughout execution
✅ Structured logging with all required fields
✅ Usage and cost logged to database
✅ Plan limits enforced
✅ Circuit breaker opens after failures
✅ Fallback providers used when primary fails
✅ Graceful error when all providers down
✅ Latency metrics tracked
✅ Phase 1 code untouched
✅ No crashes or unhandled exceptions
