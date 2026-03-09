# Phase 1: Feature Readiness & UX Honesty Audit

**Date:** 2026-02-06
**Scope:** `/study`, `/academic`, `/plagiarism`, `/settings`
**Additional coverage:** `/groups`, sidebar navigation, account menu API references

---

## 1. `/study` Route

**File:** `app/(locale)/(app)/study/page.tsx`

### Findings

1. **"In Development" banner with Clock icon** — Large centered notice states tools "are being built and will be available shortly." The phrase "will be available shortly" is a temporal promise that violates UX honesty constraints.

2. **Three preview cards (Study Schedule, Flashcards, Notes Review)** — Rendered at `opacity-60` with descriptive copy implying these are real features. No disabled state, no interaction, but the cards look like they *should* be clickable. This is a misleading affordance — users will attempt to click them and experience a dead click.

3. **Comment `{/* Preview of what's coming */}`** — Internal only, but reinforces that this section is speculative UI.

### Recommended Fixes

| # | Element | Fix Type | Exact Copy |
|---|---------|----------|------------|
| 1 | "In Development" heading | Reword to neutral status | **"Study Tools"** (keep as page heading only; remove the separate "In Development" h2 entirely) |
| 1 | Banner body text | Replace temporal promise | **"Study tools — including flashcards, spaced repetition, and study schedules — are not yet available. Use Chat to get study help now."** |
| 2 | Preview cards | Add `pointer-events-none` and `select-none`; add a subtle "Planned" badge top-right of each card | Badge text: **"Planned"** |
| 2 | Preview cards | Add a visible link/button below the banner | **"Get study help in Chat →"** linking to `/chat` |

### Implementation Notes
- The banner should keep its visual container but drop the Clock icon (implies waiting/timing). Replace with `BookOpen` already imported.
- Cards should remain visible (per constraint: do not remove routes or hide pages) but must not invite clicks.
- The redirect CTA to `/chat` provides a working alternative.

---

## 2. `/academic` Route

**File:** `app/(locale)/(app)/academic/page.tsx`

### Findings

1. **"In Development" banner** — Same pattern as `/study`. Body text: "are being built and will be available shortly" — temporal promise.

2. **Three preview cards (Citation Generator, Reference Manager, Grade Calculator)** — Same `opacity-60` pattern. Dead clicks. No interactive affordance gating.

3. **Structural duplicate** — This page is nearly identical to `/study` in layout and problems.

### Recommended Fixes

| # | Element | Fix Type | Exact Copy |
|---|---------|----------|------------|
| 1 | "In Development" heading | Remove separate h2 | (Page heading "Academic Tools" is sufficient) |
| 1 | Banner body text | Replace | **"Academic tools — including citation generators, reference managers, and grade calculators — are not yet available. Use Chat for academic assistance now."** |
| 2 | Preview cards | `pointer-events-none`, `select-none`, "Planned" badge | Badge: **"Planned"** |
| 2 | Below banner | Add working alternative CTA | **"Get academic help in Chat →"** linking to `/chat` |

### Implementation Notes
- Replace Clock icon with `GraduationCap` (already imported).
- Same card treatment as `/study`.

---

## 3. `/plagiarism` Route

**File:** `app/(locale)/(app)/plagiarism/page.tsx`

### Findings

1. **"In Development" banner** — Body text: "Advanced plagiarism detection with AI content analysis is being built. We're integrating with academic databases to provide comprehensive checks." Two issues:
   - "is being built" — temporal/progress language
   - "We're integrating with academic databases" — implies active backend work in progress, which is a specific claim about implementation status

2. **Disabled submission form (textarea + button)** — The form is correctly disabled (`disabled` attribute on textarea and button, `opacity-50` on container, `cursor-not-allowed`). However:
   - The textarea still has `onChange` wired up (`setText`), which is dead code since the input is disabled
   - The word counter below the textarea still renders and updates (shows "0 words") — this is cosmetically fine but slightly misleading alongside a disabled form
   - Button text says **"Check for Plagiarism (In Development)"** — contains "In Development" inline

3. **"Previous Checks" section** — Queries `api.assignments.listMySubmissions` via Convex. This is a **live query** against a real backend table. If a user somehow has submissions (e.g., from testing), they'll see them with score displays showing "-" for plagiarism and AI scores. The scores will never populate because no analysis backend exists. This creates a **misleading data display** — submissions appear to be "pending" indefinitely.

4. **Empty state copy** — "No submissions yet. Create your first check above." — Directs user to a disabled form. Contradictory instruction.

5. **Unused imports and dead code** — `useState` for `isSubmitting`, `error`, `success`, `text`; `useMutation` for `createSubmission`; `handleSubmit` function; `generateHash` function — all wired up but unreachable due to disabled UI. Not a UX issue but a code honesty issue.

### Recommended Fixes

| # | Element | Fix Type | Exact Copy |
|---|---------|----------|------------|
| 1 | Banner body text | Replace | **"Plagiarism and AI content detection is not yet available. Results from this tool will require integration with academic databases."** |
| 2 | Button text | Reword | **"Check for Plagiarism"** (remove "(In Development)"; the disabled state + banner communicate status) |
| 3 | Previous Checks section | Hide entirely OR replace with static messaging | If keeping: **"Previous checks will appear here once plagiarism detection is available."** |
| 4 | Empty state copy | Replace | **"Plagiarism checks will appear here once this feature is available."** |
| 5 | Dead code | Remove unused state, mutation import, handler functions | Simplify to static page with disabled form shell |

### Implementation Notes
- The Convex query `api.assignments.listMySubmissions` should be removed from this page until the analysis backend exists. Showing submissions without scores is worse than showing nothing.
- Keep the disabled form as a visual preview of the interface shape, but strip all functional wiring.
- Replace Clock/FileCheck icon in banner with a simple info icon or keep FileCheck.

---

## 4. `/settings` Route

**File:** `app/(locale)/(app)/settings/page.tsx`

### Findings

1. **Language section** — Functional. Calls `handleLocaleChange` which POSTs to `/api/settings/locale`. **This API endpoint does not exist** (`app/api/settings/` directory is missing entirely). The locale change will:
   - Silently fail (caught by `catch` block, shows "Failed to update language")
   - Still attempt `router.push` with new locale path, which may partially work via next-intl URL routing
   - Net effect: locale may change in URL but preference is never persisted server-side

2. **AI Model section** — Fetches from `GET /api/user/models`. This endpoint exists and returns a hardcoded list of 4 models (Claude 3.5 Sonnet, Gemini 1.5 Pro, GPT-4o, Llama 3.1 70B). However:
   - `handleModelChange` POSTs to `POST /api/user/models` — **no POST handler exists** in the route file (only GET is defined). The preference save will silently fail, briefly showing "Model preference saved" before the error is swallowed.
   - The fallback models in the `catch` block (`["gpt-4o", "gpt-4o-mini", "claude-3-sonnet"]`) don't match the actual API response format (API returns objects with `id`/`name`/`description`, but the fallback is plain strings). If the GET ever fails, the UI will render raw strings instead of model names.
   - `preferredModel` state initializes to `""` — no model appears "Selected" on load, even though a default exists server-side.

3. **Profile section** — Single line: "Profile management is in development." No interactive elements. Honest but uses "in development" language.

4. **Notifications section** — Single line: "Notification preferences are in development." Same issue.

5. **Privacy & Security section** — Single line: "Privacy settings are in development." Same issue.

### Recommended Fixes

| # | Element | Fix Type | Exact Copy |
|---|---------|----------|------------|
| 1 | Language section | Add inline note about persistence | Below the locale grid: **"Language selection applies to this session. Persistent language preferences require account setup."** — OR — remove the `/api/settings/locale` call entirely and rely solely on URL-based locale switching (which already works via next-intl) |
| 2a | AI Model section heading | Add limited-functionality note | Below "Choose your preferred AI model": **"Model selection is available for reference. Preference saving is not yet active — the system automatically selects the best model for each request."** |
| 2b | Model buttons | Change to display-only (non-selectable) OR keep selectable with honest feedback | If keeping interactive: on click, show **"Model preference noted. Automatic model selection is active for all requests."** |
| 2c | Fallback models | Fix to match API shape or remove fallback | (Code fix — not copy) |
| 3 | Profile section copy | Reword | **"Profile management is not yet available."** |
| 4 | Notifications section copy | Reword | **"Notification preferences are not yet available."** |
| 5 | Privacy section copy | Reword | **"Privacy and security settings are not yet available."** |

### Implementation Notes
- The locale switcher in the header (`LocaleSwitcher` component) likely handles URL-based switching independently. The settings page locale section may be redundant — verify whether `LocaleSwitcher` already provides full functionality.
- The model selection UI creates the strongest misleading affordance on this page: it looks fully functional, accepts clicks, shows "Selected" state, and displays a success message — but nothing persists.
- Profile/Notifications/Privacy sections are low-risk: they're clearly static text with no interactive elements. The only fix needed is copy adjustment.

---

## 5. Additional Findings (Adjacent Routes)

### `/groups` (child of `/study` in sidebar)

**File:** `app/(locale)/(app)/groups/page.tsx`

- **Copy:** "Groups workspace will appear here" — placeholder language implying future appearance.
- **Fix:** Replace with **"Group collaboration is not yet available."**

### `/help` (linked from account menu)

**File:** `app/(locale)/(app)/help/page.tsx`

- **Copy:** "Help center will appear here" — same placeholder pattern.
- **Fix:** Replace with **"The help center is not yet available. For support, contact us at [support email/link]."** (or remove the link from the account menu if no support channel exists)

### Account Menu (AppShell)

**File:** `components/shell/app-shell.tsx`

- **Logout form** posts to `/api/logout` — this endpoint exists and works (redirects to `/sign-out`). ✅
- **Settings link** → `/settings` — page exists. ✅
- **Pricing link** → `/pricing` — page exists under `(locale)/(public)/pricing/`. ✅
- **Help link** → `/help` — page exists but is a placeholder (see above). ⚠️

### Sidebar Navigation

**File:** `components/sidebar/primary-sidebar.tsx`

- All sidebar links point to existing routes. No broken links. ✅
- `/projects` API call (`fetch("/api/projects")`) — **no `/api/projects` route exists**. This will 404 silently, resulting in an empty projects list. The sidebar gracefully handles this (empty array fallback). Low severity but worth noting for Phase 1 backend tasks.
- `/api/chat/sessions?standalone=true&limit=10` — needs verification that this endpoint exists.

### FeatureGuard Component

**File:** `components/ui/feature-guard.tsx`

- Used on `/agents` page with `feature="agents_enabled"`. If the feature flag is `false`, the entire agents page renders **nothing** (no fallback provided). This means a user navigating to `/agents` sees a blank page. This is a **silent dead end**.
- **Fix:** Add a fallback to the `FeatureGuard` usage on the agents page: **"AI Agents are not available on your current plan."** or similar.

---

## Summary of Issues by Severity

### Critical (Dead clicks / Misleading affordances)
1. **Settings → AI Model selection** — Appears fully functional, saves nothing
2. **Settings → Language persistence** — API endpoint missing, fails silently
3. **Plagiarism → Previous Checks** — Live query shows data that will never complete
4. **Agents → FeatureGuard** — Renders blank page when feature disabled (no fallback)

### High (Misleading copy)
5. **Study/Academic/Plagiarism** — "In Development" banners with temporal promises
6. **Plagiarism** — Empty state directs user to disabled form
7. **Groups** — "will appear here" placeholder
8. **Help** — "will appear here" placeholder

### Medium (Cosmetic / Minor dishonesty)
9. **Study/Academic** — Preview cards invite clicks but are non-interactive
10. **Settings** — Profile/Notifications/Privacy use "in development" phrasing
11. **Plagiarism** — Dead code (unused state, handlers) increases maintenance burden

### Low (Backend references — noted for Phase 1 backend tasks)
12. **Sidebar** — `/api/projects` endpoint missing (graceful fallback exists)
13. **Settings** — Model fallback data shape mismatch

---

## Recommended Implementation Order

1. **Settings AI Model section** — Highest user-facing deception risk. Either disable selection or add honest messaging.
2. **Settings Language section** — Remove dead API call or add honest persistence note.
3. **Plagiarism page** — Remove live query, simplify to static disabled preview, fix copy.
4. **Agents FeatureGuard** — Add fallback UI.
5. **Study + Academic pages** — Reword banners, gate preview cards, add Chat redirect CTAs.
6. **Groups + Help pages** — Copy fixes (quick wins).
7. **Settings placeholder sections** — Copy fixes (quick wins).

---

Phase 1 UX honesty audit complete — ready for implementation.
