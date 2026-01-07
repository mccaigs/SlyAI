# Prisma Client Regeneration Required

## Status: ⚠️ PENDING

The Prisma schema has been updated but the client could not be regenerated due to a Windows file lock.

## Issue

When the Next.js dev server is running, it holds a lock on `node_modules/.prisma/client/query_engine-windows.dll.node`, preventing `npx prisma generate` from completing.

## Current Workarounds in Place

The following temporary workarounds have been applied to keep the admin panel functional:

### 1. Explicit ID Generation (`lib/id-utils.ts`)

All `adminAuditLog.create` and `apiProvider.create` calls now use `generateId()` instead of relying on `@default(cuid())`.

**Files affected:**
- `lib/id-utils.ts` (new utility file)
- `app/api/admin/providers/route.ts`
- `app/api/admin/providers/[id]/route.ts`
- `app/api/admin/users/route.ts`
- `app/api/admin/subscriptions/route.ts`
- `app/api/admin/grant-access/route.ts`
- `app/api/admin/plans/[id]/route.ts`

### 2. Explicit updatedAt Generation

`apiProvider.create` uses `generateTimestamp()` instead of relying on `@updatedAt`.

### 3. API Key Field Disabled

The `apiKey` field is commented out in `app/api/admin/providers/route.ts` until the client is regenerated.

## Resolution Steps

Run these commands in order:

```powershell
# 1. Stop the dev server (Ctrl+C in the terminal)

# 2. Regenerate Prisma client
npx prisma generate

# 3. Verify generation succeeded
# Should see: "✔ Generated Prisma Client"

# 4. Restart the dev server
npm run dev
```

## Post-Regeneration Cleanup

After successful regeneration, the workarounds can be removed:

### 1. Remove explicit IDs from audit log creates

Search for `// WORKAROUND: Remove after Prisma regeneration` and remove those lines.

### 2. Enable API Key saving

In `app/api/admin/providers/route.ts`, uncomment:
```typescript
// apiKey: body.apiKey?.trim() || null,
```

### 3. Optionally delete `lib/id-utils.ts`

If no longer needed.

## Schema Changes Made

| Model | Change |
|-------|--------|
| `AdminAuditLog` | Added `@default(cuid())` to id |
| `ApiProvider` | Added `@default(cuid())` to id, `@updatedAt` to updatedAt, new `apiKey` field |
| `InstitutionDomain` | Added `@default(cuid())` to id, `@updatedAt` to updatedAt |
| `Plan` | Added `@default(cuid())` to id, `@updatedAt` to updatedAt |
| `UsageLog` | Added `@default(cuid())` to id |

## Verification After Fix

1. Navigate to `/admin/providers/new`
2. Create a new provider with an API key
3. Verify it appears in the list
4. Edit the provider and verify the "API Key Configured" indicator shows
5. Check browser console for any errors
