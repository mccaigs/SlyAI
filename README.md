# StudentlyAI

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
