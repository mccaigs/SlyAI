# StudentlyAI Product Definition Report

## 1. Vision & Value Proposition
StudentlyAI is a modern, student-focused AI workspace combining conversational AI, custom agents, group collaboration, audio chat, and advanced search in a single SaaS platform. The experience mirrors ChatGPT while adding multi-tenant organization support, academic tooling, and compliance-ready integrations so universities can safely roll out AI assistance at scale.

## 2. Primary Objectives
1. Deliver a bright, student-friendly interface that feels familiar to ChatGPT users while surfacing academic utilities (folders, projects, citations, study modes).
2. Provide real-time, multi-modal collaboration (text, audio, files) with group chat and live voice rooms backed by Supabase real-time channels.
3. Offer configurable AI agent workflows, slash commands, DeepSearch, and structured sources to support coursework, research, and team projects.
4. Enforce subscription tiers, institutional email verification, and rate-limiting to balance cost controls with performant AI access.

## 3. Stakeholders & Users
- **Students:** Need a safe, university-approved AI companion for research, brainstorming, study guidance, and collaboration.
- **Professors & TAs:** Require tools to monitor group progress, share prompts/agents, and ensure academic integrity.
- **University IT/Admin:** Demand compliance (UK GDPR), domain-gated access, billing oversight, and deployment clarity.
- **Product / Engineering:** Build on Next.js + Supabase + Prisma with scalable Neon/Postgres + Edge APIs.

## 4. User Personas & Scenarios
| Persona | Key Goals | Representative Scenarios |
| --- | --- | --- |
| Undergraduate Researcher | Organize sources, run DeepSearch, cite references | Launch “Research” quick action, drag files into folder, view sources pane, export notes |
| Study Group Coordinator | Create group chat with audio room and shared agents | Start group workspace, invite peers via institution email, toggle audio mode, pin agent |
| Teaching Assistant | Monitor multiple project folders, share official agents | Duplicate institution-approved agent into “My Agents”, broadcast updates via group drawer |
| University Admin | Enforce access and monitor usage | Configure institution domain list, review subscription usage, audit rate-limit hits |

## 5. Experience Requirements
### 5.1 UI/UX
- Layout mirrors design references in `designs/` directory: airy, rounded, white/bright palette, soft greys, modern iconography.
- Collapsible pop-out sidebar (Framer Motion transitions) with sections: New Chat, Search Chats, Folders, Projects, Groups, Tools, Agents, My Agents, Settings.
- Homepage hero: “Welcome to StudentlyAI” headline, large chat/search input, mode toggles (DeepSearch, Think, Draft, Study, Compare, Cite), quick action cards (Research, Brainstorm, Analyse Data, Create Images, Code).
- Slash command autocomplete triggered by `/`, organised by categories and keyboard navigation.
- Right-drawer group chat with member list, audio toggle, live indicators.
- Agent Store grid with filters, “Add to My Agents” CTA, detail modals.

### 5.2 Functional
1. **Authentication & Access Control**
   - Supabase email/password auth.
   - University domain whitelist & regex validation.
   - Email verification & password reset.
   - JWT session bridging to Next.js Server Components.
2. **Chat System**
   - Real-time chat via Supabase channels.
   - Edge streaming responses from `/api/chat`.
   - Sources panel for DeepSearch, R1 “Thinking Process” collapsible region.
   - File uploads (images, PDFs, audio) stored in Supabase buckets.
3. **Agents & Slash Commands**
   - Create/edit agents: system prompts, rules, model selection (GPT-5.1, o3-mini-high, DeepSeek R1, GPT-Image-1).
   - My Agents library + Agent Store feed.
   - Slash menu to invoke actions, change mode, insert agent instructions.
4. **Group Collaboration**
   - Group chat page + right drawer in chats.
   - Real-time multi-user messaging + audio room.
   - Member management & typing indicators.
5. **Voice & Audio**
   - Microphone input, record/transcribe flows.
   - Audio message bubbles and live voice room status.
6. **Workspace & Organization**
   - Folders/projects CRUD with drag-to-organize and auto-save.
   - Search chats/projects, filter by tags.
7. **Search & Deep Mode**
   - `/api/search` hitting DeepSearch providers, returning citations, summarised insights, and linking sources.
8. **Payments & Plans**
   - Stripe subscriptions with Free (5 searches/day), Pro (£15/mo), Unlimited (£35/mo).
   - Usage guard middleware for rate limiting and plan enforcement.

## 6. Data & Integrations
- **Frontend:** Next.js App Router, TypeScript, Tailwind CSS, ShadCN UI, Framer Motion, Zustand, React Query/SWR.
- **Backend:** Prisma ORM connected to Neon PostgreSQL for core models (User, Profile, Folder, ChatSession, ChatMessage, Agent, Group, GroupMessage, Subscription, SearchCredits).
- **Supabase:** Auth, real-time messaging channels, storage buckets, optional Postgres triggers for profile sync.
- **AI Providers:** OpenAI GPT-5.1/o3-mini-high, GPT-Image-1, DeepSeek R1 via `lib/ai.ts` abstractions.
- **Payments:** Stripe integration via `/api/stripe`, with webhooks and subscription guards.
- **Deployment:** Vercel for frontend + Edge APIs, Neon for database, Supabase Cloud for auth/storage.

## 7. Non-Functional Requirements
- Edge-compatible streaming endpoints and middleware.
- UK GDPR compliance: data minimization, encrypted storage, institutional access controls.
- Observability hooks (structured logging, analytics events) for chat usage and agent adoption.
- Accessibility: keyboard navigability, ARIA labels for slash menu and drawers, color contrast.
- Performance: Lazy-load heavy panels (Agent Store, audio modules), cache search/agent results via React Query.

## 8. Risks & Mitigations
| Risk | Impact | Mitigation |
| --- | --- | --- |
| Multi-provider AI latency | Slow responses degrade UX | Parallel streaming, provider failover, caching frequently used prompts |
| Supabase + Neon schema drift | Data mismatches | Prisma migrations tracked, Supabase triggers limited to auth/profile sync |
| Institutional compliance | Blocked deployments | Domain verification, configurable data retention, documented GDPR controls |
| Audio streaming complexity | Feature delays | Phase rollout: start with record/upload, then live voice room leveraging Supabase Realtime |
| Rate-limit bypass | Cost overruns | Middleware enforcement per user + plan, logging anomalies |

## 9. Milestones & Deliverables
1. **Foundation:** Next.js project scaffold, Tailwind/ShadCN, Supabase auth wiring, Prisma schema + Neon migration.
2. **Core UX:** Sidebar, homepage chat, slash commands, quick actions, Zustand state.
3. **Realtime Chat & Agents:** Supabase messaging, streaming AI responses, agent CRUD + store.
4. **Group & Audio:** Group drawer, multi-user chat, audio recording/transcription, voice rooms.
5. **Workspace & Files:** Folder/project management, drag interactions, Supabase storage uploads.
6. **Payments & Deployment:** Stripe plans, middleware guards, .env template, README + deployment notes for Vercel/Neon/Supabase.

## 10. Success Metrics
- Activation rate: % of verified students creating first chat or agent within 24h.
- Collaboration adoption: number of active group chats per institution per week.
- DeepSearch engagement: average searches per Pro user vs cap.
- Subscription conversion: Free to Pro upgrade ratio per institution.
- Performance KPIs: Median chat response < 2.5s, audio transcription turnaround < 5s.
