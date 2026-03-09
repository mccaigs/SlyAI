# Onboarding Completion Logic Analysis
**Generated:** February 6, 2026  
**Codebase:** StudentlyAI

---

## Executive Summary

**Onboarding completion tracking does NOT exist in the StudentlyAI codebase.**

While onboarding type definitions exist, there is:
- ❌ No database field for onboarding completion
- ❌ No onboarding pages or flow implementation
- ❌ No guards or redirects based on onboarding status
- ❌ No enforcement mechanism

The onboarding system appears to be **planned but not implemented**.

---

## 1. Onboarding Type Definitions

### File: `c:\dev\StudentlyAI\types\onboarding.ts`

**Status:** ✅ Type definitions exist (but unused)

**Onboarding Steps Defined:**
```typescript
export type OnboardingStep = 1 | 2 | 3 | 4 | 5;

export const ONBOARDING_STEPS = [
  { id: 1, title: "Basics", description: "Your location and education level" },
  { id: 2, title: "Academic Context", description: "Your subjects and institution" },
  { id: 3, title: "Writing Samples", description: "Upload your academic writing" },
  { id: 4, title: "AI Analysis", description: "Analyzing your writing style" },
  { id: 5, title: "Confirmation", description: "Review and save your profile" },
] as const;
```

**Onboarding Data Structure:**
```typescript
export interface OnboardingData {
  step: OnboardingStep;
  // Step 1: Basics
  country?: string;
  primaryLanguage?: string;
  educationalStage?: string;
  
  // Step 2: Academic Context
  subjects?: string[];
  courseName?: string;
  institution?: string;
  referencingStyle?: string;
  
  // Step 3: Writing Upload
  writingSamples?: WritingSampleData[];
  
  // Step 4: AI Analysis (auto-generated)
  aiStyleProfile?: AIStyleProfile;
  
  // Step 5: Confirmation
  confirmed?: boolean;
}
```

**Supporting Types:**
- `WritingSampleData` - File upload structure
- `AIStyleProfile` - AI-generated writing style analysis
- Constants: `COUNTRIES`, `LANGUAGES`, `EDUCATION_LEVELS`, `SUBJECTS`, `REFERENCING_STYLES`

**Usage Status:** ❌ **NOT IMPORTED OR USED ANYWHERE**

---

## 2. Database Schema Analysis

### File: `c:\dev\StudentlyAI\convex\schema.ts`

**Users Table Schema:**
```typescript
users: defineTable({
  subject: v.string(), // auth subject (primary key)
  email: v.optional(v.string()),
  name: v.optional(v.string()),
  imageUrl: v.optional(v.string()),

  role: v.union(
    v.literal("USER"),
    v.literal("ADMIN"),
    v.literal("SUPERADMIN"),
  ),

  plan: v.optional(v.string()),
  planExpiresAt: v.optional(v.number()),

  // Stripe subscription fields (AUTHORITATIVE for billing state)
  stripeCustomerId: v.optional(v.string()),
  stripeSubscriptionId: v.optional(v.string()),
  subscriptionStatus: v.optional(v.string()), // "active", "canceled", "past_due", etc.

  appKey: v.optional(v.string()), // "studentlyai"

  createdAt: v.number(),
  updatedAt: v.number(),
})
```

**Missing Fields:**
- ❌ No `onboardingCompleted` field
- ❌ No `hasCompletedOnboarding` field
- ❌ No `onboardingStep` field
- ❌ No `onboardingData` field
- ❌ No `profileCompleted` field

**Conclusion:** Database schema has **NO onboarding-related fields**.

---

## 3. Onboarding Pages & Flow

### Search Results:
```bash
# Searched for onboarding-related directories
c:\dev\StudentlyAI\app\(locale)\(app)\onboarding     ❌ NOT FOUND
c:\dev\StudentlyAI\app\(locale)\(public)\onboarding  ❌ NOT FOUND
c:\dev\StudentlyAI\app\(locale)\(app)\welcome        ❌ NOT FOUND
c:\dev\StudentlyAI\app\(locale)\(app)\setup          ❌ NOT FOUND
```

### Existing Public Routes:
- `/login` - Login page
- `/register` - Registration page
- `/pricing` - Pricing page
- `/contact`, `/cookies`, `/privacy`, `/terms` - Legal pages
- `/payment` - Payment page

**Conclusion:** ❌ **No onboarding pages exist**

---

## 4. Registration Flow Analysis

### File: `c:\dev\StudentlyAI\app\(locale)\(public)\register\register-client.tsx`

**Post-Registration Redirect:**
```typescript
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!isLoaded) return;

  setError(null);
  setSubmitting(true);

  try {
    const result = await signUp.create({
      emailAddress: email,
      password,
    });
    
    if (result.status === "complete") {
      await setActive({ session: result.createdSessionId });
      router.push("/chat");  // ⚠️ Redirects directly to /chat
    } else if (result.status === "missing_requirements") {
      // Email verification required
      router.push("/verify-email" as "/chat");
    } else {
      setError("Sign up failed. Please try again.");
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Registration failed";
    setError(message);
  } finally {
    setSubmitting(false);
  }
};
```

**Finding:** After successful registration, users are redirected **directly to `/chat`** with **NO onboarding step**.

---

## 5. Middleware & Route Guards

### File: `c:\dev\StudentlyAI\middleware.ts`

```typescript
import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { generateCorrelationId } from "@/lib/error-tracking";

export default clerkMiddleware((auth, req) => {
  // Add correlation ID for observability
  const correlationId = generateCorrelationId();
  
  // Create response with correlation ID header
  const response = NextResponse.next({
    request: req,
  });
  
  response.headers.set("X-Request-ID", correlationId);
  
  return response;
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
```

**Finding:** Middleware only:
- ✅ Handles Clerk authentication
- ✅ Adds correlation ID for observability
- ❌ **NO onboarding completion checks**
- ❌ **NO redirects to onboarding**

---

## 6. App Layout Authentication

### File: `c:\dev\StudentlyAI\app\(locale)\(app)\layout.tsx`

```typescript
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { AppShell } from "@/components/shell/app-shell";
import { getLocale } from "next-intl/server";

export const dynamic = "force-dynamic";

export default async function AppShellLayout({ children }: { children: ReactNode }) {
  const { userId } = await auth();

  if (!userId) {
    redirect("/login");  // ⚠️ Only checks authentication, not onboarding
  }

  // Get locale from request
  const locale = await getLocale();

  return (
    <AppShell
      user={{
        name: null,
        email: "",
        image: null,
      }}
      locale={locale}
    >
      {children}
    </AppShell>
  );
}
```

**Finding:** Layout only checks:
- ✅ User is authenticated (via Clerk)
- ❌ **NO check for onboarding completion**

**Logic:**
```
IF userId exists → Allow access to app
IF userId is null → Redirect to /login
```

**Missing Logic:**
```
IF userId exists AND onboarding incomplete → Redirect to /onboarding
```

---

## 7. User Queries & Mutations

### File: `c:\dev\StudentlyAI\convex\users.ts`

**Available Queries:**
1. `getMe` - Get current user profile
2. `getCurrentUser` - Legacy alias for getMe

**Available Mutations:**
1. `upsertUserFromAuth` - Create/update user from auth data

**User Creation Logic:**
```typescript
export const upsertUserFromAuth = mutation({
  args: {
    subject: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    appKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized: Must be authenticated to upsert user");
    }

    // ... existing user check ...

    // Create new user
    const role = args.email && isAdminDomain(args.email) ? "ADMIN" : "USER";

    const userId = await ctx.db.insert("users", {
      subject: args.subject,
      email: args.email,
      name: args.name,
      imageUrl: args.imageUrl,
      role: role as "USER" | "ADMIN" | "SUPERADMIN",
      appKey: args.appKey ?? "studentlyai",
      createdAt: now,
      updatedAt: now,
      // ❌ NO onboarding fields set
    });

    return userId;
  },
});
```

**Finding:** User creation does **NOT** set any onboarding-related fields.

---

## 8. Code Search Results

### Search: Import statements for onboarding types
```bash
grep -r "import.*onboarding|from.*onboarding" --include="*.tsx" --include="*.ts"
```
**Result:** ❌ **No imports found**

### Search: Onboarding-related variables
```bash
grep -r "onboarding|hasCompletedOnboarding|onboardingCompleted" --include="*.tsx" --include="*.ts"
```
**Result:** Only found in `types/onboarding.ts` (5 matches, all type definitions)

### Search: Onboarding components
```bash
find components/ -name "*onboarding*"
```
**Result:** ❌ **No onboarding components found**

---

## 9. Findings Summary

### ✅ What EXISTS:
1. **Type Definitions** (`types/onboarding.ts`)
   - Complete onboarding step definitions (5 steps)
   - Data structures for user profile
   - Constants for countries, languages, education levels, subjects
   - Writing sample upload types
   - AI style profile types

### ❌ What is MISSING:

1. **Database Schema**
   - No `onboardingCompleted` field in users table
   - No `onboardingStep` field to track progress
   - No `onboardingData` field to store responses
   - No separate onboarding table

2. **Pages & UI**
   - No `/onboarding` route
   - No onboarding step components
   - No onboarding flow pages
   - No onboarding completion screen

3. **Backend Logic**
   - No Convex queries to get onboarding status
   - No Convex mutations to save onboarding data
   - No API routes for onboarding

4. **Guards & Redirects**
   - No middleware checks for onboarding completion
   - No layout-level onboarding enforcement
   - No redirect to onboarding after registration

5. **State Management**
   - No client-side onboarding state
   - No onboarding context provider
   - No onboarding progress tracking

### ⚠️ Inconsistencies & Dead Code:

1. **Unused Type Definitions**
   - `types/onboarding.ts` defines complete onboarding structure
   - **NEVER imported or used anywhere in codebase**
   - Suggests onboarding was planned but not implemented

2. **Direct Post-Registration Redirect**
   - Registration redirects to `/chat` immediately
   - No onboarding step after signup
   - Contradicts existence of onboarding types

3. **Missing Profile Data**
   - Onboarding types suggest collecting:
     - Country, language, education level
     - Subjects, institution, referencing style
     - Writing samples for AI analysis
   - **None of this data is collected or stored**

---

## 10. Source of Truth Analysis

### Question: How is onboarding completion determined?

**Answer:** ❌ **It is NOT determined at all**

There is no source of truth for onboarding completion because:
- No database field exists to store completion status
- No server-side checks evaluate completion
- No client-side state tracks completion
- No guards enforce completion

### Current User Flow:

```
1. User visits /register
2. User creates account (Clerk)
3. User is redirected to /chat immediately
4. User can access all app features
```

### Expected User Flow (Based on Types):

```
1. User visits /register
2. User creates account (Clerk)
3. User is redirected to /onboarding ❌ MISSING
4. User completes 5 onboarding steps ❌ MISSING
   - Step 1: Basics (country, language, education)
   - Step 2: Academic Context (subjects, institution)
   - Step 3: Writing Samples (upload documents)
   - Step 4: AI Analysis (automatic)
   - Step 5: Confirmation (review & save)
5. Onboarding completion saved to database ❌ MISSING
6. User redirected to /chat
```

---

## 11. Conclusion

### Onboarding Completion Tracking: **DOES NOT EXIST**

**Evidence:**
1. ✅ Type definitions exist in `types/onboarding.ts`
2. ❌ No database schema for onboarding
3. ❌ No onboarding pages or routes
4. ❌ No onboarding components
5. ❌ No backend queries/mutations for onboarding
6. ❌ No middleware or guards checking onboarding
7. ❌ No enforcement mechanism
8. ❌ Types are never imported or used

### Status: **PLANNED BUT NOT IMPLEMENTED**

The onboarding system appears to have been:
- **Designed:** Complete type definitions with 5-step flow
- **Specified:** Detailed data structures for user profile
- **Never Built:** No implementation exists

### Current Behavior:

Users can access the entire application immediately after registration with **NO onboarding process**.

### Recommendation:

If onboarding is required, the following must be implemented:

1. **Database Schema:**
   ```typescript
   // Add to users table in convex/schema.ts
   onboardingCompleted: v.optional(v.boolean()),
   onboardingStep: v.optional(v.number()),
   onboardingData: v.optional(v.any()),
   ```

2. **Onboarding Pages:**
   - Create `/app/(locale)/(public)/onboarding/page.tsx`
   - Implement 5-step flow UI

3. **Backend Logic:**
   - Add Convex mutations to save onboarding progress
   - Add queries to check completion status

4. **Guards:**
   - Update `app/(locale)/(app)/layout.tsx` to check onboarding
   - Redirect incomplete users to `/onboarding`

5. **Registration Flow:**
   - Update `register-client.tsx` to redirect to `/onboarding` instead of `/chat`

---

**Report End**
