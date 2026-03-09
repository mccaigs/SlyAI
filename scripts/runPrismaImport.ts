/**
 * PRISMA IMPORT RUNNER SCRIPT
 * 
 * This script reads the Prisma JSON export files and calls the Convex import action.
 * 
 * Usage:
 *   1. Dry run: npx tsx scripts/runPrismaImport.ts --dry-run
 *   2. Live import: npx tsx scripts/runPrismaImport.ts
 * 
 * This file can be deleted after successful migration.
 */

import { readFileSync } from "fs";
import { join } from "path";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api";

const CONVEX_URL = process.env.NEXT_PUBLIC_CONVEX_URL;

if (!CONVEX_URL) {
  console.error("❌ Error: NEXT_PUBLIC_CONVEX_URL environment variable not set");
  console.error("Please ensure your .env.local file contains NEXT_PUBLIC_CONVEX_URL");
  process.exit(1);
}

async function runImport() {
  const isDryRun = process.argv.includes("--dry-run");

  console.log("=== PRISMA → CONVEX IMPORT RUNNER ===");
  console.log(`Mode: ${isDryRun ? "DRY RUN" : "LIVE IMPORT"}`);
  console.log(`Convex URL: ${CONVEX_URL}`);
  console.log("");

  try {
    // Read JSON files
    console.log("📖 Reading JSON export files...");
    const dataDir = join(process.cwd(), "data", "prisma-exports");

    const plansJson = readFileSync(join(dataDir, "Plan.json"), "utf-8");
    const planModelsJson = readFileSync(join(dataDir, "PlanModel.json"), "utf-8");
    const usageLogsJson = readFileSync(join(dataDir, "UsageLog.json"), "utf-8");

    console.log("✅ Files loaded successfully");
    console.log("");

    // Initialize Convex client
    console.log("🔌 Connecting to Convex...");
    const client = new ConvexHttpClient(CONVEX_URL!);

    // Run import action
    console.log("🚀 Starting import...");
    console.log("");

    const result = await client.action(api.importPrisma.importPrismaData, {
      dryRun: isDryRun,
      plansJson,
      planModelsJson,
      usageLogsJson,
    });

    // Display results
    console.log(result.log);
    console.log("");

    if (result.success) {
      console.log("✅ Import completed successfully!");
      if (isDryRun) {
        console.log("");
        console.log("💡 This was a dry run. No data was written to the database.");
        console.log("   To perform the actual import, run: npx tsx scripts/runPrismaImport.ts");
      } else {
        console.log("");
        console.log("🎉 Data has been imported to Convex!");
        console.log("   You can now verify the data in the admin UI at /admin/models");
        console.log("");
        console.log("📝 Next steps:");
        console.log("   1. Verify data in admin UI");
        console.log("   2. Test re-running this script to confirm idempotency");
        console.log("   3. Once confirmed, delete:");
        console.log("      - convex/importPrisma.ts");
        console.log("      - convex/importPrismaHelpers.ts");
        console.log("      - scripts/runPrismaImport.ts");
      }
    } else {
      console.log("❌ Import failed!");
      if (result.error) {
        console.log(`Error: ${result.error}`);
      }
      process.exit(1);
    }
  } catch (error) {
    console.error("❌ Fatal error:", error);
    process.exit(1);
  }
}

runImport();
