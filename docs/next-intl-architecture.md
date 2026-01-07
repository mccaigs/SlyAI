# Next-Intl Architecture Lock-Down Documentation

## 🎯 Purpose
This document explains the correct architecture for next-intl in this Next.js 15 App Router application and prevents future context errors.

## ⚡ The Problem That Was Fixed

### What Was Broken
- **Root-level `app/page.tsx`** existed **OUTSIDE** the `(locale)` route group
- This page was outside the `NextIntlClientProvider` context
- Components using `useTranslations()` on that page failed with:
  ```
  Failed to call useTranslations because the context from NextIntlClientProvider was not found
  ```

### Why It Broke
- In Next.js App Router, route groups like `(locale)` create layout boundaries
- `NextIntlClientProvider` was only available in `app/(locale)/layout.tsx`
- Pages outside `(locale)` don't inherit that provider
- The Hero component uses `useTranslations("home")` and requires the provider

## ✅ The Solution

### 1. Correct Route Structure
```
app/
├── layout.tsx                    # Root layout (NO i18n provider here)
├── (locale)/                     # Route group for i18n routes
│   ├── layout.tsx                # Contains IntlProvider wrapper
│   ├── (public)/                 
│   │   ├── page.tsx              # ✅ Homepage (inside locale context)
│   │   ├── login/
│   │   ├── pricing/
│   │   └── ...
│   └── (app)/                    # Authenticated routes
│       ├── chat/
│       ├── dashboard/
│       └── ...
└── admin/                        # Routes outside i18n context
    └── ...
```

### 2. Server/Client Boundary Architecture

#### ❌ WRONG: Using NextIntlClientProvider directly in server component
```typescript
// app/(locale)/layout.tsx (Server Component)
import { NextIntlClientProvider } from "next-intl";

export default async function LocaleLayout({ children }) {
  const messages = await getMessages();
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}
```

#### ✅ CORRECT: Using dedicated client wrapper
```typescript
// app/(locale)/layout.tsx (Server Component)
import IntlProvider from "@/components/providers/intl-provider";

export default async function LocaleLayout({ children }) {
  const messages = await getMessages();
  return (
    <IntlProvider locale={locale} messages={messages}>
      {children}
    </IntlProvider>
  );
}
```

```typescript
// components/providers/intl-provider.tsx (Client Component)
"use client";

import { NextIntlClientProvider } from "next-intl";

export default function IntlProvider({ locale, messages, children }) {
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}
```

### 3. Component Requirements

#### Every component using `useTranslations()` MUST:
1. Be marked with `"use client"` directive
2. Be rendered inside the `(locale)` route group
3. Not be used in `/admin` routes

#### Examples:
- ✅ `components/home/hero.tsx` - marked "use client", used in `(locale)/(public)/page.tsx`
- ✅ `components/sidebar/primary-sidebar.tsx` - marked "use client", used in app shell
- ✅ `components/shell/app-shell.tsx` - marked "use client"
- ❌ Any component in `/admin` routes - these don't have i18n access

## 🔒 Lock-Down Rules

### Rule 1: Never Create Pages Outside (locale)
**DO NOT create:** `app/page.tsx`, `app/about/page.tsx`, etc.
**ALWAYS create:** `app/(locale)/(public)/page.tsx`, `app/(locale)/(public)/about/page.tsx`

### Rule 2: Server Components Fetch, Client Components Provide
- **Server components** (layouts) fetch messages using `getMessages()` from `next-intl/server`
- **Client wrapper** (`IntlProvider`) provides the React context
- **Client components** consume hooks like `useTranslations()`

### Rule 3: Explicit Client Boundaries
- NEVER use `NextIntlClientProvider` directly in a server component
- ALWAYS use the dedicated `IntlProvider` wrapper at `components/providers/intl-provider.tsx`

### Rule 4: Admin Routes Are i18n-Free
- `/admin` routes are completely isolated from i18n
- Do NOT try to use `useTranslations()` in admin components
- Admin is English-only by design

### Rule 5: Client Component Directive is Mandatory
Every component using these hooks MUST have `"use client"`:
- `useTranslations()`
- `useLocale()`
- `useFormatter()`
- Any other next-intl hooks

## 🧪 Validation Checklist

Before deploying, verify:

- [ ] No `app/page.tsx` exists (only `app/(locale)/(public)/page.tsx`)
- [ ] All pages requiring i18n are inside `(locale)` route group
- [ ] `IntlProvider` wrapper is used in `(locale)/layout.tsx`
- [ ] All components using `useTranslations()` have `"use client"`
- [ ] No compilation errors related to next-intl
- [ ] No runtime errors about missing context
- [ ] Homepage loads without errors
- [ ] Translation keys resolve correctly

## 📋 Common Mistakes to Avoid

### Mistake 1: Creating root-level pages
```typescript
// ❌ WRONG
// app/page.tsx
export default function HomePage() {
  return <Hero />; // This will fail if Hero uses useTranslations()
}
```

```typescript
// ✅ CORRECT
// app/(locale)/(public)/page.tsx
export default function HomePage() {
  return <Hero />; // This works because it's inside (locale)
}
```

### Mistake 2: Using provider directly in server component
```typescript
// ❌ WRONG
// Server component importing NextIntlClientProvider
import { NextIntlClientProvider } from "next-intl";
```

```typescript
// ✅ CORRECT
// Server component importing our client wrapper
import IntlProvider from "@/components/providers/intl-provider";
```

### Mistake 3: Forgetting "use client" directive
```typescript
// ❌ WRONG
import { useTranslations } from "next-intl";

export function MyComponent() {
  const t = useTranslations("namespace");
  // ...
}
```

```typescript
// ✅ CORRECT
"use client";

import { useTranslations } from "next-intl";

export function MyComponent() {
  const t = useTranslations("namespace");
  // ...
}
```

## 🚨 Breaking Changes Alert

If you see this error again:
```
Failed to call useTranslations because the context from NextIntlClientProvider was not found
```

**Check these in order:**
1. Is the page inside the `(locale)` route group?
2. Does the component have `"use client"` directive?
3. Is `IntlProvider` being used in `(locale)/layout.tsx`?
4. Is there a duplicate page outside `(locale)`?

## 📚 Reference Files

Key files in the architecture:
- `components/providers/intl-provider.tsx` - Client wrapper for NextIntlClientProvider
- `app/(locale)/layout.tsx` - Server layout that provides i18n to all localized routes
- `app/(locale)/(public)/page.tsx` - Homepage (inside locale context)
- `app/layout.tsx` - Root layout (NO i18n here)
- `i18n.ts` - Locale configuration

## 🎓 Architecture Principles

Remember the golden rule:

**Server fetches data → Client provides context → Client components consume hooks**

Never mix these responsibilities.
