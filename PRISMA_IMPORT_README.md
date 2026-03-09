# Prisma → Convex Data Import (Phase 2)

## Overview

This is a **one-time, idempotent data migration** from historical Prisma JSON exports into Convex tables.

**Status**: Ready to execute  
**Deletable after**: Successful import + verification

---

## Files Created

All of these files can be deleted after successful migration:

1. **`convex/importPrisma.ts`** - Main import action
2. **`convex/importPrismaHelpers.ts`** - Internal queries/mutations for import
3. **`scripts/runPrismaImport.ts`** - Runner script
4. **`PRISMA_IMPORT_README.md`** - This file

---

## Data Sources

Located at: `c:\dev\StudentlyAI\data\prisma-exports\`

| JSON File | Convex Table | Records | Idempotency Key |
|-----------|--------------|---------|-----------------|
| `Plan.json` | `plans` | 5 | `slug` (natural key) |
| `PlanModel.json` | `planModels` | 4 | `planId + aiModelId` (composite) |
| `UsageLog.json` | `usageLogs` | ~10+ | Prisma `id` (UUID) |

---

## How Idempotency Works

### Plans
- **Key**: `slug` field (e.g., "pro", "elite", "max")
- **Strategy**: Query by slug before insert, skip if exists
- **Re-run safe**: Yes - existing plans are skipped

### PlanModels
- **Key**: Composite of `planId + aiModelId`
- **Strategy**: Query by planId, filter by aiModelId, skip if exists
- **Re-run safe**: Yes - existing associations are skipped
- **Note**: Prisma plan IDs are mapped to slugs during import

### UsageLogs
- **Key**: Prisma `id` field (UUID)
- **Strategy**: Cannot check without schema change (no prismaId field in Convex)
- **Re-run behavior**: Will create duplicates if table not cleared first
- **Recommendation**: Clear `usageLogs` table before re-running if needed

---

## Usage Instructions

### Prerequisites

1. Ensure Convex is running: `npx convex dev`
2. Ensure `.env.local` contains `NEXT_PUBLIC_CONVEX_URL`
3. Install tsx if not present: `npm install -D tsx`

### Step 1: Dry Run (Recommended)

```bash
npx tsx scripts/runPrismaImport.ts --dry-run
```

**What it does**:
- Reads JSON files
- Validates data
- Logs what would be inserted
- **Writes nothing to database**

**Expected output**:
```
=== PRISMA → CONVEX IMPORT (DRY RUN) ===
--- Importing Plans ---
✅ INSERT: Plan 'pro' (Pro)
✅ INSERT: Plan 'elite' (Elite)
...
Plans: 5 inserted, 0 skipped (5 scanned)
PlanModels: 4 inserted, 0 skipped (4 scanned)
UsageLogs: 10 inserted, 0 skipped (10 scanned)
```

### Step 2: Live Import

```bash
npx tsx scripts/runPrismaImport.ts
```

**What it does**:
- Reads JSON files
- Inserts data into Convex
- Logs results

**Expected output**:
```
=== PRISMA → CONVEX IMPORT (LIVE) ===
--- Importing Plans ---
✅ INSERT: Plan 'pro' (Pro)
...
✅ Import completed successfully!
🎉 Data has been imported to Convex!
```

### Step 3: Verify in Admin UI

1. Navigate to: `http://localhost:3000/admin/models`
2. Verify AI models are displayed
3. Check plan associations
4. Verify usage statistics

### Step 4: Test Re-run (Idempotency Check)

```bash
npx tsx scripts/runPrismaImport.ts
```

**Expected output**:
```
--- Importing Plans ---
⏭️  EXISTS: Plan 'pro' already in database
⏭️  EXISTS: Plan 'elite' already in database
...
Plans: 0 inserted, 5 skipped (5 scanned)
PlanModels: 0 inserted, 4 skipped (4 scanned)
```

**Note**: UsageLogs may show duplicates - this is expected due to schema limitations.

---

## Data Transformations

### Monetary Values
- **Prisma**: Stores as decimal strings (e.g., `"50.00"`)
- **Convex**: Stores as integer cents (e.g., `5000`)
- **Conversion**: `Math.round(parseFloat(value) * 100)`

### Timestamps
- **Prisma**: ISO 8601 strings (e.g., `"2026-01-06 19:50:56.198"`)
- **Convex**: Unix timestamps in milliseconds
- **Conversion**: `new Date(value).getTime()`

### Plan ID Mapping
- **Prisma**: Uses UUIDs for plan IDs (e.g., `"cmk308llq000sbd0khinzje2d"`)
- **Convex**: Uses slugs (e.g., `"max"`)
- **Mapping**: Lookup performed during import by parsing Plan.json

---

## Intentionally Skipped Data

The import will skip records that:

1. **Missing required fields**
   - Plans without `slug` or `name`
   - PlanModels without `planId` or `aiModelId`
   - UsageLogs without `id`, `userId`, or `modelId`

2. **Reference unknown plans**
   - PlanModels referencing plan IDs not found in Plan.json

3. **Already exist** (idempotency)
   - Plans with duplicate slugs
   - PlanModels with duplicate planId+aiModelId combinations

All skips are logged with reasons.

---

## Troubleshooting

### TypeScript Errors in IDE

**Error**: `Property 'importPrismaHelpers' does not exist on type...`

**Cause**: Convex hasn't regenerated API types yet

**Solution**: 
1. Ensure `npx convex dev` is running
2. Wait for Convex to detect new files and regenerate types
3. Errors will resolve automatically (usually within 10-30 seconds)

### Import Script Fails to Connect

**Error**: `NEXT_PUBLIC_CONVEX_URL environment variable not set`

**Solution**: Ensure `.env.local` exists with:
```
NEXT_PUBLIC_CONVEX_URL=https://your-deployment.convex.cloud
```

### No Data Showing in Admin UI

**Check**:
1. Import completed successfully (no errors in log)
2. Convex dev server is running
3. Admin UI is querying correct tables
4. Browser console for errors

---

## Cleanup After Success

Once import is verified and working:

```bash
# Delete import files
rm convex/importPrisma.ts
rm convex/importPrismaHelpers.ts
rm scripts/runPrismaImport.ts
rm PRISMA_IMPORT_README.md
```

**Do NOT delete**:
- `data/prisma-exports/*.json` - Keep as historical reference
- Convex schema files
- Admin UI files

---

## Manual Verification Checklist

- [ ] Dry run completes without errors
- [ ] Live import completes successfully
- [ ] `/admin/models` page shows AI models
- [ ] Plan associations are visible
- [ ] Usage statistics display correctly
- [ ] Re-run creates no duplicate plans
- [ ] Re-run creates no duplicate planModels
- [ ] All 5 plans imported (pro, elite, ultimate, vip, max)
- [ ] All 4 plan-model associations imported

---

## Notes

- This is a **one-time migration**, not a seeding system
- Import is **idempotent** for plans and planModels
- UsageLogs may duplicate on re-run (clear table first if needed)
- All files can be deleted after successful migration
- Prisma JSON files remain as historical reference only
