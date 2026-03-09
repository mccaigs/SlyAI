# Phase 9 — Agents Expansion Report

**Date:** 2026-02-09
**Status:** Complete

---

## 1. What Was Added

### Agent Templates (Task 9.1)

- **`convex/agents.ts` → `createFromTemplate` mutation** — creates a user-owned agent from a prebuilt template
  - Accepts `slug`, `name`, `description`, `systemPrompt`, `allowedTools` from the client
  - Generates a unique slug per user (appends `-1`, `-2`, etc. if the base slug is taken)
  - Sets `isPrebuilt: false` — the created agent is fully user-owned and editable
  - Requires authentication via `requireCurrentUser`
- **`app/(locale)/(app)/agents/store/page.tsx`** — added "Use Template" button on each template card
  - Clicking "Use Template" calls `createFromTemplate` to copy the template into the user's agents
  - Shows loading spinner during creation, checkmark on success
  - Templates remain in the store and can be used multiple times (each use creates a new unique copy)

### Agent Duplication (Task 9.2)

- **`convex/agents.ts` → `duplicateAgent` mutation** — duplicates an existing user-owned agent
  - Verifies ownership (`source.userId !== user._id` → throws)
  - Generates a unique slug: `{original}-copy`, then `{original}-copy-2`, etc.
  - Names the copy `{Original Name} (Copy)`
  - Sets `isPrebuilt: false`, `status: "active"`
  - The duplicate is fully independent and editable
- **`app/(locale)/(app)/agents/page.tsx`** — added "Duplicate" button on each agent card
  - Shows loading spinner during duplication, checkmark on success
  - Duplicated agent appears immediately in the list (Convex reactivity)

### Agent Visibility & Discovery (Task 9.3)

- **Improved empty state** on My Agents page:
  - Explains what agents are: "custom AI assistants with their own personality, instructions, and tools"
  - Explains how to get started: "Create one from scratch or browse the Agent Store for ready-made templates"
  - Added "Browse the Agent Store" link with Store icon below the CTA buttons
- **Sidebar navigation** — already had "My Agents" and "Agent Store" sub-links under the Agents section (no changes needed)

---

## 2. What Was Intentionally NOT Added

- **No agent sharing** — agents remain private to the user who created them
- **No agent marketplace** — no user-to-user agent publishing or discovery
- **No agent versioning** — no history of changes to an agent
- **No agent import/export** — no JSON/file-based agent transfer
- **No agent analytics** — no usage counts or popularity metrics on user agents
- **No new tools** — no new `AgentTool` types were added
- **No schema changes** — the `agents` table schema is unchanged
- **No chat behaviour changes** — chat routing, execution profiles, and tool enforcement are untouched
- **No autonomous execution** — agents still only run when explicitly selected by the user in chat

---

## 3. Safety Guarantees Preserved

| Guarantee | Status | How |
|---|---|---|
| **Authentication required** | ✅ | Both new mutations call `requireCurrentUser(ctx)` |
| **Ownership enforcement** | ✅ | `duplicateAgent` checks `source.userId !== user._id` |
| **Feature flags** | ✅ | Agents page wrapped in `<FeatureGuard feature="agents_enabled">` |
| **Plan gating** | ✅ | Agents page checks `subscriptionAccess` and `featureAccess` |
| **allowedTools enforcement** | ✅ | `createFromTemplate` uses `normalizeTools`; `duplicateAgent` copies source tools |
| **No autonomous execution** | ✅ | Agents only invoked via explicit `?agent=slug` in chat URL |
| **No background execution** | ✅ | No cron jobs, scheduled tasks, or webhooks trigger agents |
| **Additive prompt behaviour** | ✅ | Agent system prompts prepended to execution profile, not replacing |
| **Tool restrictions** | ✅ | `chatAction.ts` enforces `agentAllowedTools` — empty defaults to `["chat"]` |
| **isPrebuilt: false** | ✅ | Both mutations mark created agents as user-owned |

---

## 4. Known Limitations

1. **No cross-user duplication** — users can only duplicate their own agents. There is no mechanism to duplicate another user's agent.
2. **Template data is client-side** — `PREBUILT_AGENTS` is defined in `lib/agents/prebuilt-agents.ts` and loaded client-side. If a template is updated in code, existing user copies are not affected (by design — they are independent).
3. **No slug collision protection across users** — slugs are unique per user, not globally. Two users can have agents with the same slug. This is intentional and correct.
4. **No undo for duplication** — once duplicated, the copy must be manually deleted if unwanted.

---

## Files Modified

| File | Change |
|---|---|
| `convex/agents.ts` | Added `duplicateAgent` and `createFromTemplate` mutations |
| `app/(locale)/(app)/agents/page.tsx` | Added duplicate button, improved empty state with agent explanation and Store link |
| `app/(locale)/(app)/agents/store/page.tsx` | Added "Use Template" button with `createFromTemplate` integration |
