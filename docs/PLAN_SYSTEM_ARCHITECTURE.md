# Plan Configuration System - Visual Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        ADMIN INTERFACE                                   │
│                   /admin/plans/[id] (Edit Plan)                         │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                    ┌───────────────┴───────────────┐
                    │                               │
        ┌───────────▼──────────┐       ┌──────────▼──────────┐
        │   MAIN CONFIG PANEL  │       │  COST SUMMARY       │
        │   (Left Column)      │       │  (Sticky Sidebar)   │
        └───────────┬──────────┘       └──────────┬──────────┘
                    │                              │
        ┌───────────┴──────────────────┐          │
        │                              │          │
        │  1. Basic Info & Pricing     │          │
        │  ┌───────────────────────┐  │          │
        │  │ Name, Slug, Desc      │  │          │
        │  │ GBP/USD/EUR Prices    │  │          │
        │  └───────────────────────┘  │          │
        │                              │          │
        │  2. Features & Tools         │          │
        │  ┌───────────────────────┐  │          │
        │  │ [✓] Chat              │  │          │
        │  │ [✓] DeepSearch        │  │          │
        │  │ [✓] Think             │  │          │
        │  │ [ ] Agents            │  │    ┌─────▼─────────────┐
        │  │ [ ] Create Images     │  │    │ Estimated Cost:   │
        │  │ ...                   │  │    │ $6.42 / user / mo │
        │  └───────────────────────┘  │    ├───────────────────┤
        │                              │    │ Plan Price:       │
        │  3. Token Allocation         │    │ £29.00            │
        │  ┌───────────────────────┐  │    ├───────────────────┤
        │  │ ◉ Total Pool          │  │    │ Margin: 77.8% ✅  │
        │  │ ○ Per-Model           │  │    ├───────────────────┤
        │  │                       │  │    │ Breakdown:        │
        │  │ Monthly: 1,000,000    │  │    │ • GPT-4o: $3.50   │
        │  │ Daily: 50,000         │  │    │ • Claude: $2.92   │
        │  │ Refill Day: 1         │  │    │ ━━━━━━━━━━━━━━━   │
        │  └───────────────────────┘  │    │ Auto-refresh 5s   │
        │                              │    └───────────────────┘
        │  4. AI Models Available      │
        │  ┌───────────────────────────────────────────────┐
        │  │ Priority │ Model      │ Provider │ Pricing   │
        │  ├──────────┼────────────┼──────────┼───────────┤
        │  │    1     │ GPT-4o-mini│ OpenAI   │ $0.15/M   │
        │  │    2     │ Claude 3.5 │ Anthropic│ $3.00/M   │
        │  │    3     │ Gemini 1.5 │ Google   │ $0.35/M   │
        │  └───────────────────────────────────────────────┘
        │
        └──────────────────────────────────────────────────┘


┌─────────────────────────────────────────────────────────────────────────┐
│                            DATABASE                                      │
└─────────────────────────────────────────────────────────────────────────┘

┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│     Plan     │    │  PlanFeature │    │  PlanModel   │    │  PlanLimits  │
├──────────────┤    ├──────────────┤    ├──────────────┤    ├──────────────┤
│ id           │───┐│ planId       │    │ planId       │    │ planId       │
│ slug         │   ││ featureSlug  │    │ aiModelId    │    │              │
│ name         │   ││ enabled      │    │ priority     │    │ tokenAlloc   │
│ isActive     │   │└──────────────┘    │ maxTokens    │    │ Mode         │
│ isPublic     │   │                    │ monthlyToken │    │              │
└──────────────┘   │                    │ Limit        │    │ totalMonthly │
                   │                    │ dailyToken   │    │ Tokens       │
┌──────────────┐   │                    │ Limit        │    │ totalDaily   │
│  PlanPrice   │   │                    └──────────────┘    │ Tokens       │
├──────────────┤   │                                        │ refillDay    │
│ planId       │───┘                                        └──────────────┘
│ currency     │
│ amount       │
│ stripePriceId│
└──────────────┘


┌─────────────────────────────────────────────────────────────────────────┐
│                         API ENDPOINTS                                    │
└─────────────────────────────────────────────────────────────────────────┘

GET    /api/admin/plans/[id]/features          → Fetch plan features
POST   /api/admin/plans/[id]/features          → Toggle feature on/off

GET    /api/admin/plans/[id]/token-allocation  → Fetch token config
POST   /api/admin/plans/[id]/token-allocation  → Update allocation mode

GET    /api/admin/plans/[id]/cost-summary      → Calculate costs & margins

GET    /api/admin/plans/[id]/models            → List models for plan
POST   /api/admin/plans/[id]/models            → Add model to plan
PATCH  /api/admin/plans/[id]/models            → Update model settings
DELETE /api/admin/plans/[id]/models            → Remove model from plan


┌─────────────────────────────────────────────────────────────────────────┐
│                      ENFORCEMENT LAYER                                   │
│                   (AI Request Handler)                                   │
└─────────────────────────────────────────────────────────────────────────┘

                    User makes AI request
                            │
                            ▼
            ┌───────────────────────────────┐
            │ 1. Check Feature Access       │
            │   isFeatureEnabled(           │
            │     "chat", { planId }        │
            │   )                           │
            └───────────┬───────────────────┘
                        │ ✅ Enabled
                        ▼
            ┌───────────────────────────────┐
            │ 2. Check Model Access         │
            │   PlanModel.findUnique({      │
            │     planId, aiModelId         │
            │   })                          │
            └───────────┬───────────────────┘
                        │ ✅ Available
                        ▼
            ┌───────────────────────────────┐
            │ 3. Check Token Limits         │
            │   - Total pool OR per-model   │
            │   - Monthly usage < limit?    │
            │   - Daily usage < limit?      │
            └───────────┬───────────────────┘
                        │ ✅ Within limits
                        ▼
            ┌───────────────────────────────┐
            │ 4. Execute AI Request         │
            │   - Call model                │
            │   - Track token usage         │
            │   - Update counters           │
            └───────────────────────────────┘


┌─────────────────────────────────────────────────────────────────────────┐
│                          DATA FLOW                                       │
└─────────────────────────────────────────────────────────────────────────┘

Admin edits plan
       │
       ▼
UI Component (e.g., PlanFeaturesEditor)
       │
       ▼
POST /api/admin/plans/[id]/features
       │
       ▼
Database Update (PlanFeature)
       │
       ▼
Audit Log Created
       │
       ▼
UI Refresh + Success Message


Cost Summary auto-refresh (every 5s)
       │
       ▼
GET /api/admin/plans/[id]/cost-summary
       │
       ▼
Fetch Plan + PlanModels + PlanLimits
       │
       ▼
Calculate estimation:
  - Determine token allocation mode
  - Calculate estimated tokens per model
  - Apply model pricing (input/output per 1M)
  - Calculate total cost
       │
       ▼
Calculate margins:
  - Extract plan prices (GBP/USD/EUR)
  - Convert to USD
  - Margin % = (price - cost) / price * 100
       │
       ▼
Return {
  estimatedMonthlyCostUsd,
  marginPercentGbp,
  marginPercentUsd,
  marginPercentEur,
  breakdown[]
}
       │
       ▼
UI displays margin with health indicator
```

## Feature Toggle Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      FEATURE REGISTRY                                    │
│                  (dashboard-features.ts)                                 │
└─────────────────────────────────────────────────────────────────────────┘

DASHBOARD_FEATURES = [
  { slug: "chat", name: "Chat", category: "ai", icon: "MessageSquare" },
  { slug: "deep_search", name: "DeepSearch", category: "ai", ... },
  { slug: "agents", name: "Agents", category: "premium", ... },
  ...
]

                        │
                        ▼
            ┌────────────────────────┐
            │ Admin toggles "agents" │
            └────────────┬───────────┘
                         ▼
          POST /api/admin/plans/[id]/features
          { featureSlug: "agents", enabled: true }
                         │
                         ▼
            PlanFeature.upsert({
              planId, featureSlug: "agents", enabled: true
            })
                         │
                         ▼
                    ┌────────────┐
                    │ Database   │
                    │ PlanFeature│
                    │ ┌────────┐ │
                    │ │ agents │ │ ✅ enabled
                    │ └────────┘ │
                    └────────────┘
                         │
                         ▼
            User attempts to use Agents
                         │
                         ▼
          isFeatureEnabled("agents", { planId })
                         │
                         ▼
              Query PlanFeature table
                         │
          ┌──────────────┴──────────────┐
          │                             │
     ✅ enabled = true            ❌ enabled = false
          │                             │
    Allow access                  Return error:
          │                       "Agents requires Elite plan"
          ▼
    Execute action
```

## Token Limit Enforcement Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    TOTAL POOL MODE                                       │
└─────────────────────────────────────────────────────────────────────────┘

PlanLimits {
  tokenAllocationMode: "total_pool"
  totalMonthlyTokens: 1,000,000
  totalDailyTokens: 50,000
}

User request (5,000 tokens)
         │
         ▼
Check monthly usage
         │
  ┌──────┴──────┐
  │ UsageLog    │
  │ Sum tokens  │
  │ this month  │
  │ = 995,000   │
  └──────┬──────┘
         │
         ▼
995,000 + 5,000 = 1,000,000 ✅ OK
         │
         ▼
Execute request
         │
         ▼
UsageLog.create({
  userId, tokens: 5,000, costUsd: ...
})


┌─────────────────────────────────────────────────────────────────────────┐
│                    PER-MODEL MODE                                        │
└─────────────────────────────────────────────────────────────────────────┘

PlanLimits {
  tokenAllocationMode: "per_model"
}

PlanModel (GPT-4o) {
  monthlyTokenLimit: 100,000
  dailyTokenLimit: 10,000
}

User request GPT-4o (5,000 tokens)
         │
         ▼
Check GPT-4o monthly usage
         │
  ┌──────┴──────┐
  │ UsageLog    │
  │ Filter by   │
  │ modelId     │
  │ = 98,000    │
  └──────┬──────┘
         │
         ▼
98,000 + 5,000 = 103,000 ❌ EXCEEDS 100,000
         │
         ▼
Return error: "GPT-4o monthly limit reached"
```
