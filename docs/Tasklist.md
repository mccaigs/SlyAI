# StudentlyAI Task List

## Phase 1 — Foundation
- [x] Initialize Next.js (App Router) + TypeScript project
- [x] Configure Tailwind CSS + ShadCN UI + Framer Motion
- [x] Set up linting, formatting, commit hooks
- [x] Add Zustand + React Query/SWR providers
- [x] Create `/lib` helpers (NextAuth, Prisma, AI utils)
- [x] Prepare `.env.example` with NextAuth, Neon, Stripe, OpenAI, DeepSeek keys

## Phase 2 — Auth & Data Layer
- [x] Wire NextAuth (email/password, verification flow)
- [x] Implement institution domain validation (regex + domain table)
- [x] Build register/login pages + server actions
- [x] Define Prisma schema (User, Profile, ChatSession, ChatMessage, Agent, Group, GroupMessage, Subscription, SearchCredits)
- [x] Generate initial migration + Neon connection
- [ ] Optional: Supabase profile sync triggers if still used

## Phase 3 — UI Shell & Navigation
- [x] Implement pop-out sidebar (Framer Motion, ShadCN)
- [x] Add sections: Chat, DeepSearch, Notes, Agents, Files, Groups, Workspaces, Study Mode, Academic Tools, Agent Store, File Indexing, Pricing, Settings
- [x] Create top header with user menu, theme toggle
- [x] Configure responsive layout + dark/light theme styling
- [x] Implement ChatGPT-style unified AppShell with collapsible sidebar
- [x] Add account block with dropdown menu (Manage account, Upgrade plan, Help, Log out)
- [x] Make entire app fully responsive (mobile, tablet, desktop, ultrawide)
- [x] Eliminate horizontal overflow across all pages

## Phase 4 — Homepage Chat Experience
- [x] Build hero ("Welcome to StudentlyAI") with large input
- [x] Add mode toggles (DeepSearch, Think, Study)
- [x] Implement quick actions (Research, Brainstorm, Analyse Data, Create Images, Code)
- [x] Add mobile "More actions" popover for quick actions on small screens
- [x] Implement personalized authenticated hero with time-based greeting
- [x] Connect slash command trigger + Zustand store
- [x] Integrate React Query data fetch for suggestions/history

## Phase 5 — Chat & DeepSearch
- [x] Create ChatSession + ChatMessage UI (streaming bubbles, avatars)
- [ ] Implement Supabase realtime subscription per session
- [x] Add R1 “Thinking Process” collapsible panel
- [x] Build Sources/DeepSearch panel with citations
- [x] Implement `/api/chat` streaming (OpenAI GPT-5.1/o3-mini)
- [x] Implement `/api/search` DeepSearch endpoint with provider orchestration
- [x] Add file upload component (images, PDFs, audio) -> Supabase storage

## Phase 6 — Slash Commands & Agents
- [x] Build slash menu component with categories, keyboard nav
- [x] Create Agent CRUD pages (My Agents)
- [x] Implement Agent Store grid with filters + detail modals
- [x] Support “Add to My Agents” action + server route
- [x] Wire agent prompts/models into chat composer

## Phase 7 — Groups & Audio
- [x] Implement groups list + detail page
- [x] Build right-side group drawer with member list + settings
- [ ] Add real-time group chat + typing indicators
- [ ] Integrate audio recording + transcription upload
- [ ] Create live voice room UI state + Supabase channel wiring

## Phase 8 — Workspace & Files
- [x] Create placeholder tool pages for all routes (/chat, /search, /notes, /agents, /files, /groups, /workspaces, /study, /academic, /indexing, /pricing, /settings, /help, /agents/store)
- [x] Remove legacy workspace folder UI, redirect /workspace to /chat
- [ ] Implement folders/projects CRUD (drag, rename, delete)
- [ ] Add search/filter for chats and projects
- [x] Persist layout + folder state via Prisma
- [ ] Build file viewer previews (images, PDFs, audio waveforms)

## Phase 9 — Payments & Guards
- [x] Integrate Stripe checkout + customer portal
- [x] Create pricing page with plan comparison table
- [x] Implement Free (restricted), Basic (£9/mo), Pro (£19/mo), Elite (£29/mo), VIP (£39/mo), MAX (£49/mo) plans
- [x] Add rate-limiting middleware + search credit tracking
- [x] Build subscription guard hooks for API routes
- [x] Handle Stripe webhooks + Prisma subscription updates

## Phase 10 — Deployment & Docs
- [ ] Write README with setup + migration instructions
- [ ] Provide Prisma + Neon migration scripts
- [ ] Document environment variables + secrets rotation
- [ ] Add Vercel + Supabase deployment notes
- [ ] Run production build + testing checklist

## Phase 11 — First-Party Admin Dashboard
> **Core Requirements**: Build a reusable first-party admin dashboard using Next.js, TypeScript, Tailwind, shadcn/ui, Supabase, and Stripe.

### 1. Global Admin Shell
- [x] `/admin` route group with admin-only access (role-based, DB enforced)
- [x] Sidebar layout inspired by Cursor IDE
- [x] Brand selector dropdown (StudentlyAI / PupilsAI / TeachersAI)
- [x] Dark mode support

### 2. Dashboard (Graphs & KPIs)
- [x] Real-time Metrics: MRR, Active subscriptions, New vs cancelled subs
- [x] Visualizations: Revenue by plan/brand, Monthly growth chart (Recharts)
- [x] Data sources: Stripe API + Internal subscription table

### 3. Plan & Feature Management
- [x] DB-stored plans (Name, Price ID, Monthly price)
- [x] JSON-based Limits: Deep searches, File uploads, Context length, Agent access
- [x] Feature flags (on/off per plan) with instant application

### 4. User Management
- [x] User search & Subscription status view
- [x] Actions: Suspend/ban, Grant temporary access, Override limits, Cancel subscription

### 5. Subscription Management
- [x] List all subscriptions with status (active, past_due, cancelled)
- [ ] Filter by Plan tier and Brand association

### 6. API & Cost Controls
- [x] Provider management (Toggle on/off, Rotate keys)
- [x] Cost ceilings & Emergency kill-switch

### 7. Audit & Safety
- [x] Full immutable audit log of all admin actions (Who changed what and when)

## Phase 12 — Security, Privacy & Compliance
(Required for any consumer SaaS)
- [ ] Secure credential storage
- [ ] GDPR delete/export data
- [ ] Rate limiting across all endpoints
- [ ] Privacy / cookie consent
- [ ] Logging of policy acceptance

## Phase 13 — AI Platform Reliability Layer
(The hidden engine behind the app)
- [x] Provider fallback routing
- [ ] System prompt versioning
- [x] Centralised AI wrapper
- [ ] Cached responses for cost efficiency
- [ ] Embeddings job queue
- [ ] Streaming proxy tuning

## Phase 14 — Realtime & Collaboration
(For your Groups, Shared Workspaces, Notes)
- [ ] Live updates
- [ ] Typing indicators
- [ ] Presence
- [ ] Shared cursors (optional)
- [ ] Realtime group chat
- [ ] Still B2C-compliant — no organisation logic required.

## Phase 15 — Mobile Experience (Optional but High ROI)
(Not a full app, but mobile-first UX polish)
- [ ] Voice input
- [ ] Mobile bottom nav
- [ ] Faster rendering
- [ ] Offline notes (optional)

## Phase 16 — Growth, Onboarding & Retention
(The engine of a profitable B2C SaaS)
- [x] Build multi-step onboarding flow with Prisma-backed user profile
- [x] Save ASN/SEND flags and learning preferences
- [x] Redirect new users to onboarding before /chat
- [x] Implement personalised first-chat suggestions
- [x] Add accessibility settings (dyslexia mode, simplified language, high contrast, etc.)
- [x] Implement plagiarism detection tool
- [x] Integrate onboarding data into chat UX
- [x] Implement localisation system (next-intl) with 9 English locales
- [x] Add language selector dropdown in header
- [x] Create translation files with UK/US spelling variants
- [x] Auto-detect locale from browser/user profile
- [x] Remove school-level options (GCSE, KS3) - reserved for PupilsAI
- [x] AI-generated study plans
- [ ] Weekly recap emails
- [ ] Referral system
- [ ] Shareable content


StudentlyAI — 2-Week Execution Checklist (Revised: Non-Blocking Onboarding)
Core Principle (This Replaces “Blocking”)

Onboarding is mandatory in outcome, not in routing.

That means:

❌ No hard redirects that trap users

❌ No “you can’t use the app” walls

✅ Server remains source of truth

✅ App nudges, degrades, and prioritises onboarding instead of blocking

This is how real production systems stay alive.

🔁 How Enforcement Works (High-Level)

Instead of blocking routes:

Users can reach /chat, /agents, etc.

But:

AI responses are context-light

Features soft-disable progressively

UI continuously guides user back to onboarding

Completion unlocks full-quality experience, not access itself

🧭 Onboarding Track — Corrected & Safe
Phase 0 — Ground Rules (Updated)

 Onboarding is required for full-quality AI, not app access

 No routes are hard-blocked or redirected

 Server-side state remains source of truth

 Client reads onboarding state, never decides it

✅ Outcome: No broken flows, no infinite redirects, no dead ends

🗓️ Week 1 — Foundations Without Breakage
Day 1 — APIs + Onboarding Strategy Lock

 Implement /api/notes

 Implement /api/projects (or refactor UI calls)

 Remove phantom endpoint references

Onboarding decisions (locked):

 No hard route blocking

 No middleware redirects

 No “must complete before use” walls

✅ Outcome: App cannot lock users out accidentally

Day 2 — Data & Schema (Same as Before, Still Correct)

No change here — your schema design is solid.

 onboardingCompleted: boolean

 onboardingStep: number

 onboardingData sections:

academicContext

supportNeeds

learningStyle

deviceAccess

privacyConsent

All step fields remain exactly as you specified.

✅ Outcome: AI can be contextual even if onboarding is partial

Day 3 — Backend Logic (Non-Blocking Enforcement)

 getOnboardingState(userId)

 saveOnboardingStep(step, partialData)

 advanceOnboardingStep()

 completeOnboarding()

Important changes:

 Partial saves accumulate (never overwrite)

 Missing required fields do not block API usage

 Validation only applies when:

advancing steps

marking onboarding complete

✅ Outcome: Users can abandon, resume, or drip-feed onboarding safely

Day 4 — Routing & Soft Enforcement (Critical Change)
❌ What we do NOT do

No (app)/layout.tsx redirects

No forced /onboarding

No middleware traps

✅ What we DO instead

 AppShell reads onboarding state

 If !onboardingCompleted:

Show persistent but dismissible onboarding banner

Highlight “Complete setup to improve results”

 Clicking banner → /onboarding

Feature soft-degradation examples:

Chat works, but:

Uses generic system prompt

No subject / level tuning

DeepSearch:

Fewer citations

Generic framing

Agents:

Prebuilt only (already planned)

✅ Outcome: App always works, but onboarding is clearly valuable

🧙 Onboarding UI (Wizard — Still Valid)
Route & Structure

 /app/(locale)/(app)/onboarding/page.tsx

 Server-load onboarding state

 Render step by onboardingStep

Navigation Rules (Updated)

 “Continue” disabled until step requirements met

 “Back” never erases saved data

 Progress indicator reflects real step

 Users can exit onboarding at any time

Final Step

 Require dataPolicyAccepted

 Set onboardingCompleted = true

 Show confirmation (“You’re all set”)

 Soft redirect to last-used page (not hard /chat)

✅ Outcome: Completion feels like a reward, not a prison release

🧹 Cleanup & Safety (Unchanged, Still Important)

 Remove/refactor unused onboarding types

 Ensure no other route creates implicit user context

 Log onboarding completion event

 Optional dev-only override flag

 README note: Onboarding enhances AI quality

🔁 Backfill & Edge Cases (Adjusted)

 Existing users with incomplete onboarding:

Not blocked

Shown onboarding banner on next login

 Deep links always load

 Refresh never loses progress

 Mobile UX verified end-to-end

✅ Updated Definition of “Done” (Production-Safe)

✅ A user can always use the app

✅ Completing onboarding measurably improves AI

✅ Consent & accessibility data always exist eventually

✅ No client-only flags control enforcement

✅ No route can deadlock a user