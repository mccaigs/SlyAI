# Cost Analytics & Profitability System

This document describes the cost analytics and profitability monitoring system for StudentlyAI.

## Overview

The system provides:
- **Actual cost tracking**: Real USD costs from UsageLog
- **Forecasting**: Conservative projected monthly costs
- **Margin analysis**: Revenue vs cost per plan
- **Alerting**: Early warning for financial anomalies

## Architecture

```
UsageLog (Ground Truth)
    │
    ▼
┌──────────────────────────────┐
│      ANALYTICS LAYER         │
│                              │
│  getPlanCostSummary()        │
│  getPlanForecast()           │
│  getModelCostBreakdown()     │
│  getTopCostUsers()           │
│  getCostTrend()              │
│  getPlatformCostSummary()    │
└──────────────────────────────┘
    │
    ▼
┌──────────────────────────────┐
│       ALERTING LAYER         │
│                              │
│  checkPlanMargins()          │
│  checkUserAbuse()            │
│  checkExpensiveModels()      │
│  checkCostSpikes()           │
└──────────────────────────────┘
    │
    ▼
┌──────────────────────────────┐
│      ADMIN DASHBOARD         │
│                              │
│  /admin/analytics            │
│  /api/admin/analytics/*      │
└──────────────────────────────┘
```

## Core Financial Concepts

### 1. Actual Cost (Historical)
Derived directly from `UsageLog.costUsd`. No estimations.

```typescript
const usage = await prisma.usageLog.aggregate({
  where: { planId },
  _sum: { costUsd: true },
});
```

### 2. Forecasted Monthly Cost
Projected from weighted historical average:

```
Last 7 days: 60% weight
Older data:  40% weight
Monthly = daily average × 30
```

Conservative. If no recent data, falls back to 30-day average.

### 3. Margin Analysis
```
marginUsd = planPriceUsd - forecastedMonthlyCostUsd
marginPct = marginUsd / planPriceUsd
```

Status thresholds:
- 🟢 **Healthy**: margin ≥ 30%
- 🟡 **Watch**: margin 10-30%
- 🔴 **Loss-Making**: margin < 10%

### 4. Currency Handling
All internal calculations in USD.
GBP conversion rate: `1 GBP = 1.27 USD`

Plan prices are stored in pence (GBP), converted to USD for analytics.

## API Endpoints

### GET /api/admin/analytics/profitability
Returns complete dashboard data:

```json
{
  "platform": {
    "totalCostUsd": 125.50,
    "estimatedMonthlyRevenueUsd": 450.00,
    "estimatedMonthlyCostUsd": 150.00,
    "estimatedMarginUsd": 300.00,
    "estimatedMarginPct": 0.667
  },
  "plans": [
    {
      "planName": "Pro",
      "priceUsd": 8.89,
      "forecastedMonthlyCostUsd": 2.50,
      "marginUsd": 6.39,
      "marginPct": 0.72,
      "status": "healthy"
    }
  ],
  "models": [...],
  "topUsers": [...],
  "alerts": {...}
}
```

### GET /api/admin/analytics/alerts
Returns current active alerts.

### POST /api/admin/analytics/alerts
Triggers alert check and persists results.

## Alert Types

| Type | Trigger | Severity |
|------|---------|----------|
| `loss_projected` | Margin ≤ 0% | 🔴 Critical |
| `margin_low` | Margin < 15% | 🟡 Warning |
| `user_abuse` | User > 80% of plan allowance | 🔴 Critical |
| `user_abuse` | User > 50% of plan allowance | 🟡 Warning |
| `model_expensive` | Model > 40% of total cost | 🟡 Warning |
| `cost_spike` | Yesterday ≥ 3× 7-day avg | 🔴 Critical |
| `cost_spike` | Yesterday ≥ 2× 7-day avg | 🟡 Warning |

## Admin Dashboard

Located at `/admin/analytics/profitability`

Features:
- **Platform summary**: Revenue, cost, margin cards
- **Plan table**: Profitability by tier with status badges
- **Model breakdown**: Cost distribution by AI model
- **Top users**: Highest cost consumers
- **Active alerts**: Prioritized by severity

## Files

| Path | Description |
|------|-------------|
| `lib/analytics/cost-analytics.ts` | Core analytics queries |
| `lib/analytics/alerts.ts` | Alerting system |
| `lib/analytics/index.ts` | Module exports |
| `app/api/admin/analytics/profitability/route.ts` | Main API endpoint |
| `app/api/admin/analytics/alerts/route.ts` | Alerts API |
| `app/admin/analytics/profitability/page.tsx` | Dashboard UI |

## Data Integrity

### Rules
1. **No estimations**: Only real usage data
2. **No pricing duplication**: Cost calculated once in execution layer
3. **Read-only**: Analytics never mutate data
4. **No client calculations**: All server-side

### Verification
To verify data integrity:

```sql
-- Sum from UsageLog should match dashboard
SELECT 
  SUM(CAST("costUsd" AS DECIMAL)) as total_cost,
  COUNT(*) as request_count
FROM "UsageLog"
WHERE "createdAt" >= NOW() - INTERVAL '30 days';
```

## Future Enhancements

1. **Alert notifications**: Slack/Email integration
2. **CostAlert table**: Persistent alert history
3. **Trend charts**: Recharts integration
4. **Scheduled checks**: Cron-based alerting
5. **Currency API**: Live exchange rates
