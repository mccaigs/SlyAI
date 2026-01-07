# StudentlyAI – Final Tasklist for Antigravity

This document represents the **final, locked task list** for StudentlyAI.
StudentlyAI is the **core SaaS template** that all future platforms will clone from.
Scope discipline is critical: *build this once, build it properly, then clone.*

---

## 1. Studently / StudentsAI Platform (Core Template)

### Goal

Create a production‑ready, cloneable SaaS for students that combines writing, research, AI assistance, and content management with strict cost control and auditability.

---

## 2. Product Tasks

### Core UX

* Finalise core UX for:

  * Docs
  * Notes
  * Audio
  * Clips (screenshots / snippets)
* Consistent navigation and layout across all tools

### Editor & Intelligence

* Google Docs–style editor MVP
* Writing‑style learning agent (user‑specific tone & structure)
* Citation & research assistant
* Perplexity‑style answer engine (search + synthesis)

### Storage

* Personal student drive

  * Local device storage
  * Cloud sync
  * Clear separation of user data per tenant

### Admin

* Admin panel for:

  * Users
  * Subscriptions
  * AI models
* Subscription tier enforcement:

  * Basic
  * Standard
  * Pro

---

## 3. Frontend Content (Public)

### Pricing

* Public pricing page
* Clear plan comparison
* Intent‑based copy (who each plan is for)
* Wired directly to live subscription plans

### Blog

* Blog system for SEO & thought leadership
* Hosted on a **separate domain or subdomain**:

  * `blog.studently.ai` **or** `studentlyai.blog`
* CMS‑driven (MDX or headless)
* Cross‑linking:

  * Blog → pricing
  * Blog → product features
* No runtime dependency on the core app

---

## 4. Tech Tasks

### Core Stack

* Migrate to **Next.js 16+**
* TypeScript strict cleanup
* Supabase + Prisma schema finalisation

### AI Architecture

* Model routing layer:

  * Input → agent → model
* Support multiple models behind a single interface
* On‑device + cloud hybrid inference

### Security & Cost

* Encryption at rest
* Encryption in transit
* Usage metering per user

---

## 5. Launch Tasks

* Landing page final copy
* Pricing page live and tested
* Waitlist → paid conversion flow
* Early‑bird pricing logic
* Referral system

---

## 6. Pre‑Launch Hard Requirements (Non‑Negotiable)

These **must** be completed before launch.

### Cost & Safety

* **Hard per‑tenant AI spend caps**

  * Strict monthly limits
  * Graceful failure modes (clear UX messaging)
  * No silent overruns

### Feature Control

* **Proper feature flags**

  * Environment‑aware (dev / staging / prod)
  * Tenant‑aware (plan, cohort, pilot users)
  * Kill switches for risky features

### Observability & Reliability

* **Latency monitoring (P95 / P99)**

  * Track real user experience
  * Alert on drift or spikes

* **Retries + circuit breakers for external services**

  * AI providers
  * Payments
  * Search / embeddings
  * Timeouts, exponential backoff, safe fallbacks

* **End‑to‑end request correlation IDs**

  * Trace requests across:

    * Web
    * Background jobs
    * External APIs
  * Essential for async and agent‑based flows

---

## 7. Operating Rules

* No feature creep beyond this document
* Anything new must justify itself against cloning value
* Stability > novelty
* Cost visibility at all times

---

**This tasklist is the execution contract.**
Once this ships cleanly, everything else becomes a clone, not a rewrite.
