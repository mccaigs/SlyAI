# Plan Capabilities & Model Allocation System

## Overview

This system provides a comprehensive plan configuration interface for admins to design subscription plans like a product manager. It covers:

- **Feature Selection**: Which dashboard tools are available
- **Model Access Control**: Which AI models users can access
- **Token Allocation**: How many tokens are allocated (total pool or per-model)
- **Cost & Margin Analysis**: Live-calculated profit margins

## Architecture

### Database Schema

#### `PlanFeature`
Maps features to plans:
```prisma
{
  planId: String
  featureSlug: String  // e.g., "chat", "deep_search", "agents"
  enabled: Boolean
}
```

#### `PlanModel`
Maps AI models to plans with limits:
```prisma
{
  planId: String
  aiModelId: String
  priority: Int
  maxTokens: Int?              // Max tokens per request
  monthlyTokenLimit: Int?      // Monthly token cap (per-model mode)
  dailyTokenLimit: Int?        // Daily token cap (per-model mode)
  monthlyCapUsd: Decimal?      // Legacy USD spend cap
}
```

#### `PlanLimits`
Token allocation configuration:
```prisma
{
  planId: String
  tokenAllocationMode: String  // "total_pool" | "per_model"
  totalMonthlyTokens: Int?     // Total pool mode
  totalDailyTokens: Int?       // Total pool mode (optional)
  tokenRefillDay: Int          // 1-28, day of month for reset
}
```

## Using the Admin UI

### 1. Basic Plan Info & Pricing
Standard plan metadata:
- Name, slug, description
- Display order, visibility flags
- Multi-currency pricing (GBP/USD/EUR)

### 2. Included Features & Tools
Visual toggle interface for dashboard features:
- Grouped by category (AI Tools, Productivity, Academic, etc.)
- Click to enable/disable
- Changes take effect immediately

**Feature Slugs:**
- `chat`, `deep_search`, `think`, `study_mode`
- `research`, `brainstorm`, `analyse_data`
- `code`, `create_images`, `agents`
- `notes`, `files`, `study_groups`, `workspaces`
- `academic_tools`, `plagiarism_check`
- `agent_store`, `indexing`

### 3. Token Allocation

#### Mode A: Total Monthly Token Pool
- All models share one monthly budget
- Simple to understand
- Configure: total monthly tokens, daily cap, refill day
- Use case: Most plans (Basic, Pro, etc.)

#### Mode B: Per-Model Token Caps
- Each model has individual limits
- Granular control
- Configure limits in "AI Models Available" section
- Use case: Complex plans with different model tiers

### 4. AI Models Available on This Plan
Table showing:
- **Model**: Name and provider
- **Capabilities**: Tools, reasoning, JSON, vision
- **Pricing**: Input/output per 1M tokens
- **Limits**: Max tokens, monthly/daily caps
- **Usage**: Current month spend

**Actions:**
- Add/remove models
- Set priority (routing order)
- Configure per-model limits (if using per-model mode)

### 5. Cost & Margin Summary (Sticky)
Live-calculated card showing:
- **Estimated monthly infra cost** (per user)
- **Margins by currency** (GBP/USD/EUR)
- **Health indicators** (red if margin < 60%)
- **Cost breakdown** by model

Updates automatically every 5 seconds.

## Backend Enforcement

### Feature Access Control
```typescript
import { isFeatureEnabled } from "@/lib/feature-flags";

const hasDeepSearch = await isFeatureEnabled("deep_search", {
  planId: user.subscription.plan,
});

if (!hasDeepSearch) {
  return { error: "Upgrade required" };
}
```

### Model Access Check
```typescript
const planModel = await prisma.planModel.findUnique({
  where: {
    planId_aiModelId: {
      planId: user.planId,
      aiModelId: requestedModelId,
    },
  },
});

if (!planModel || !planModel.enabled) {
  return { error: "Model not available on your plan" };
}
```

### Token Limit Enforcement
```typescript
const planLimits = await prisma.planLimits.findUnique({
  where: { planId: user.planId },
});

if (planLimits.tokenAllocationMode === "total_pool") {
  // Check total monthly usage against totalMonthlyTokens
  const usage = await getTotalTokensThisMonth(user.id);
  if (usage >= planLimits.totalMonthlyTokens) {
    return { error: "Monthly token limit reached" };
  }
} else {
  // Check per-model usage
  const modelUsage = await getModelTokensThisMonth(user.id, modelId);
  if (modelUsage >= planModel.monthlyTokenLimit) {
    return { error: "Model token limit reached" };
  }
}
```

## API Endpoints

### `/api/admin/plans/[id]/features`
- **GET**: Fetch all plan features
- **POST**: Toggle feature on/off

### `/api/admin/plans/[id]/token-allocation`
- **GET**: Fetch token allocation config
- **POST**: Update allocation mode and limits

### `/api/admin/plans/[id]/models`
- **GET**: List all models for plan
- **POST**: Add model to plan (with limits)
- **PATCH**: Update model settings
- **DELETE**: Remove model from plan

### `/api/admin/plans/[id]/cost-summary`
- **GET**: Calculate estimated costs and margins

## Best Practices

### 1. Start with Total Pool Mode
For most plans, total pool is simpler and more user-friendly.

### 2. Set Healthy Margins
Aim for >60% margin to account for:
- Usage spikes
- Infrastructure overhead
- Support costs

### 3. Use Priority Wisely
- Priority 1 = Primary model (cheapest or fastest)
- Priority 2+ = Fallbacks
- Models are tried in order until one succeeds

### 4. Monitor Cost Summary
The cost summary is based on estimates. Monitor actual usage and adjust limits accordingly.

### 5. Feature Flag Hygiene
- Disable expensive features on lower tiers
- Use feature flags for beta features
- Enforce server-side (client is just UX)

## Common Workflows

### Creating a New Plan
1. Create basic plan info
2. Enable core features (chat, notes, files)
3. Set token allocation mode
4. Add 2-3 AI models (e.g., GPT-4o-mini, Claude 3.5 Haiku)
5. Check cost summary and adjust token limits
6. Enable additional features based on tier

### Upgrading an Existing Plan
1. Navigate to plan edit page
2. Enable additional features (e.g., agents, deep_search)
3. Add more models or increase limits
4. Check cost summary (ensure margin stays healthy)
5. Save changes

### Fixing Low Margins
1. Reduce total monthly tokens
2. Remove expensive models
3. Increase plan price
4. Add per-model daily caps to prevent abuse

## Troubleshooting

### "Feature not appearing for users"
- Check plan is `isActive = true`
- Verify feature is enabled in PlanFeature table
- Ensure UI is checking `isFeatureEnabled()` server-side

### "User exceeding limits but not blocked"
- Ensure backend is checking token limits
- Verify token tracking is working
- Check refill logic is resetting correctly

### "Cost summary showing $0"
- Plan may have no token limits set
- Cost assumes average usage; if limits are null, defaults to baseline (100k tokens)
- Add models to plan or configure token allocation

### "Margins negative"
- Plan price is too low for configured models/limits
- Reduce limits or increase price
- Consider cheaper models

## Future Enhancements

- [ ] Usage-based pricing (pay-per-token)
- [ ] Dynamic model routing based on load
- [ ] A/B testing different token allocation strategies
- [ ] Real-time cost tracking dashboard
- [ ] Auto-adjust limits based on actual usage patterns
