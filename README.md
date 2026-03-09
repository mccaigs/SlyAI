# SlyAI

**An enterprise-grade AI-powered student platform with multi-tenancy, advanced billing, and referral systems.**

SlyAI is a privacy-first, production-ready SaaS platform built for students using **British English and grammar by default**. It features sophisticated credit-based billing, anti-cheat referral systems, multi-language support, and a comprehensive admin dashboard.

---

## Key Features

### Student Tools
- **AI Chat Interface** - Multi-model chat with streaming responses, file attachments, and tool integration
- **Deep Search** - Advanced research capabilities with source tracking
- **Writer Suite** - Document creation with style profiles and AI assistance
- **Notes System** - Collaborative note-taking with workspace support
- **Plagiarism Detection** - Academic integrity checking
- **Presentations & Spreadsheets** - Full productivity suite

### Billing & Credits
- **Credit-based System** - Flexible usage tracking with model-specific costs
- **Stripe Integration** - Subscription management (Pro, Elite, Ultimate plans)
- **Credit Top-ups** - One-time credit purchases (£2-£20 packages)
- **Multi-currency Support** - GBP pricing with international expansion ready
- **Usage Enforcement** - Real-time preflight checks and quota management

### Referral System
- **Anti-cheat Layer** - Device fingerprinting, IP tracking, velocity limits
- **Pending Credits** - 24-hour account age gate before credit release
- **Admin Review Queue** - Flagged referrals with approval workflow
- **Disposable Email Blocking** - Configurable domain blocklist
- **Referral Analytics** - Health dashboard with fraud detection

### User Management
- **Clerk Authentication** - Secure auth with social providers
- **Role-based Access** - SUPERADMIN, ADMIN, USER roles
- **Pre-invite System** - Create users before they sign up
- **Duplicate Detection** - Automatic user deduplication
- **Audit Logging** - Complete admin action tracking

### Internationalization
- **39 Languages** - Full i18n support with next-intl
- **UK-first Design** - British English as default
- **Dynamic Locale Switching** - User preference persistence

### Admin Dashboard
- **Model Management** - Configure AI models, costs, and plan access
- **Plan Configuration** - Manage subscription tiers and features
- **Kill Switches** - Feature flags for emergency control
- **Audit Log** - Track all administrative actions
- **Referral Oversight** - Review and manage referral fraud
- **User Administration** - Full CRUD with role management

---

## Tech Stack

### Frontend
- **Next.js 15** (App Router with React 18)
- **TypeScript** (Strict mode)
- **Tailwind CSS** + **shadcn/ui**
- **Framer Motion** (Animations)
- **Lucide React** (Icons)
- **TipTap** (Rich text editor)

### Backend
- **Convex** (Real-time database & backend)
- **Clerk** (Authentication)
- **Stripe** (Payments)
- **OpenAI SDK** (AI models)
- **Vercel AI SDK** (Streaming)

### Infrastructure
- **Vercel** (Hosting)
- **Resend** (Transactional email)
- **Svix** (Webhook management)

---

## Project Structure

```
app/
├── (locale)/          # Internationalized routes
│   ├── (app)/        # Authenticated app routes
│   └── (public)/     # Public marketing pages
├── admin/            # Admin dashboard
└── api/              # API routes & webhooks

components/
├── admin/            # Admin-specific components
├── auth/             # Authentication components
├── chat/             # Chat interface components
├── settings/         # User settings & billing
└── ui/               # Reusable UI primitives

convex/
├── adminMutations/   # Admin-only mutations
├── referral/         # Referral system modules
├── schema.ts         # Database schema
└── *.ts              # Queries, mutations, actions

lib/
├── agents/           # AI agent definitions
├── ai/               # AI SDK configuration
├── billing/          # Credit engine & referral credits
└── execution/        # Tool execution framework

messages/             # i18n translation files (39 languages)
```

---

## Getting Started

### Prerequisites
- **Node.js 20+**
- **npm** (included with Node.js)
- **Convex CLI** (`npm install -g convex`)
- **Stripe CLI** (for webhook testing)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/mccaigs/SlyAI.git
   cd SlyAI
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   ```
   
   Fill in required variables:
   - `CONVEX_DEPLOYMENT` - Convex project URL
   - `NEXT_PUBLIC_CONVEX_URL` - Public Convex URL
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` - Clerk public key
   - `CLERK_SECRET_KEY` - Clerk secret key
   - `STRIPE_SECRET_KEY` - Stripe secret key
   - `STRIPE_WEBHOOK_SECRET` - Stripe webhook secret
   - `OPENAI_API_KEY` - OpenAI API key
   - `RESEND_API_KEY` - Resend API key

4. **Initialize Convex**
   ```bash
   npx convex dev
   ```

5. **Run development server**
   ```bash
   npm run dev
   ```

6. **Open application**
   Navigate to `http://localhost:3000`

---

## Configuration

### Admin Setup

1. **Create first admin user**
   - Sign up through the UI
   - Manually promote to SUPERADMIN in Convex dashboard:
     ```javascript
     // In Convex dashboard
     db.patch(userId, { role: "SUPERADMIN" })
     ```

2. **Seed curated models**
   - Go to `/admin/plans`
   - Click "Seed Curated Models"
   - This creates 24 AI models with plan access

3. **Seed credit top-up products**
   - Go to `/admin/plans`
   - Click "Seed Top-up Products"
   - This creates Stripe products for credit purchases

### Stripe Webhooks

Set up webhook endpoint in Stripe dashboard:
- URL: `https://yourdomain.com/api/stripe/webhook`
- Events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`

---

## Database Schema

### Core Tables
- `users` - User accounts with roles and referral codes
- `chatSessions` - Chat conversations
- `chatMessages` - Individual messages with tool calls
- `usageLogs` - Credit usage tracking
- `subscriptions` - Stripe subscription data
- `creditTopups` - One-time credit purchases
- `referralEvents` - Immutable referral attempt log
- `referralFlags` - Flagged referrals for review
- `deviceFingerprints` - Browser fingerprint tracking
- `pendingCredits` - Credits held pending release

### Admin Tables
- `adminAuditLog` - All admin actions
- `planModels` - AI model configurations
- `modelGovernance` - Model access rules
- `featureFlags` - Kill switches

---

## Development Workflow

### Branch Strategy
- `main` - Production-ready, stable
- `dev` - Active development
- Feature branches - Merge to `dev` via PR

### Code Quality
```bash
npm run lint          # ESLint
npm run typecheck     # TypeScript
npm run format        # Prettier
```

### Convex Development
```bash
npx convex dev        # Start Convex dev server
npx convex deploy     # Deploy to production
```

---

## Security Features

- **Row-level Security** - All Convex queries enforce user ownership
- **Rate Limiting** - API endpoint protection
- **CSRF Protection** - Next.js built-in
- **Secure Headers** - next-secure-headers middleware
- **API Key Encryption** - bcryptjs for sensitive data
- **Webhook Verification** - Stripe & Svix signature validation

---

## Monitoring & Observability

- **Admin Audit Log** - Track all administrative actions
- **Usage Analytics** - Credit consumption by model/user
- **Referral Health Dashboard** - Fraud detection metrics
- **Error Tracking** - Structured error logging
- **Stripe Dashboard** - Payment and subscription monitoring

---

## Internationalization

Supports 39 languages with full UI translation:
- English (GB, US, AU, CA, NZ, ZA)
- European (DE, FR, ES, IT, PT, NL, etc.)
- Asian (ZH, JA, KO, HI, etc.)
- Middle Eastern (AR, HE, FA, TR)
- Nordic (SV, NO, DA, FI)
- Eastern European (PL, RU, UK, CS, etc.)

Add new translations in `messages/[locale].json`

---

## License

**Private repository. All rights reserved.**

This is proprietary software developed for SlyAI. Unauthorized copying, distribution, or use is strictly prohibited.

---

## Contributing

This is a private repository. For authorized contributors:

1. Create feature branch from `dev`
2. Make changes with clear commit messages
3. Ensure all tests pass and code is formatted
4. Submit PR to `dev` branch
5. Await review and approval

---

## Support

For issues or questions:
- **Technical Issues**: Check `/docs` folder for operational runbooks
- **Admin Operations**: See `ADMIN_OPERATIONS.md`
- **Deployment**: See `DEPLOYMENT_SUMMARY.md`

---

**Built with ❤️ for students worldwide**
