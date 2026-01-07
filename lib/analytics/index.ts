/**
 * Analytics Module
 * 
 * Cost forecasting, profitability analysis, and alerting.
 * All calculations use real usage data - no estimations.
 * 
 * Server-side only. Never import from client components.
 */

// Cost analytics queries
export {
    getPlanCostSummary,
    getPlanForecast,
    getModelCostBreakdown,
    getTopCostUsers,
    getCostTrend,
    getAllPlanForecasts,
    getPlatformCostSummary,
    type PlanCostSummary,
    type PlanForecast,
    type ModelCostBreakdown,
    type UserCostOutlier,
    type CostTrendPoint,
} from "./cost-analytics";

// Alerting
export {
    runAlertChecks,
    getPlanAlerts,
    persistAlerts,
    type CostAlert,
    type AlertType,
    type AlertSeverity,
    type AlertCheckResult,
} from "./alerts";
