/**
 * ONE-TIME PRISMA → CONVEX DATA IMPORT
 * 
 * This file contains a single-use, idempotent import action for migrating
 * historical Prisma data from JSON exports into Convex tables.
 * 
 * IMPORTANT: This file can and should be deleted after successful migration.
 * 
 * Usage:
 *   1. Dry-run: importPrismaData({ dryRun: true })
 *   2. Actual import: importPrismaData({ dryRun: false })
 *   3. Re-run is safe - uses stable identifiers to prevent duplicates
 * 
 * Idempotency strategy:
 *   - plans: Uses 'slug' as natural key (unique index exists)
 *   - planModels: Uses 'planId + aiModelId' composite key
 *   - usageLogs: Uses Prisma 'id' field (UUID) as stable identifier
 */

import { action } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";

// Import data from local JSON files
// These paths are relative to the Convex deployment, but for local dev
// we'll pass the data as arguments since Convex actions can't read local files directly
// The caller will need to read and pass the JSON data

export const importPrismaData = action({
  args: {
    dryRun: v.boolean(),
    plansJson: v.string(), // JSON string of Plan.json contents
    planModelsJson: v.string(), // JSON string of PlanModel.json contents
    usageLogsJson: v.string(), // JSON string of UsageLog.json contents
  },
  handler: async (ctx, args) => {
    const log: string[] = [];
    const stats = {
      plans: { scanned: 0, inserted: 0, skipped: 0, updated: 0 },
      planModels: { scanned: 0, inserted: 0, skipped: 0, updated: 0 },
      usageLogs: { scanned: 0, inserted: 0, skipped: 0, updated: 0 },
    };

    log.push(`=== PRISMA → CONVEX IMPORT ${args.dryRun ? "(DRY RUN)" : "(LIVE)"} ===`);
    log.push(`Started at: ${new Date().toISOString()}`);
    log.push("");

    try {
      // Parse JSON data
      const plansData = JSON.parse(args.plansJson);
      const planModelsData = JSON.parse(args.planModelsJson);
      const usageLogsData = JSON.parse(args.usageLogsJson);

      // ==================== IMPORT PLANS ====================
      log.push("--- Importing Plans ---");
      stats.plans.scanned = plansData.length;

      for (const plan of plansData) {
        try {
          // Validate required fields
          if (!plan.slug || !plan.name) {
            log.push(`⚠️  SKIP: Plan missing slug or name: ${JSON.stringify(plan)}`);
            stats.plans.skipped++;
            continue;
          }

          // Check if plan already exists by slug (natural key)
          const existing = await ctx.runQuery(internal.importPrismaHelpers.findPlanBySlug, {
            slug: plan.slug,
          });

          if (existing) {
            log.push(`⏭️  EXISTS: Plan '${plan.slug}' already in database`);
            stats.plans.skipped++;
            continue;
          }

          // Parse timestamps
          const createdAt = plan.createdAt ? new Date(plan.createdAt).getTime() : Date.now();
          const updatedAt = plan.updatedAt ? new Date(plan.updatedAt).getTime() : Date.now();

          if (!args.dryRun) {
            await ctx.runMutation(internal.importPrismaHelpers.insertPlan, {
              slug: plan.slug,
              name: plan.name,
              brand: plan.brand || "studentlyai",
              isActive: plan.isActive ?? true,
              isHighlighted: plan.isHighlighted ?? false,
              displayOrder: plan.displayOrder ?? 0,
              description: plan.description || undefined,
              isFairUse: plan.isFairUse ?? false,
              isPublic: plan.isPublic ?? true,
              defaultAutoModelId: plan.defaultAutoModelId || undefined,
              monthlyCredits:
                typeof plan.monthlyCredits === "number"
                  ? plan.monthlyCredits
                  : undefined,
              createdAt,
              updatedAt,
            });
          }

          log.push(`✅ INSERT: Plan '${plan.slug}' (${plan.name})`);
          stats.plans.inserted++;
        } catch (error) {
          log.push(`❌ ERROR: Plan '${plan.slug}': ${error}`);
          stats.plans.skipped++;
        }
      }

      log.push("");

      // ==================== IMPORT PLAN MODELS ====================
      log.push("--- Importing PlanModels ---");
      stats.planModels.scanned = planModelsData.length;

      for (const planModel of planModelsData) {
        try {
          // Validate required fields
          if (!planModel.planId || !planModel.aiModelId) {
            log.push(`⚠️  SKIP: PlanModel missing planId or aiModelId`);
            stats.planModels.skipped++;
            continue;
          }

          // Map Prisma plan ID to slug
          // We need to look up the plan by Prisma ID and get its slug
          const planSlug = await ctx.runQuery(internal.importPrismaHelpers.findPlanSlugByPrismaId, {
            prismaId: planModel.planId,
            plansJson: args.plansJson,
          });

          if (!planSlug) {
            log.push(`⚠️  SKIP: PlanModel references unknown plan ID: ${planModel.planId}`);
            stats.planModels.skipped++;
            continue;
          }

          // Check if planModel already exists by composite key
          const existing = await ctx.runQuery(internal.importPrismaHelpers.findPlanModelByKey, {
            planId: planSlug,
            aiModelId: planModel.aiModelId,
          });

          if (existing) {
            log.push(`⏭️  EXISTS: PlanModel '${planSlug}' + '${planModel.aiModelId}'`);
            stats.planModels.skipped++;
            continue;
          }

          // Parse monetary values (Prisma stores as string with decimals, Convex expects cents)
          const monthlyCapUsd = planModel.monthlyCapUsd
            ? Math.round(parseFloat(planModel.monthlyCapUsd) * 100)
            : undefined;
          const currentMonthUsd = planModel.currentMonthUsd
            ? Math.round(parseFloat(planModel.currentMonthUsd) * 100)
            : undefined;

          // Parse timestamps
          const createdAt = planModel.createdAt ? new Date(planModel.createdAt).getTime() : Date.now();
          const updatedAt = planModel.updatedAt ? new Date(planModel.updatedAt).getTime() : Date.now();
          const lastCapReset = planModel.lastCapReset
            ? new Date(planModel.lastCapReset).getTime()
            : undefined;

          if (!args.dryRun) {
            await ctx.runMutation(internal.importPrismaHelpers.insertPlanModel, {
              planId: planSlug,
              aiModelId: planModel.aiModelId,
              priority: planModel.priority ?? 1,
              maxTokens: planModel.maxTokens || undefined,
              monthlyCapUsd,
              currentMonthUsd,
              lastCapReset,
              dailyTokenLimit: planModel.dailyTokenLimit || undefined,
              monthlyTokenLimit: planModel.monthlyTokenLimit || undefined,
              enabled: planModel.enabled ?? true,
              multiplierOverride:
                typeof planModel.multiplierOverride === "number"
                  ? planModel.multiplierOverride
                  : undefined,
              bufferOverride:
                typeof planModel.bufferOverride === "number"
                  ? planModel.bufferOverride
                  : undefined,
              createdAt,
              updatedAt,
            });
          }

          log.push(`✅ INSERT: PlanModel '${planSlug}' → '${planModel.aiModelId}' (P${planModel.priority})`);
          stats.planModels.inserted++;
        } catch (error) {
          log.push(`❌ ERROR: PlanModel: ${error}`);
          stats.planModels.skipped++;
        }
      }

      log.push("");

      // ==================== IMPORT USAGE LOGS ====================
      log.push("--- Importing UsageLogs ---");
      stats.usageLogs.scanned = usageLogsData.length;

      for (const usageLog of usageLogsData) {
        try {
          // Validate required fields
          if (!usageLog.id || !usageLog.userId || !usageLog.modelId) {
            log.push(`⚠️  SKIP: UsageLog missing required fields`);
            stats.usageLogs.skipped++;
            continue;
          }

          // Check if usage log already exists by Prisma ID
          const existing = await ctx.runQuery(internal.importPrismaHelpers.findUsageLogByPrismaId, {
            prismaId: usageLog.id,
          });

          if (existing) {
            stats.usageLogs.skipped++;
            continue; // Silent skip for usage logs to avoid spam
          }

          // Map Prisma plan ID to slug if present
          let planSlug = usageLog.planId;
          if (planSlug) {
            const mappedSlug = await ctx.runQuery(internal.importPrismaHelpers.findPlanSlugByPrismaId, {
              prismaId: planSlug,
              plansJson: args.plansJson,
            });
            planSlug = mappedSlug || planSlug; // Use mapped slug or keep original
          }

          // Parse timestamp
          const createdAt = usageLog.createdAt ? new Date(usageLog.createdAt).getTime() : Date.now();

          if (!args.dryRun) {
            await ctx.runMutation(internal.importPrismaHelpers.insertUsageLog, {
              prismaId: usageLog.id, // Store Prisma ID for idempotency
              userId: usageLog.userId,
              sessionId: usageLog.sessionId || undefined,
              type: usageLog.type || "chat",
              modelId: usageLog.modelId,
              inputTokens: usageLog.inputTokens ?? 0,
              outputTokens: usageLog.outputTokens ?? 0,
              costCents: usageLog.costCents ?? 0,
              costUsd: usageLog.costUsd || undefined,
              providerCostUsd:
                typeof usageLog.providerCostUsd === "number"
                  ? usageLog.providerCostUsd
                  : usageLog.costUsd
                    ? parseFloat(usageLog.costUsd)
                    : usageLog.costCents
                      ? usageLog.costCents / 100
                      : undefined,
              creditsCharged:
                typeof usageLog.creditsCharged === "number"
                  ? usageLog.creditsCharged
                  : undefined,
              multiplierApplied:
                typeof usageLog.multiplierApplied === "number"
                  ? usageLog.multiplierApplied
                  : undefined,
              bufferApplied:
                typeof usageLog.bufferApplied === "number"
                  ? usageLog.bufferApplied
                  : undefined,
              modelType:
                usageLog.modelType === "text" ||
                usageLog.modelType === "image" ||
                usageLog.modelType === "code" ||
                usageLog.modelType === "embedding" ||
                usageLog.modelType === "tool"
                  ? usageLog.modelType
                  : undefined,
              imageCount:
                typeof usageLog.imageCount === "number"
                  ? usageLog.imageCount
                  : undefined,
              toolCallCount:
                typeof usageLog.toolCallCount === "number"
                  ? usageLog.toolCallCount
                  : undefined,
              executionSeconds:
                typeof usageLog.executionSeconds === "number"
                  ? usageLog.executionSeconds
                  : undefined,
              breakdown:
                usageLog.breakdown &&
                typeof usageLog.breakdown === "object"
                  ? usageLog.breakdown
                  : undefined,
              marginDeltaUsd:
                typeof usageLog.marginDeltaUsd === "number"
                  ? usageLog.marginDeltaUsd
                  : undefined,
              internalUnitUsd:
                typeof usageLog.internalUnitUsd === "number"
                  ? usageLog.internalUnitUsd
                  : undefined,
              anomalyFlags:
                Array.isArray(usageLog.anomalyFlags)
                  ? usageLog.anomalyFlags.filter((f: unknown) => typeof f === "string")
                  : undefined,
              planId: planSlug || undefined,
              aiModelId: usageLog.aiModelId || undefined,
              createdAt,
            });
          }

          stats.usageLogs.inserted++;
        } catch (error) {
          log.push(`❌ ERROR: UsageLog '${usageLog.id}': ${error}`);
          stats.usageLogs.skipped++;
        }
      }

      log.push(`✅ Processed ${stats.usageLogs.inserted} usage logs (${stats.usageLogs.skipped} skipped)`);
      log.push("");

      // ==================== SUMMARY ====================
      log.push("=== IMPORT SUMMARY ===");
      log.push(`Plans: ${stats.plans.inserted} inserted, ${stats.plans.skipped} skipped (${stats.plans.scanned} scanned)`);
      log.push(`PlanModels: ${stats.planModels.inserted} inserted, ${stats.planModels.skipped} skipped (${stats.planModels.scanned} scanned)`);
      log.push(`UsageLogs: ${stats.usageLogs.inserted} inserted, ${stats.usageLogs.skipped} skipped (${stats.usageLogs.scanned} scanned)`);
      log.push("");
      log.push(`Completed at: ${new Date().toISOString()}`);
      log.push(`Mode: ${args.dryRun ? "DRY RUN (no data written)" : "LIVE (data written to database)"}`);

      return {
        success: true,
        stats,
        log: log.join("\n"),
      };
    } catch (error) {
      log.push("");
      log.push(`❌ FATAL ERROR: ${error}`);
      return {
        success: false,
        stats,
        log: log.join("\n"),
        error: String(error),
      };
    }
  },
});
