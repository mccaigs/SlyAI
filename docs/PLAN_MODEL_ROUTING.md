# Plan-Aware Model Routing System

This document describes the plan-aware AI model routing system implemented for StudentlyAI.

## Overview

The system provides:
- **Plan-based model access control**: Only allow models explicitly assigned to a user's plan
- **Priority-based routing**: Lower priority numbers are preferred
- **Cost enforcement**: Per-request token limits and monthly USD caps
- **Usage tracking**: Complete audit trail of all AI requests with costs

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Subscription  │────▶│     Plan        │────▶│   PlanModel     │
│   (User Plan)   │     │   (Tier)        │     │  (Mapping)      │
└─────────────────┘     └─────────────────┘     └────────┬────────┘
                                                         │
                                                         ▼
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   ApiProvider   │────▶│    AiModel      │◀────│   (enabled,     │
│   (OpenRouter)  │     │  (GPT-4, etc)   │     │   priority)     │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

## Database Schema

### PlanModel (Join Table)
Links plans to AI models with routing and cost configuration:

| Field           | Type     | Description                              |
|-----------------|----------|------------------------------------------|
| `planId`        | String   | FK to Plan                               |
| `aiModelId`     | String   | FK to AiModel                            |
| `priority`      | Int      | Routing order (1 = primary)              |
| `maxTokens`     | Int?     | Optional per-request token limit         |
| `monthlyCapUsd` | Decimal? | Optional monthly USD spending cap        |
| `currentMonthUsd` | Decimal | Current month's accumulated spend      |

### UsageLog (Extended)
Extended to track plan-aware usage:

| Field        | Type     | Description                              |
|--------------|----------|------------------------------------------|
| `planId`     | String?  | User's plan at time of request           |
| `aiModelId`  | String?  | Resolved AI model used                   |
| `costUsd`    | Decimal  | Precise USD cost                         |

## Usage

### 1. Route a Model Request

```typescript
import { routeModelByPlan } from "@/lib/ai";

const result = await routeModelByPlan({
  planId: subscription.planId,
  requirements: {
    requiresTools: true,
    requiresVision: false,
  },
  estimatedInputTokens: 1000,
  estimatedOutputTokens: 500,
});

if (!result.success) {
  // Show user-safe error message
  return { error: result.error.userMessage };
}

// Use result.model to make the AI call
console.log(`Using model: ${result.model.name}`);
```

### 2. Record Usage After Completion

```typescript
import { recordModelUsage } from "@/lib/ai";

await recordModelUsage({
  userId,
  planId,
  planModelId: result.planModelId!,
  aiModelId: result.model!.id,
  modelId: result.model!.modelId,
  type: "chat",
  inputTokens: actualInputTokens,
  outputTokens: actualOutputTokens,
  costUsd: result.estimatedCost!.totalCostUsd,
});
```

### 3. Estimate Costs

```typescript
import { estimateCostUsd } from "@/lib/ai";

const cost = estimateCostUsd(
  { inputPricePerM: 3, outputPricePerM: 15 },
  1000,
  500
);

console.log(`Estimated: $${cost.totalCostUsd}`);
```

## Routing Rules

The routing engine follows these strict rules in order:

1. **Enabled Models Only**: Only consider models with `enabled = true`
2. **Provider Status**: Only from providers with `isEnabled = true` and `isKilled = false`
3. **Plan Mapping**: Only models explicitly mapped to the user's plan
4. **Priority Order**: Sort by `priority` (ascending, 1 = highest)
5. **Capability Match**: Filter by task requirements (tools, vision, reasoning, JSON)
6. **Token Limits**: Reject if request would exceed `maxTokens`
7. **Cost Cap**: Reject if request would exceed `monthlyCapUsd`
8. **Selection**: Return first qualifying model

If no model qualifies, a user-safe error is returned.

## Admin UI

### Plan → Models Editor
Located at `/admin/plans/[id]`

Features:
- Add/remove models from plans
- Set routing priority (drag or dropdown)
- Configure token limits
- Set monthly USD caps
- View current month's spend

### AI Models Management
Located at `/admin/models`

Features:
- Search and filter models
- Enable/disable models globally
- View pricing and capabilities
- Filter by provider and status

### Provider Model Discovery
Located at `/admin/providers/[id]`

Features:
- Verify & Fetch Models button
- Automatic pricing normalization
- Last sync timestamp
- Model count display

## Security

- **API Keys**: Never exposed to clients
- **Pricing**: Not shown to regular users
- **Model Names**: Optional (can be hidden)
- **Error Messages**: User-safe (no internals)

## Error Messages (User-Facing)

| Code                  | Message                                              |
|-----------------------|------------------------------------------------------|
| `NO_MODELS_AVAILABLE` | "This feature requires a higher-tier plan."          |
| `NO_QUALIFYING_MODEL` | "You've reached your plan's AI usage limit."         |
| `ROUTING_ERROR`       | "An error occurred. Please try again."               |

## Files

| Path                                          | Description                    |
|-----------------------------------------------|--------------------------------|
| `lib/ai/cost.ts`                              | Cost estimation & enforcement  |
| `lib/ai/plan-router.ts`                       | Plan-aware routing engine      |
| `lib/ai/index.ts`                             | Module exports                 |
| `app/api/admin/plans/[id]/models/route.ts`   | Plan-model CRUD API            |
| `app/api/admin/models/route.ts`               | Models listing API             |
| `app/api/admin/models/[id]/route.ts`          | Model toggle API               |
| `app/admin/plans/[id]/plan-models-editor.tsx` | Plan models editor UI          |
| `app/admin/models/page.tsx`                   | Models management page         |

## Migration Notes

1. Run `npx prisma db push` to update schema
2. Stop dev server before running `npx prisma generate`
3. Restart dev server after regeneration
4. Sync models from OpenRouter via admin panel
5. Assign models to plans before enabling for users
