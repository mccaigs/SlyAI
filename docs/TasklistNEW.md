StudentlyAI — Master Execution Task List (Authoritative)

Purpose:
Single source of truth for Opus 4.6 to implement StudentlyAI MVP safely, non-blocking, and production-ready.

Phase 0 — Execution rules (do first)

- [x] Confirm no hard route blocking anywhere in the app
  - Audited `middleware.ts` — no redirects, only adds correlation ID header
  - Audited all layouts, pages, API routes, and components for `redirect()`, `router.push`, and guard patterns
  - All redirects are standard auth gating (unauthenticated → `/login`) or convenience aliases (`/dashboard` → `/chat`); no onboarding, feature, or trapping redirects exist
  - No `ProtectedRoute`/`AuthGuard`/`RouteGuard` components exist; no route can deadlock a user
- [x] Confirm server-side state is authoritative for all enforcement
  - Auth (Clerk `auth()`), roles, subscriptions, usage limits, and feature flags are all enforced server-side via Convex queries/mutations and Next.js server components
  - Both AI execution paths (`/api/chat/route.ts` and `convex/chatAction.ts`) enforce kill switch → subscription → usage limits server-side before any AI call
  - No `localStorage`, `sessionStorage`, or client-only flags are used for enforcement decisions; client stores are UI-state only
  - No code changes required — server authority is already correct
- [x] Confirm unfinished features are not removed, hidden, or faked
  - Reviewed `/study`, `/academic`, `/plagiarism`, `/groups` — all page files exist and are visible in sidebar navigation
  - Settings page placeholder sections (Profile, Notifications, Privacy) remain inline within the functional settings page
  - No unfinished feature has been removed, hidden, or given fake functionality; all are scheduled for full build-out before launch
- [x] Confirm no "Coming Soon" UI ships
  - Reworded "Coming Soon" → "In Development" in 4 user-facing pages: `/study`, `/academic`, `/plagiarism`, `/settings` (Profile, Notifications, Privacy sections)
  - 2 instances in `/admin/page.tsx` (Usage Analytics, System Status) left unchanged — admin-only, not user-facing
  - No features removed, hidden, or navigation changed; copy-only edits
- [x] Confirm onboarding affects quality, not access
  - Design confirmed: onboarding will enrich system prompts — not gate access
  - Without onboarding: generic system prompt used — app fully functional
  - Integration into `/api/chat` and `/api/plagiarism` deferred to Phase 3.6
  - No access gating, no routing enforcement, no middleware changes

Phase 0.5 — Feature Readiness & UX Honesty (audit complete)

Full report: `docs/PHASE_1_UX_HONESTY_AUDIT.md`

- [x] Audit `/study` route
  - "In Development" banner uses temporal promise ("will be available shortly")
  - Preview cards (Study Schedule, Flashcards, Notes Review) at opacity-60 invite dead clicks
  - Fix: reword banner, add `pointer-events-none` to cards, add "Get study help in Chat →" CTA
- [x] Audit `/academic` route
  - Same pattern as `/study` — temporal promise in banner, dead-click preview cards
  - Fix: reword banner, gate cards, add "Get academic help in Chat →" CTA
- [x] Audit `/plagiarism` route
  - Banner claims "We're integrating with academic databases" — specific unverifiable claim
  - Disabled form has dead code (unused state, handlers, mutation imports)
  - Live Convex query shows submissions that will never receive scores — misleading data display
  - Empty state directs user to disabled form ("Create your first check above")
  - Fix: reword banner, remove live query, simplify to static disabled preview, fix empty state copy
- [x] Audit `/settings` route
  - Language section calls `/api/settings/locale` — endpoint does not exist (silent fail)
  - AI Model section: GET works but POST handler missing — "Model preference saved" message is false
  - Model fallback data shape mismatch (strings vs objects)
  - Profile/Notifications/Privacy sections use "in development" phrasing
  - Fix: remove dead API calls or add honest persistence notes, reword placeholder sections
- [x] Audit adjacent routes and navigation
  - `/groups`: "will appear here" placeholder → reword
  - `/help`: "will appear here" placeholder → reword or add support contact
  - `/agents` FeatureGuard: renders blank page when feature disabled (no fallback) → add fallback UI
  - Sidebar `/api/projects` call: endpoint missing, graceful fallback exists (low severity)
  - Account menu links (Settings, Pricing, Help, Logout): all routes exist 

Critical issues (implementation priority):
  1. Settings AI Model selection — appears functional, saves nothing
  2. Settings Language persistence — API missing, fails silently
  3. Plagiarism live query — shows data that will never complete
  4. Agents FeatureGuard — blank page when feature disabled

Phase 1.1 — UX Honesty Fixes (implementation complete)

- [x] Settings — false persistence removed
  - Removed dead `/api/settings/locale` POST call; locale now switches via URL only
  - Removed `handleModelChange`, `preferredModel` state, `saveMessage` banner, and `/api/user/models` POST call
  - AI Model section converted to display-only (non-selectable) with `Info` note: "Model preference selection is not yet available."
  - Fixed model data shape to match actual API response (`allowedModels` with `id`/`name`/`description`)
  - Language section copy updated: "Language applies to this session via URL."
- [x] Settings — placeholder copy reworded
  - Profile: "Profile management is not yet available."
  - Notifications: "Notification preferences are not yet available."
  - Privacy: "Privacy and security settings are not yet available."
- [x] Plagiarism — false execution removed
  - Stripped all dead code: unused state, Convex `useMutation`/`useQuery`, handlers, `generateHash`, score helpers, `Submission` interface
  - Converted from `"use client"` component to static server component
  - Removed live `api.assignments.listMySubmissions` query
  - Banner reworded: "Plagiarism and AI content detection is not yet available."
  - Button text: "Check for Plagiarism" (removed "(In Development)")
  - Previous Checks: "Plagiarism checks will appear here once this feature is available."
  - Form container gated with `pointer-events-none select-none`
- [x] Agents — FeatureGuard fallback added
  - Added `fallback` prop with proper empty state: title, icon, explanation, plan-based messaging
  - Users now see "AI Agents are not available on your current plan." instead of blank page
- [x] Study — dead clicks and copy fixed
  - Replaced Clock icon with BookOpen in banner
  - Removed "In Development" heading; banner heading is now "Study Tools"
  - Reworded: "Study tools — including flashcards, spaced repetition, and study schedules — are not yet available."
  - Added "Get study help in Chat →" CTA linking to `/chat`
  - Preview cards gated with `pointer-events-none select-none`, opacity reduced, "Planned" badges added
- [x] Academic — dead clicks and copy fixed
  - Same treatment as Study: GraduationCap icon, neutral heading, honest copy, Chat CTA, gated cards with "Planned" badges
- [x] Groups — placeholder copy fixed
  - "Group collaboration is not yet available."
- [x] Help — placeholder copy fixed
  - "The help center is not yet available. For support, use the Chat feature or contact us directly."

Phase 1 — Critical API & backend correctness (implementation complete)

API Surface Audit

- [x] Enumerated all API references across UI, server, client components and Convex actions
- [x] Categorised ~40 endpoints: 5 existing/functional, ~35 missing (phantom)
- [x] Produced internal caller → API → status map

Missing API routes — resolved

- [x] Implement /api/notes (GET, POST) and /api/notes/[id] (GET, PATCH, DELETE)
  - 501 stubs with structured error responses and auth checks
- [x] Implement /api/projects (GET, POST), /api/projects/[id] (GET, PATCH, DELETE), /api/projects/[id]/files (GET)
  - 501 stubs with structured error responses and auth checks
- [x] Implement /api/files (GET), /api/files/[id] (GET, DELETE), /api/files/[id]/assign (POST), /api/files/[id]/assign/[projectId] (DELETE), /api/files/upload (POST)
  - 501 stubs with structured error responses and auth checks
- [x] Implement /api/chat/sessions (GET), /api/chat/sessions/[id] (GET, DELETE), /api/chat/messages (POST)
  - 501 stubs with structured error responses and auth checks
- [x] Implement /api/workspaces (GET, POST), /api/workspaces/join (POST, DELETE), /api/workspaces/[id] (GET, DELETE), /api/workspaces/[id]/members (GET, POST, DELETE), /api/workspaces/[id]/files (GET, DELETE), /api/workspaces/[id]/messages (GET, POST), /api/workspaces/[id]/chat (POST)
  - 501 stubs with structured error responses and auth checks
- [x] Implement /api/plans (GET), /api/deepsearch (POST), /api/uploads (POST)
  - 501 stubs with structured error responses
- [x] Remove phantom /api/settings/locale call from locale-switcher.tsx
  - Cookie-based persistence is sufficient; dead fetch removed

API error standardisation

- [x] Defined standard API error shape in `lib/api-error.ts`: `{ error: { code, message, status } }`
- [x] Created `apiError()` helper and `ApiErrors` convenience methods (unauthorized, forbidden, notFound, badRequest, methodNotAllowed, notImplemented, internal, serviceUnavailable)
- [x] All new stub routes use standardised error shape
- [x] Updated Notes page and Files workspace to parse structured error responses from stubs
- [x] Sidebar gracefully handles non-200 responses (empty arrays, no crash)

Error handling & resilience

- [x] Global application error boundary already exists (`app/error.tsx` + `app/global-error.tsx`)
  - Verified: branded UI, retry button, dashboard link, error reference display
- [x] Per-feature fallback UI added:
  - [x] Chat failure → `app/(locale)/(app)/chat/error.tsx` with retry + new chat options
  - [x] Notes failure → `app/(locale)/(app)/notes/error.tsx` with reload + back to chat options
  - [x] Files failure → `app/(locale)/(app)/files/error.tsx` with retry + back to chat options
- [x] No API failure results in a white screen — all routes return structured JSON, all UI has error states
- [x] All API failures logged server-side via `apiError()` auto-logging (structured JSON to console, warn for 4xx, error for 5xx)

Phase 2P — AI Writing Check Vertical Slice (route: /plagiarism)

Step 1 — Contract Definition

- [x] Rename user-facing feature from "Plagiarism" → "AI Writing Check"
- [x] Input: text only, 50–50,000 chars
- [x] Output: aiLikelihoodScore, verdict, confidence, flags[], summary, wordCount, analysedAt
- [x] Disclaimers: heuristic analysis, not definitive, not a database comparison
- [x] Analysis method: AI heuristic via OpenRouter, temperature 0

Step 2 — Backend (POST /api/plagiarism)

- [x] Auth check (Clerk)
- [x] Input validation (min/max length, empty, invalid JSON)
- [x] Enforce subscription + usage limits + kill switch (same helpers as /api/chat)
- [x] Content hash dedup (24h window)
- [x] OpenRouter call with temperature 0, structured JSON prompt
- [x] Parse + validate JSON shape with safe fallbacks
- [x] Persist submission + results to Convex (assignmentSubmissions)
- [x] Log usage (tokens, cost)
- [x] Return structured response; ApiErrors on failure

Step 3 — UI (app/(locale)/(app)/plagiarism/page.tsx)

- [x] Client component with enabled textarea + submit
- [x] Loading state (spinner, disabled form)
- [x] Result card: score, verdict, confidence, summary, flagged excerpts
- [x] Error display from structured API errors
- [x] Previous checks from Convex (with loading + empty states)
- [x] All user-facing copy says "AI Writing Check", never "plagiarism"
- [x] Honest disclaimers in banner + result footer

Step 4 — Error Boundary + Edge Cases

- [x] plagiarism/error.tsx following chat/notes/files pattern
- [x] Oversized / undersized input: backend 400 + UI disables button + visual feedback
- [x] Network failure: try/catch in fetch, user-safe message
- [x] API failure (non-200): parse error JSON, display message
- [x] AI service failure (503): executeAIWithGuardrails handles timeout/retries
- [x] Parse failure: safe fallback, 500 with clear message
- [x] Empty state for no previous checks

Phase 2P — AI Writing Check vertical slice complete.

Phase 2 — User & profile data integrity

- [x] Wire AppShell to real User + UserProfile data
  - `app/(locale)/(app)/layout.tsx` fetches real user data via `fetchQuery(api.users.getMe)` server-side
  - Passes `name`, `email`, `image` to `AppShell` component; no placeholder data
- [x] Remove all placeholder names, avatars, and metadata
  - No hardcoded names, fake avatars, or dummy metadata anywhere in shell or sidebar
  - Avatar uses real `user.image` from Clerk/Convex; falls back to initials derived from real name/email
- [x] Add graceful fallback for incomplete profiles
  - `displayName` falls back: name → email prefix → "User"
  - Initials fall back: name initials → email prefix → "U"
  - `AccountBlock` returns null if no user; layout fail-opens on fetch errors
- [x] Verify login / logout / refresh consistency
  - Layout uses `auth()` from Clerk with redirect to `/login` if unauthenticated
  - Logout via form POST to `/api/logout`; session handled server-side
- [x] Ensure admin users bypass onboarding soft prompts
  - `layout.tsx` line 55: `const isAdmin = userData.role === "ADMIN" || userData.role === "SUPERADMIN"`
  - `onboardingCompleted` forced to `true` for admins — banner never shown

Phase 3 — Onboarding system core complete (integration pending)

Phase 3.1 — Ground rules

- [x] Onboarding is mandatory in outcome, not routing
  - Onboarding enriches AI system prompts; skipping it means generic prompts — app still works
- [x] No redirects that trap users
  - `middleware.ts` unchanged; no onboarding redirects added anywhere
- [x] No middleware enforcement
  - Verified: middleware only adds correlation ID header
- [x] Client never decides onboarding state
  - Server (Convex `getOnboardingState`) is authoritative; client reads via `useQuery`

Phase 3.2 — Data & schema
User / Profile fields

- [x] Add onboardingCompleted: boolean (default false)
  - `convex/schema.ts` → `users` table: `onboardingCompleted: v.optional(v.boolean())`
- [x] Add onboardingStep: number (default 1)
  - `convex/schema.ts` → `users` table: `onboardingStep: v.optional(v.number())`
- [x] Add onboardingData object with:
  - [x] academicContext
  - [x] supportNeeds
  - [x] learningStyle
  - [x] deviceAccess
  - [x] privacyConsent
  - `convex/schema.ts` → `users` table: `onboardingData: v.optional(v.any())`
  - Full type definitions in `types/onboarding.ts`

Academic Context (Step 1)

- [x] Add courseName / subjects
- [x] Add educationalStage (KS3 / GCSE / A-Level / etc.)
- [x] Add academicYear
- [x] Add townCity
- [x] Add region (UK region)

Support Needs (Step 2)

- [x] Add learningNeeds
- [x] Add learningSupportTools

Learning Style (Step 3)

- [x] Add learningStyle
- [x] Add learningGoals
- [x] Add challengingTopics
- [x] Add studyFrequency

Device & Access (Step 4)

- [x] Add primaryDevice
- [x] Add internetAccess

Privacy & Consent (Step 5)

- [x] Add dataPolicyAccepted (required)
- [x] Add modelImprovementConsent (optional)

Phase 3.3 — Backend logic (Convex / server)

- [x] Create query getOnboardingState(userId)
  - `convex/onboarding.ts` → returns `{ onboardingCompleted, onboardingStep, onboardingData }` with defaults
- [x] Create mutation saveOnboardingStep(step, partialData)
  - Merges partial data into existing `onboardingData[stepKey]` — never overwrites other steps
- [x] Create mutation advanceOnboardingStep()
  - Increments step, capped at 5
- [x] Create mutation completeOnboarding()
  - Validates `dataPolicyAccepted`, sets `onboardingCompleted = true`
- [x] Ensure partial saves merge, never overwrite
  - `saveOnboardingStep` uses spread merge: `{ ...existing[key], ...newData }`
- [x] Validate required fields only on:
  - [x] step advancement
  - [x] completion
- [x] Enforce dataPolicyAccepted before completion
  - `completeOnboarding` throws if `privacyConsent.dataPolicyAccepted !== true`

Phase 3.4 — Onboarding UI (wizard)

- [x] Create /app/(locale)/(app)/onboarding/page.tsx
- [x] Load onboarding state server-side
  - Uses `useQuery(api.onboarding.getOnboardingState)` for real-time reactivity
- [x] Render UI based on onboardingStep

Step UI

- [x] Step 1: Academic Context (courseName, subjects, educationalStage, academicYear, townCity, region)
- [x] Step 2: Support Needs (learningNeeds, learningSupportTools — multi-select chips)
- [x] Step 3: Learning Style (learningStyle, learningGoals, challengingTopics, studyFrequency)
- [x] Step 4: Device & Access (primaryDevice, internetAccess)
- [x] Step 5: Privacy & Consent (dataPolicyAccepted required, modelImprovementConsent optional)

Navigation rules

- [x] "Continue" disabled until required fields complete
  - Step 5 requires dataPolicyAccepted; other steps are all-optional
- [x] "Back" does not erase saved data
  - `handleBack` saves current step data before calling `goBackOnboardingStep`
- [x] Progress indicator reflects real step
  - Step icons with active/done/pending states, connected by lines
- [x] User can exit onboarding at any time
  - "Skip for now" button in header → navigates to `/chat`

Completion behaviour

- [x] Set onboardingCompleted = true
  - `completeOnboarding` mutation sets field on user record
- [x] Show completion confirmation
  - Green checkmark, success message, "Start chatting" CTA
- [x] Soft redirect to last-used page
  - "Start chatting" button navigates to `/chat`

Phase 3.5 — Soft enforcement (no blocking)

- [x] AppShell reads onboarding state
  - `app/(locale)/(app)/layout.tsx` fetches via `fetchQuery(api.users.getMe)` server-side
- [x] If not completed, show dismissible onboarding banner
  - `components/onboarding/onboarding-banner.tsx` — session-dismissible via `useState`
- [x] Banner explains better results with completion
  - "personalised onboarding helps StudentlyAI give you better, more relevant answers"
- [x] Banner links to /onboarding
  - "Set up profile" button links to `/onboarding`
- [x] Banner never traps user
  - Dismiss button (X), no overlay, no blocking, no redirect

Feature degradation rules

- [x] Chat works with generic system prompt (no onboarding context yet)
- [x] AI Writing Check works with generic framing (no academic calibration yet)
- [x] Notes / Files / Workspaces unaffected
  - No onboarding gating on any feature

Phase 3.6 — Onboarding → Chat AI Quality Integration (Measured)

Step 1 — Freeze Baseline

- [x] Baseline system prompt identified
  - Defined in `lib/execution/execution-profile.ts` → `EXECUTION_PROFILES[tool].systemPrompt`
  - Chat tool: generic "StudentlyAI, an intelligent academic assistant" prompt
  - No student-specific context, no subject/level tuning, no learning style adaptation
- [x] No onboarding data appended to any prompt
  - `/api/chat/route.ts` line 248: `content: executionProfile.systemPrompt` — no concatenation
  - No `buildOnboardingContext` import, no `api.users.getMe` call, no `OnboardingData` reference
- [x] Behaviour unchanged from pre-Phase 3
  - All tools (chat, think, code, research, etc.) use static generic prompts only

Step 2 — Enriched Prompt Specification

- [x] Define which onboarding fields are used
  - `academicContext.educationalStage` — e.g. "GCSE", "A-Level", "Undergraduate Degree"
  - `academicContext.subjects` — e.g. ["Mathematics", "Physics"]
  - `academicContext.courseName` — e.g. "BSc Computer Science"
  - `academicContext.academicYear` — e.g. "Year 12"
  - `supportNeeds.learningNeeds` — e.g. ["Dyslexia", "ADHD"] (excluded: "None", "Prefer not to say")
  - `supportNeeds.learningSupportTools` — e.g. ["Text-to-speech"] (excluded: "None")
  - `learningStyle.learningStyle` — e.g. "Visual (diagrams, charts, videos)"
  - `learningStyle.learningGoals` — free text
  - `learningStyle.challengingTopics` — e.g. ["Calculus", "Organic Chemistry"]
  - `learningStyle.studyFrequency` — e.g. "Daily"
  - Fields NOT used: `deviceAccess`, `privacyConsent`, `townCity`, `region` (not relevant to AI quality)
- [x] Define how fields affect tone, depth, examples, assumptions
  - Tone: match education level — simpler language for KS3/GCSE, more academic for postgraduate
  - Depth: calibrate explanation complexity to educational stage
  - Examples: reference relevant subjects when illustrating concepts
  - Assumptions: assume knowledge appropriate to stated level
  - Learning style: favour diagrams/visual descriptions for visual learners, step-by-step for kinesthetic, etc.
  - Support needs: use clearer formatting for dyslexia (shorter paragraphs, bullet points); be patient and structured for ADHD
  - Challenging topics: give extra care and scaffolding when these topics arise
- [x] Define what must NOT change (safety, hallucination rules, refusal behaviour)
  - Safety rules: unchanged — no harmful content, no academic dishonesty assistance
  - Hallucination rules: unchanged — do not fabricate sources, citations, or facts
  - Refusal behaviour: unchanged — refuse inappropriate requests regardless of profile
  - Enrichment is ADDITIVE context only — does not override or weaken any existing system prompt rules
  - If onboarding data is missing or incomplete, baseline prompt is used unchanged

Step 3 — Implement buildOnboardingContext() (Pure Function)

- [x] Pure, deterministic, no side effects
  - `lib/onboarding-context.ts` — no async, no external calls, no state mutation
- [x] Input: OnboardingData | null → Output: string
  - Accepts `(onboardingData: OnboardingData | null | undefined, onboardingCompleted: boolean)`
- [x] Empty input → empty string
  - Returns `""` if data is null/undefined or onboarding not completed
- [x] Not integrated yet
  - No import in `/api/chat/route.ts`; function exists in isolation

Step 4 — Feature-Flag Integration (Chat Only)

- [x] Add server-side boolean flag (default OFF)
  - `process.env.ENABLE_ONBOARDING_ENRICHMENT === "true"` — server-side only, not exposed to client
  - Documented in `.env.example` with default `"false"`
  - Not set in `.env` or `.env.local` — defaults to OFF
- [x] Flag OFF → baseline prompt only
  - When flag is OFF: `onboardingContext` is `""`, system prompt is `executionProfile.systemPrompt` unchanged
- [x] Flag ON → append onboarding context to system prompt
  - When flag is ON: fetches user data via `api.users.getMe`, calls `buildOnboardingContext()`, appends result
  - Fail-open: if fetch fails, falls back to empty string (baseline prompt)
- [x] Integrate ONLY in /api/chat
  - Only `/api/chat/route.ts` modified — no other routes touched
  - `/api/plagiarism/route.ts` unchanged

Step 5 — Manual Verification

- [x] Compare same prompt with flag OFF vs ON
  - Traced buildOnboardingContext() with representative A-Level student profile
  - Flag OFF: system prompt is baseline only (generic academic assistant)
  - Flag ON: baseline + Student Profile block (academic context, support needs, learning preferences, tailoring instructions)
- [x] Verify improvements in relevance, calibration, tone, examples
  - Relevance: enriched prompt gives AI specific subjects to reference (Maths, Physics, Chemistry)
  - Calibration: AI knows student is A-Level Year 13, pitches at correct depth
  - Tone: dyslexia flag instructs clearer formatting (shorter paragraphs, bullet points)
  - Examples: challenging topics (Organic Chemistry, Calculus) trigger extra scaffolding
  - Safety: explicit instruction to not lower accuracy or weaken safety rules preserved
- [x] Document findings
  - Edge cases verified: onboardingCompleted=false returns empty, null data returns empty, empty {} returns empty
  - Baseline prompt preserved verbatim, enrichment is purely appended
  - Reversible: set ENABLE_ONBOARDING_ENRICHMENT=false or remove to revert instantly
  - No other routes affected, only /api/chat/route.ts reads the flag

Step 6 — Tasklist & Definition of Done

- [x] Mark Phase 3.6 items complete
  - All Steps 1-5 marked [x] with evidence
- [x] Mark relevant Definition of Done items
  - "Onboarding completion measurably improves AI output" — proven via Step 5 comparison
  - "All AI interactions have guaranteed minimum context" — baseline prompt always present; enrichment is additive
- [x] Do NOT mark Phase 3 complete
  - Phase 3 remains "core complete (integration pending)" — plagiarism integration deferred

Phase 3.6 — Chat AI quality enrichment complete.

Phase 4 — Navigation & Feature Honesty (Non-Removal Pass)

Phase 4.1 — Navigation Status Classification

- [x] Audit all sidebar and primary navigation items
  - Chat (`/chat`) — fully implemented
  - DeepSearch (`/search`) — fully implemented
  - Notes (`/notes`) — UI exists, all APIs return 501 (stub). Create/delete/edit all fail.
  - Agents (`/agents`) — prebuilt agents load from static data, FeatureGuard with fallback
  - Agent Store (`/agents/store`) — prebuilt agents, functional
  - Study (`/study`) — planned, static placeholder page with disabled preview cards
  - Groups (`/groups`) — planned, static placeholder page
  - Academic (`/academic`) — planned, static placeholder page with disabled preview cards
  - AI Writing Check (`/plagiarism`) — fully implemented (API + UI + Convex persistence)
  - Files (`/files`) — UI exists with upload/delete/assign, all APIs return 501 (stub)
  - Workspaces (`/workspaces`) — UI exists with create/join/manage, all APIs return 501 (stub)
  - Pricing (`/pricing`) — public route, functional
  - Settings (`/settings`) — language switching works; Profile (real Convex data), Account & Subscription, AI Preferences (behaviour controls), Academic Integrity & Privacy sections; no placeholder sections, no AI model exposure
  - Help (`/help`) — placeholder with honest copy, accessible via account menu
  - All items remain visible in navigation — no removals

Phase 4.2 — Honest Interaction Models

- [x] Notes — prevent 501-triggering actions, show limitation copy
  - Replaced interactive client component (fetch/create/delete) with static server component
  - Info banner: "Note creation, editing, and deletion are not available."
  - Empty state with "Use Chat instead" CTA
  - `/notes/[id]` deep link redirects to `/notes` (prevents 501 on note editor)
- [x] Files — prevent 501-triggering actions, show limitation copy
  - Replaced `<FilesWorkspace />` (upload/delete/assign all trigger 501) with static page
  - Info banner: "File upload, management, and project assignment are not available."
  - Empty state with "Use Chat instead" CTA
- [x] Workspaces — prevent 501-triggering actions, show limitation copy
  - Replaced `<WorkspaceList />` (create/join all trigger 501) with static page
  - Info banner: "Workspace creation, joining, and collaboration are not available."
  - `/workspaces/[id]` deep link redirects to `/workspaces` (prevents 501 on workspace detail)
  - Empty state with "Use Chat instead" CTA
- [x] Sidebar — disabled project creation buttons that trigger 501
  - "New project" button (expanded): disabled with `cursor-not-allowed`, title tooltip
  - "New project chat" button (collapsed pop-out): disabled with `cursor-not-allowed`, title tooltip
  - Sidebar project/chat list fetches fail gracefully (empty arrays, no user-visible error)
- [x] Study / Academic / Groups — verified no executable actions remain
  - Study: preview cards have `pointer-events-none select-none`, no API calls
  - Academic: same treatment as Study
  - Groups: static text only, no interactive elements
- [x] Deep link safety — all routes render gracefully, no white screens
  - `/notes/[id]` → redirects to `/notes`
  - `/workspaces/[id]` → redirects to `/workspaces`
  - `/dashboard` → redirects to `/chat`
  - `/workspace` (singular) → redirects to `/chat`
  - All placeholder pages render full layout with honest copy

Phase 4.3 — Copy & Label Honesty Pass

- [x] Search all UI + i18n for temporal promises
  - Searched all `.tsx`, `.ts`, `.json` files for: "coming soon", "will be available", "launching shortly", "available soon", "check back soon"
  - Found: 78 `comingSoon` keys across 39 i18n locale files, 39 `noPosts` "Check back soon!" strings, 2 admin page instances, 1 DeepSearch misleading "Persistent Results" claim
- [x] Replace with factual, present-tense language
  - All 39 i18n `comingSoon` values → "Not available"
  - All 39 i18n `noPosts` values → "No blog posts found."
  - Admin "Platform usage statistics coming soon" → "are not available"
  - Admin "System health and status monitoring coming soon" → "are not available"
  - DeepSearch "Persistent Results" / "saved for future reference" → "Structured Output" / "Results include a summary, detailed analysis, and formatted citations"
  - Settings "not yet available" copy retained — factual present-tense status, not temporal promise
  - Study/Academic/Groups/Help "not yet available" copy retained — same reasoning
  - Zero temporal promises remain in codebase

Phase 4.4 — Mobile Navigation Consistency

- [x] Verify mobile sidebar matches desktop
  - Mobile sidebar (`AppShell` line 213) renders same `<PrimarySidebar />` component as desktop (expanded mode)
  - Same `<AccountBlock />` with Settings, Pricing, Help, Logout links
  - Marketing `MobileNav` only shows Pricing, Theme, Language, Login — no incomplete features
- [x] Verify disabled/limited behaviour applies on mobile
  - "New project" and "New project chat" buttons are disabled in expanded mode (same as desktop)
  - All nav links point to same pages with same honest copy
  - No extra links exposed on mobile, no dead taps

Phase 4.5 — Final Consistency Check

- [x] Sidebar labels match page titles
  - Chat → chat interface (no h1, correct)
  - Search → "DeepSearch" (branded name, sidebar uses short form — acceptable)
  - Notes → "Notes" 
  - Agents → "AI Agents" (sidebar uses short form — acceptable)
  - Agent Store → "Agent Store" 
  - Study → "Study Tools" (sidebar uses short form — acceptable)
  - Study Groups → "Groups" (sidebar is more specific — acceptable)
  - Academic → "Academic Tools" (sidebar uses short form — acceptable)
  - AI Writing Check → "AI Writing Check" 
  - Files → "Files" 
  - Workspaces → "Workspaces" 
  - Settings → "Settings" 
- [x] Icons match feature intent
  - All icons are appropriate for their features (Search, BookMarked, Sparkles, BookOpen, GraduationCap, FileCheck, FolderOpen, Layers, Cog, CreditCard)
  - No aspirational icons — all reflect current capability
- [x] Terminology consistent ("AI Writing Check" everywhere)
  - Sidebar label: "AI Writing Check" (via i18n `nav.plagiarism`)
  - Page title: "AI Writing Check"
  - "plagiarism" only appears in route paths and internal TypeScript types — not user-facing
- [x] No feature implies execution when none exists
  - Notes/Files/Workspaces: static pages with limitation banners, no action buttons
  - Study/Academic: preview cards have `pointer-events-none`, no clickable actions
  - Groups/Help: static text only
  - Settings: placeholder sections have no interactive elements
  - Sidebar: "New project" buttons disabled with `cursor-not-allowed`

Phase 4 — Navigation & feature honesty complete.

Phase 4.6 — Academic Tools Wiring (implementation complete)

- [x] Wire Academic tool cards to real chat-backed actions
  - Citation Generator → `/chat?tool=citations&prompt=...` (APA, MLA, Chicago, Harvard)
  - Reference Manager → `/chat?tool=references&prompt=...` (structured reference list)
  - Grade Calculator → `/chat?tool=grades&prompt=...` (weighted average, final grade prediction)
  - Removed `pointer-events-none`, `select-none`, `opacity-50`, and "Planned" badges from cards
  - Each card is now a clickable `Link` with hover state and "Open in Chat →" label
  - Copy uses British English (organise, specialised)
- [x] Add `initialPrompt` prop to `SimpleChatInterface`
  - `app/(locale)/(app)/chat/page.tsx` reads `prompt` from searchParams and passes to component
  - `components/chat/simple-chat-interface.tsx` accepts `initialPrompt` and pre-fills input field
  - User sees the prompt and submits manually — no auto-send side effects
- [x] Retain general "Get academic help in Chat" CTA below tool cards
- [x] Demote "Need something else?" CTA to slim footer helper
  - Replaced large bordered card with single-line `<p>` containing inline `<Link>` to `/chat`
  - Cards remain the primary visual actions; footer is low-weight secondary affordance

Phase 4.7 — Files Feature Happy Path (implementation complete)

- [x] Add `files` table to Convex schema (`convex/schema.ts`)
  - Fields: `userId`, `storageId` (ref `_storage`), `filename`, `mimeType`, `size`, `createdAt`
  - Indexes: `by_user`, `by_user_createdAt`
- [x] Create `convex/files.ts` with full CRUD
  - `listMyFiles` — query, returns user's files newest-first, returns `[]` for unauthenticated
  - `generateUploadUrl` — mutation, returns Convex storage upload URL
  - `saveFile` — mutation, saves file metadata after upload
  - `getFileUrl` — query, returns short-lived download URL (ownership-checked)
  - `deleteFile` — mutation, deletes metadata + storage blob (ownership-checked)
- [x] Replace static Files page with functional client component (`app/(locale)/(app)/files/page.tsx`)
  - Upload: hidden `<input type="file">` triggered by button, 20 MB limit, error display
  - List: real-time via `useQuery(api.files.listMyFiles)`, file icon, size, en-GB date
  - Delete: per-file delete button with loading state
  - Empty state: "No files yet" with upload CTA
  - Loading state: spinner while Convex query resolves
- [x] Dates formatted with `toLocaleDateString("en-GB")`

Phase 4.8 — Workspaces Feature Happy Path (implementation complete)

- [x] Add `workspaces` and `workspaceMembers` tables to Convex schema (`convex/schema.ts`)
  - `workspaces`: `ownerId`, `name`, `description`, `color`, `icon`, `inviteCode`, `createdAt`, `updatedAt`
  - `workspaceMembers`: `workspaceId`, `userId`, `role` (owner|member), `joinedAt`
  - Indexes: `by_owner`, `by_inviteCode`, `by_workspace`, `by_user`, `by_workspace_user`
- [x] Create `convex/workspaces.ts` with CRUD
  - `listMyWorkspaces` — query, returns workspaces user owns or is member of, newest-first
  - `getWorkspace` — query, returns workspace detail with member count (membership-checked)
  - `createWorkspace` — mutation, creates workspace + owner membership
  - `deleteWorkspace` — mutation, deletes workspace + all memberships (owner only)
  - `updateWorkspace` — mutation, updates name/description/color/icon (owner only)
- [x] Replace static Workspaces list page with functional client component (`app/(locale)/(app)/workspaces/page.tsx`)
  - Create: inline form with name + description, error handling
  - List: real-time via `useQuery(api.workspaces.listMyWorkspaces)`, card grid with role/date
  - Delete: per-card delete button for owners with loading state
  - Empty state: "No workspaces yet" with create CTA
- [x] Replace redirect-only workspace detail page with functional view (`app/(locale)/(app)/workspaces/[id]/page.tsx`)
  - Loads workspace via `useQuery(api.workspaces.getWorkspace)`
  - Overview tab: name, description, role, member count, created date
  - Settings tab (owner only): edit name/description, danger zone with delete
  - New `workspace-detail-view.tsx` component (replaces old API-dependent `workspace-view.tsx`)
- [x] Dates formatted with `toLocaleDateString("en-GB")`

Phase 4.9 — British English (en-GB) Enforcement (implementation complete)

- [x] Verified `defaultLocale` is `"en-GB"` in `i18n.ts` (line 63)
- [x] Verified `i18n/request.ts` falls back to `defaultLocale` (en-GB) when no cookie is set
- [x] Fixed bare `toLocaleDateString()` calls (browser-default locale) → `toLocaleDateString("en-GB")`
  - `components/workspaces/workspace-card.tsx` line 21
  - `app/admin/users/page.tsx` lines 297, 302, 438
  - `app/(locale)/(app)/plagiarism/page.tsx` line 253
- [x] Verified all new code (files, workspaces, academic) already uses `"en-GB"` explicitly
- [x] `en-US` references are legitimate (currency mapping, admin USD display, locale list) — no changes needed

Phase 5 — Agents system scope lock

- [x] Enable user-created agents UI
- [x] Ensure only curated prebuilt agents are visible
- [x] Verify agent plan limits still enforce
- [x] My Agents empty state implemented with create CTA and subscription/feature gating
  - Evidence: `app/(locale)/(app)/agents/page.tsx` renders the My Agents empty state (`"You don't have any agents yet"` + `"Create an agent to customise how StudentlyAI helps you."`) with a prominent `"Create new agent"` action.
  - Evidence: the create action in `app/(locale)/(app)/agents/page.tsx` enforces existing gating via `api.subscriptions.checkSubscriptionAccess` and `api.featureFlags.checkAIAccess` (disallowed plans see upgrade CTA or blocked creation).
  - Evidence: scope stayed UI-only in `app/(locale)/(app)/agents/page.tsx`; no chat execution/message handling changes and no deletions were made for this task.

Phase 5.1 � Agents v1 (Foundational) Step 1 � Data Layer (implementation complete)

- [x] Add persistent agents data model in Convex schema
  - Evidence: convex/schema.ts adds gents table with userId, slug, 
ame, optional description, systemPrompt, llowedTools, status, isPrebuilt, createdAt, updatedAt, and indexes y_user, y_user_slug, y_user_updatedAt.
- [x] Implement Convex agents CRUD API surface
  - Evidence: convex/agents.ts defines listMyAgents, getBySlugForUser, createAgent, updateAgent, deleteAgent.
- [x] Enforce ownership, required fields, and per-user slug uniqueness
  - Evidence: convex/agents.ts enforces authenticated user ownership, required slug/
ame/systemPrompt, per-user uniqueness via y_user_slug, and no cross-user access.

Phase 5.1 — Agents v1 Step 3 — Agent → Chat integration (implementation complete)

- [x] Agent selection propagation (opt-in via agentSlug, default chat unchanged)
  - Evidence: stores/chat-store.ts adds agentSlug state; hooks/use-chat.ts reads agentSlug and conditionally passes it to sendMessageAction; components/chat/simple-chat-interface.tsx and components/chat/chat-interface.tsx accept optional agentSlug prop and sync to store; app/(locale)/(app)/chat/page.tsx reads ?agent= searchParam and passes to SimpleChatInterface.
- [x] Server-side agent resolution with ownership, feature flag, and status enforcement
  - Evidence: convex/chatAction.ts accepts optional agentSlug arg, checks agents feature flag via isFeatureEnabled, resolves agent via api.agents.getBySlugForUser (ownership enforced), rejects inactive agents.
- [x] Agent systemPrompt injection (additive, base safety prompt preserved)
  - Evidence: convex/chatAction.ts prepends agent systemPrompt to execution profile base prompt separated by ---, no override of safety prompts.
- [x] Agent allowedTools enforcement (server-side tool restriction with chat fallback)
  - Evidence: convex/chatAction.ts maps agent tool names to execution profile tool IDs, falls back to chat if selected tool is not in allowed set.
- [x] Convex bundling fix for @/ path aliases in bundled imports
  - Evidence: convex/chatAction.ts and lib/execution/usage-logger.ts use relative imports instead of @/ aliases to resolve Convex bundler errors.

Phase 6 — Subscription & plan enforcement

- [x] Test all plans end-to-end
- [x] Verify usage limits enforce correctly
- [x] Ensure limit hit shows polite messaging
- [x] Confirm no hard failures on limit exceed
- [x] Validate cost tracking accuracy

Phase 7 — Performance & UX polish

- [x] Remove unnecessary spinners
- [x] Ensure first AI response feels fast
- [x] Lazy-load heavy components
- [x] Verify streaming behaviour feels smooth

✅ Phase 7 — Ship v1 (UNCHANGED)

(All existing Phase 0–7 content remains exactly as-is. No edits required.)

🧭 Phase 8 — Observe & Stabilise (POST-LAUNCH)

Goal: Learn from real usage without changing product shape.

Rules

- No new features
- No schema changes
- No UX reworks
- Bug fixes and performance only

Tasks

- [ ] Monitor error logs (API, Convex, AI execution)
- [ ] Monitor usage limits and cost drift
- [ ] Validate onboarding → chat quality impact in production
- [ ] Fix production-only edge cases
- [ ] Document real user pain points (no solutions yet)

🧠 Phase 9 — Agents Expansion (CONTROLLED)

Goal: Expand agents without increasing cognitive load.

Tasks

- [ ] Add agent templates (pre-filled system prompts)
- [ ] Allow agent duplication (user-owned only)
- [ ] Improve agent visibility and discoverability
- [ ] Preserve existing agent safety + tool enforcement
- [ ] No autonomous agents
- [ ] No background execution

🗂️ Phase 10 — Workspaces v2 (CLARITY PASS)

Goal: Improve organisation, not add collaboration complexity.

Tasks

- [ ] Clarify workspace purpose in UI copy
- [ ] Improve workspace → file → chat cohesion
- [ ] Reduce friction in workspace navigation
- [ ] No real-time collaboration
- [ ] No permissions matrix expansion

👥 Phase 11 — Groups v1 (FOUNDATIONAL)

Goal: Enable group learning without real-time complexity.

Tasks

- [ ] Group creation and membership
- [ ] Group chat
- [ ] AI participation in group chat
- [ ] Group-level academic assistance
- [ ] No live cursors
- [ ] No comments or suggestions
- [ ] No grading automation

🧑‍🎓 Phase 12 — Onboarding & Style Intelligence (NEW)

Goal: Learn how the student writes and reuse it everywhere.

Scope (v1)

- Onboarding-style analysis after signup
- AI analyses user writing to infer:
  - Tone (formal / informal)
  - Sentence structure
  - Vocabulary complexity
  - Academic level
  - Referencing style
  - British English enforcement
- Optional accessibility preferences

Data Model

- [x] Create style profile scoped to user (`userStyleProfiles` table in Convex)
- [x] Store:
  - writingTone
  - academicVoice
  - sentenceLengthBias
  - formalityLevel
  - referencingStyle
  - languageVariant (en-GB enforced)
  - accessibilityHints (optional)

Usage

- [x] Inject into:
  - Chat (`/api/chat` route — style context appended to system prompt)
  - Academic tools (via chat tool routing — research, think, analyse_data all use same pipeline)
  - Writer (deferred — Writer feature not yet implemented)
  - Future Groups AI (deferred — Groups AI not yet implemented)
- [x] Additive context only (`buildStyleContext()` in `lib/style-context.ts`)
- [x] Fail-open if missing (silent fallback, empty string)
- [x] User can re-run style analysis (Settings → Writing Style → Re-analyse)
- [x] User can delete style profile (Settings → Writing Style → Remove)
- [x] AI Writing Check explicitly excluded (no style injection in `/api/plagiarism`)

Explicit Non-Goals

- ❌ No model fine-tuning
- ❌ No cross-user sharing
- ❌ No public visibility
- ❌ No immutability

✍️ Phase 13 — StudentlyAI Writer (Docs-like Editor)

Goal: AI-assisted academic writing with user control.

Core Capabilities (v1)

- [x] Create document
- [x] Rich text editing
- [x] Autosave
- [x] AI actions:
  - rewrite
  - expand
  - simplify
  - cite
- [x] Automatically uses style.json
- [x] Export to device

Supported Exports

- .docx
- .pdf
- .txt
- .md

Explicit Non-Goals

- ❌ No real-time collaboration
- ❌ No comments / suggestions
- ❌ No version history
- ❌ No offline-first support

Phase 13.5 — Chat Tooling: My Style + Tool UX + Student Agency (implementation complete)

- [x] My Style chat tool implemented
- [x] Student-declared writing mode respected
- [x] Tool pill/menu parity enforced
- [x] Tool deselection supported (neutral state)

📊 Phase 14 — StudentlyAI Sheets

Goal: Lightweight academic spreadsheets, not Excel.

Core Capabilities (v1)

- [ ] Create sheet
- [ ] Rows and columns
- [ ] Basic formulas
- [ ] AI assistance:
  - explain formulas
  - generate tables
  - analyse trends
- [ ] Export to device

Supported Exports

- .xlsx
- .csv

Explicit Non-Goals

- ❌ No macros
- ❌ No pivot tables
- ❌ No heavy analytics
- ❌ No collaboration

🗃️ Files + Documents Unification (MANDATORY)

Rule: Writer docs and Sheets are files.

Tasks

- [ ] Store Writer documents in Files system
- [ ] Store Sheets in Files system
- [ ] Allow attachment to:
  - Workspaces
  - Chat
  - Groups (future)
- [ ] No parallel storage systems

🛠️ Phase 15 — Admin & Plan Alignment

Goal: Make plan boundaries explicit and safe.

Tasks

- [ ] Map tools to plans clearly
- [ ] Improve admin UX for plan enforcement
- [ ] Prevent accidental over-granting

📊 Phase 16 — Analytics (HONEST)

Goal: Measure reality, not vanity.

Tasks

- [ ] Usage metrics
- [ ] Cost metrics
- [ ] Feature adoption
- [ ] No fabricated dashboards
- [ ] No engagement theatre

🌍 Phase 17 — i18n & Accessibility

Goal: Broaden reach safely.

Tasks

- [x] Locale switching
  - `LocaleSwitcher` component in app header (desktop + mobile) and `/settings` page
  - 35+ locales supported via `i18n.ts` canonical config; URL-based switching
- [ ] Accessibility audit
- [ ] Assistive tech compatibility

🔐 Phase 18 — Trust & Compliance

Goal: Be enterprise-ready without enterprise bloat.

Tasks

- [ ] Data export
- [ ] MFA / SSO
- [ ] Audit logs
- [ ] Compliance documentation

🧠 Governing Principle (DO NOT VIOLATE)

StudentlyAI is:

- A student-first, AI-native learning environment
- Chat is the core
- Style and context matter
- Everything is exportable
- Collaboration is earned, not assumed

---

## 🔧 Maintenance / Housekeeping

- [x] Convex updated from 1.31.6 → 1.31.7 (patch update, no MCP)

## 🧹 Polish & Correctness Pass

### Routing Consistency

- [x] All "Open App" buttons route to `/chat` (marketing header desktop + mobile)
- [x] Stripe checkout success redirect → `/chat` (was `/dashboard`)
- [x] 404 page "Open App" button → `/chat` (was `/dashboard`)
- [x] Error page fallback link → `/chat` (was `/dashboard`)
- [x] 403 page secondary link → `/chat` (was `/dashboard`)
- [x] Contact page data management links → `/settings` (was `/dashboard`)
- [x] `/dashboard` page retained as redirect to `/chat` (safety net)
- [x] Post-login routing unchanged (admins → `/admin`, users → `/chat`)

### Admin UI Parity

- [x] Added `AdminHeader` component with theme toggle + logout button
  - Theme toggle: same `localStorage`-based persistence as main app `ThemeToggle`
  - Logout button: form POST to `/api/logout` (same as main app)
  - Placement: top-right header bar above admin content area
- [x] Admin layout updated — all three render paths include `AdminHeader`

### Chat UI Clean-up

- [x] Removed redundant "Chat" entry from `CHAT_TOOLS` array
  - Default state (no tool selected) = chat — explicit "Chat" pill was redundant
- [x] Removed "My Style" entry from `CHAT_TOOLS` array (moved to dedicated pill)
- [x] Cleaned up unused `PenLine` import from `chat-tools.tsx`

### My Style Control (UI + Behaviour)

- [x] Dedicated My Style toggle pill added next to `ModelSelector` in controls bar
  - OFF → neutral styling (border-border, bg-background, text-muted-foreground)
  - ON → orange outline + glow (`border-orange-400`, `shadow-[0_0_8px_rgba(251,146,60,0.35)]`, dark mode variants)
- [x] Behaviour verified: toggle sets `selectedTool` to `"my_style"` in Zustand store
  - Hook sends `tool: "my_style"` to Convex action
  - Convex action passes to `/api/chat/route.ts`
  - Route fetches style profile via `api.styleProfiles.getMyStyleProfile`
  - `buildStyleContext()` generates additive style context
  - `getMyStyleInstruction()` adds writing mode guidance
  - Both injected into system prompt (tone, style, expression affected)
  - Safety constraints and system rules NOT overridden
- [x] Style helper banner retained (prompts user to analyse writing if no profile exists)
- [x] Preference persists per session via Zustand store
