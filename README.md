# StudentlyAI

dev
A Next.js + Prisma application for AI-powered student tools.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Set up environment variables:
   - Copy `.env.example` to `.env`
   - Fill in `DATABASE_URL`, `NEXTAUTH_SECRET`, etc.

## Database Management

- Generate Prisma client: `npx prisma generate`
- Run migrations: `npx prisma migrate dev`
- **Seed initial admin user:**
  ```bash
  ADMIN_PASSWORD="your_password" npm run db:seed
  ```
  This creates/updates the user `david@mccaigs.ai` with the `ADMIN` role.

StudentlyAI is a privacy-first, AI-powered study platform built for students using **British English and grammar by default**.

It’s designed as a long-term platform, not a toy app — modular, extensible, and built to scale across multiple student-focused brands.

---

## ✨ Core principles

- British English & UK academic context
- Privacy-first by design
- Modular architecture (easy to extend and clone)
- Students remain in control of outputs
- Built for real coursework, not shortcuts

---

## 🧱 Tech stack

- **Next.js** (App Router)
- **TypeScript**
- **Tailwind CSS**
- **ShadCN UI**
- **Prisma**
- **pnpm**
- Middleware & i18n built-in

---

## 📁 Project structure (high level)

app/ → Next.js app router
components/ → Reusable UI components
hooks/ → Custom React hooks
lib/ → Core utilities & helpers
prisma/ → Prisma schema & migrations
providers/ → Context providers
stores/ → State management
i18n/ → Internationalisation (UK-first)
docs/ → Internal documentation


---

## 🔐 Environment variables

Environment variables are **never committed**.

Create a local `.env` using the example file:

```bash
cp .env.example .env
🚧 Development status

This project is under active development.

Features are built on dev

main is kept stable and deployable

Pull requests are required to merge into main

🧬 Multi-brand ready

StudentlyAI is intended to act as a base platform for related student brands (e.g. StudentsAI, PupilsAI).

Brand-specific logic is designed to sit on top of shared core functionality.

📄 Licence

Private repository. All rights reserved.


That README:
- explains *what it is*
- explains *how it’s built*
- explains *how to work with it*
- doesn’t overpromise
- won’t embarrass you later

Once saved:

```powershell
git add README.md
git commit -m "Add initial README"
git push

2️⃣ CI setup (simple, fast, correct)

We’ll add a basic GitHub Actions workflow that:

runs on PRs + pushes

installs with pnpm

checks build only (no deploy)

Create this file:
.github/workflows/ci.yml


Paste this in:

name: CI

on:
  push:
    branches: [main, dev]
  pull_request:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm

      - name: Setup pnpm
        uses: pnpm/action-setup@v3
        with:
          version: 9

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Build
        run: pnpm build


This gives you:

instant feedback if something breaks

confidence before merging to main

a base you can extend later (lint, tests, etc.)

Commit it:

git add .github/workflows/ci.yml
git commit -m "Add CI build workflow"
git push
main
