# AI Execution Layer

This document describes the central AI execution layer for StudentlyAI.

## Critical Rule

**NO AI MODEL MAY BE CALLED DIRECTLY.**

All AI execution MUST go through one of these functions:
- `executeAiTask()` — Non-streaming text generation
- `executeAiTaskStream()` — Streaming text generation
- `executeAiTaskStructured()` — Structured JSON output

Any direct calls to `streamText()`, `generateText()`, `generateObject()`, or provider SDKs
are PROHIBITED outside of `lib/ai/adapters.ts`.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        API Route / Server Action                 │
│                    (chat, study, academic, etc.)                 │
└─────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────┐
│                      EXECUTION LAYER                             │
│       executeAiTask() / executeAiTaskStream() /                  │
│                    executeAiTaskStructured()                     │
│                                                                  │
│  1. Token Estimation                                             │
│  2. Plan-Based Routing (routeModelByPlan)                       │
│  3. Limit Enforcement (enforceAllLimits)                        │
│  4. Model Execution (via adapters)                              │
│  5. Cost Calculation                                             │
│  6. Usage Recording (recordModelUsage)                          │
└─────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────┐
│                      PROVIDER ADAPTERS                           │
│          executeModel() / executeModelStream() /                 │
│                   executeModelStructured()                       │
│                                                                  │
│  Provider-specific logic ONLY lives here:                        │
│  - OpenRouter                                                    │
│  - OpenAI                                                        │
│  - Anthropic                                                     │
│  - Future providers                                              │
└─────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────┐
│                         AI SDK                                   │
│          streamText() / generateText() / generateObject()        │
└─────────────────────────────────────────────────────────────────┘
```

## Usage

### Chat (Streaming)

```typescript
import { executeAiTaskStream, AiExecutionError } from "@/lib/ai";

const result = await executeAiTaskStream({
  userId: user.id,
  planId: plan.id,
  taskType: "chat",
  messages: coreMessages,
  options: {
    systemPrompt: "You are a helpful assistant.",
    maxTokens: 4096,
  },
});

// Return stream to client
return new Response(result.stream, {
  headers: { "Content-Type": "text/event-stream" },
});

// IMPORTANT: Finalize usage after stream completes
result.finalizeUsage().catch(console.error);
```

### Structured Output (JSON)

```typescript
import { executeAiTaskStructured, AiExecutionError } from "@/lib/ai";

const result = await executeAiTaskStructured({
  userId: user.id,
  planId: plan.id,
  prompt: "Create a study plan for algebra",
  schema: studyPlanSchema, // Zod schema
});

return result.object; // Typed result
```

### Non-Streaming Text

```typescript
import { executeAiTask, AiExecutionError } from "@/lib/ai";

const result = await executeAiTask({
  userId: user.id,
  planId: plan.id,
  taskType: "reasoning",
  messages: [{ role: "user", content: "Explain quantum computing" }],
});

return result.text;
```

## Task Types

| Task Type          | Description                    | Required Capability |
|--------------------|--------------------------------|--------------------|
| `chat`             | General conversation           | None               |
| `reasoning`        | Extended thinking/analysis     | `supportsReasoning` |
| `tools`            | Function calling               | `supportsTools`    |
| `vision`           | Image understanding            | `supportsVision`   |
| `structured_output`| JSON/Object generation         | `supportsJson`     |

## Error Handling

All execution functions throw `AiExecutionError` with user-safe messages:

```typescript
try {
  await executeAiTask(request);
} catch (error) {
  if (error instanceof AiExecutionError) {
    // error.code: "PLAN_LIMIT_REACHED" | "UPGRADE_REQUIRED" | etc.
    // error.userMessage: Safe to show to users
    return { error: error.userMessage, code: error.code };
  }
}
```

### Error Codes

| Code                 | HTTP Status | User Message                                    |
|----------------------|-------------|-------------------------------------------------|
| `PLAN_LIMIT_REACHED` | 429         | "You've reached your plan's AI usage limit."    |
| `UPGRADE_REQUIRED`   | 403         | "This feature requires a higher-tier plan."     |
| `MODEL_NOT_AVAILABLE`| 503         | "The AI service is temporarily unavailable."    |
| `PROVIDER_ERROR`     | 503         | "An error occurred. Please try again."          |
| `INTERNAL_ERROR`     | 500         | "An unexpected error occurred."                 |

## Token Estimation

Pre-execution estimation for limit checks:

```typescript
import { estimateTotalTokens } from "@/lib/ai";

const estimate = estimateTotalTokens(messages, "chat", maxTokens);
// estimate.estimatedInputTokens
// estimate.estimatedOutputTokens
// estimate.total
```

Estimation is **conservative** (overestimates) to prevent overage.

## Files

| Path                      | Description                               |
|---------------------------|-------------------------------------------|
| `lib/ai/executor.ts`      | Central execution layer                   |
| `lib/ai/adapters.ts`      | Provider adapters (only direct AI calls)  |
| `lib/ai/tokens.ts`        | Token estimation utilities                |
| `lib/ai/cost.ts`          | Cost calculation and enforcement          |
| `lib/ai/plan-router.ts`   | Plan-based model routing                  |
| `lib/ai/index.ts`         | Module exports                            |

## Anti-Patterns (PROHIBITED)

❌ **Client-selected models**: Never accept model IDs from clients
❌ **Direct provider calls**: Never call `openai()` or `openrouter()` outside adapters
❌ **Fallback to free**: Never silently downgrade to a free model
❌ **Silent overages**: Always enforce limits before execution
❌ **Hard-coded models**: Use plan-based routing, not fixed model names
❌ **Provider branching**: No `if (provider === 'openai')` in route handlers

## Verification Checklist

| Scenario                        | Expected Behavior                        |
|---------------------------------|------------------------------------------|
| Disable a model                 | Requests fail with `MODEL_NOT_AVAILABLE` |
| Lower plan cap                  | Enforcement triggers after cap exceeded  |
| Remove plan-model mapping       | Routing rejects with `UPGRADE_REQUIRED`  |
| High usage                      | Monthly cap enforced                     |
| Multiple providers              | Routing works transparently              |
