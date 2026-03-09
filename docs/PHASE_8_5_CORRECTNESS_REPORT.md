# Phase 8.5 — Critical Correctness Report

**Date:** 2026-02-09
**Status:** Complete

---

## 1. upsertUserFromAuth Wiring

### Where it is wired
`app/(locale)/(app)/layout.tsx` — the server-side `AppShellLayout` component.

### Why this location was chosen
This is the **server-side layout** that wraps all authenticated `(app)` routes. It was chosen because:

- It already calls `auth()` from Clerk and has the authenticated session
- It already obtains a Convex token via `session.getToken({ template: "convex" })`
- It already calls `fetchQuery(api.users.getMe)` to fetch user data
- It runs on **every authenticated page load**, guaranteeing coverage
- It is **server-side**, avoiding client-only race conditions
- It is the earliest authenticated boundary before any app content renders

### How it works
1. `getMe` is called first — if the user has a Convex record, it returns with `_id` set
2. If `_id === null`, the user is authenticated in Clerk but has no Convex record
3. In that case, `fetchMutation(api.users.upsertUserFromAuth, ...)` is called with `subject`, `email`, and `name` from the auth identity
4. After upsert, `getMe` is re-fetched to populate the layout with the new user data
5. The entire upsert block is wrapped in try/catch — **fail-open** so the user can still use the app if the upsert fails (it will retry on next page load)

### Idempotency
`upsertUserFromAuth` looks up by `subject` first (primary key), then falls back to `email`. If a record exists, it patches; if not, it inserts. Multiple calls with the same subject are safe.

---

## 2. Email Normalisation & Duplicate Prevention

### What was changed
- `convex/users.ts` → `upsertUserFromAuth` handler now normalises email to lowercase via `args.email?.toLowerCase()` before any lookup or storage
- All downstream operations (email index lookup, patch, insert, admin domain check) use the normalised value

### Uniqueness enforcement
- Primary uniqueness is by `subject` (Clerk auth subject) — this is the first lookup
- Email is a **fallback** lookup only, used for backwards compatibility with records that may not have `subject` set
- New records always store `subject` as the primary key

### Duplicate risk (pre-existing data)
- If duplicate user records already exist in the database (e.g. same person with different casing), **no migration was attempted** in this phase
- **Risk:** A user with `User@Example.com` and `user@example.com` as separate records would not be merged
- **Mitigation:** The normalisation prevents *new* duplicates; existing duplicates should be audited and merged in a future data migration phase

---

## 3. Admin Onboarding Banner Bypass

### What was changed
`app/(locale)/(app)/layout.tsx` — after fetching user data, the `onboardingCompleted` flag is now forced to `true` if the user's role is `ADMIN` or `SUPERADMIN`.

### Implementation
```typescript
const isAdmin = userData.role === "ADMIN" || userData.role === "SUPERADMIN";
onboardingCompleted = isAdmin ? true : (userData.onboardingCompleted ?? false);
```

### Properties
- **Server-derived:** The role comes from the Convex user record, fetched server-side
- **Fail-open:** If the fetch fails, `onboardingCompleted` defaults to `true` (banner hidden)
- **No new UI copy:** No changes to the `OnboardingBanner` component itself

---

## 4. userId Log Truncation

### What was changed
`convex/subscriptions.ts` — all `console.log` and `console.error` calls that previously printed full user-identifying values now truncate to first 8 characters:

| Location | Value truncated |
|---|---|
| `updateSubscriptionFromWebhook` | `user._id`, `stripeCustomerId` |
| `associateStripeCustomer` | `args.userId` (Clerk subject), `stripeCustomerId`, `user._id` |
| `handlePaymentFailed` | `user._id`, `stripeCustomerId` |

### Already safe (no changes needed)
- `lib/error-tracking.ts` → `logError`, `logWarn` already truncate `userId` to 8 chars
- `lib/execution/usage-logger.ts` → `logToolUsage` already truncates `userId` to 8 chars
- `convex/chatAction.ts` → `logAgentError`, `logAgentEvent` already truncate `userId` to 8 chars
- `app/api/chat/route.ts` → all direct `console.warn`/`console.log` calls already truncate inline
- `app/api/plagiarism/route.ts` → all direct `console.log` calls already truncate inline
- `app/api/stripe/webhook/route.ts` → logs field name "userId" not the value; uses `logError` which truncates

### Not changed
- `convex/featureFlags.ts` line 118 logs `user.email` — this is an **admin-only audit log** for feature flag changes, not a userId leak. Documented but not changed.

---

## 5. What Was Explicitly NOT Changed

- **No schema changes** — the `users` table schema is unchanged
- **No UI redesign** — the `OnboardingBanner` component is unchanged
- **No new features** — no new user-facing functionality
- **No data migration** — pre-existing duplicate user records were not merged
- **No Clerk webhook** — the upsert is wired at the layout level, not via a Clerk webhook (webhook would require additional infrastructure and is not needed given the layout boundary)
- **No client-side upsert** — the upsert runs server-side only; `convex-auth-provider.tsx` is empty and was not modified
- **No changes to API routes** — the workspace, project, file, and other stub routes were not modified (they only use `userId` for auth checks, never log it)

---

## 6. Known Accepted Risks

1. **Pre-existing duplicate users:** If the database contains users with the same email but different casing, they remain as separate records. A future data migration should audit and merge these.
2. **Layout-level upsert timing:** The upsert runs on every authenticated page load where the user record is missing. If the user navigates to an API route before loading any page, the Convex record won't exist yet. API routes that use `requireUser` will throw. This is acceptable because all API routes require the app to be loaded first.
3. **Fail-open upsert:** If the upsert mutation fails (e.g. Convex is down), the user can still use the app but won't have a Convex record until the next successful page load. This is intentional — we prefer availability over strict consistency.

---

## Files Modified

| File | Change |
|---|---|
| `app/(locale)/(app)/layout.tsx` | Wired `upsertUserFromAuth` call; added admin banner bypass |
| `convex/users.ts` | Added email normalisation (`toLowerCase()`) in `upsertUserFromAuth` |
| `convex/subscriptions.ts` | Truncated all user-identifying values in log statements |
