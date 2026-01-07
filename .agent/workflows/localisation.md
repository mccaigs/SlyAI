---
description: Troubleshooting and maintaining the i18n/localisation system
---

# Localisation System Workflow

## Overview

StudentlyAI uses `next-intl` for internationalisation. The system is designed to **never silently fall back to English**.

## Key Files

| File | Purpose |
|------|---------|
| `i18n.ts` | **SINGLE SOURCE OF TRUTH** for all supported locales |
| `i18n/request.ts` | Server-side locale resolution and message loading |
| `middleware.ts` | Cookie-based locale persistence |
| `messages/*.json` | Translation files (must match SUPPORTED_LOCALES) |
| `scripts/validate-locales.ts` | Build-time locale validation |
| `components/locale/locale-switcher.tsx` | UI for changing language |

## Critical Rules

1. **NO silent fallback to English** - If a locale file is missing, the app throws an error
2. **NO browser auto-detection** - Locales come only from explicit user selection
3. **ONE canonical locale list** - `SUPPORTED_LOCALES` in `i18n.ts` is the only source
4. **Build-time validation** - `validate:locales` runs before dev and build

## Adding a New Locale

1. Add the locale code to `SUPPORTED_LOCALES` in `i18n.ts`
2. Add entries to `localeNames` and `localeFlags` in the same file
3. Create `messages/{locale}.json` with ALL keys from `en.json`
4. Run `npm run validate:locales` to verify

## Validating Locales

```bash
# Manual validation
// turbo
npm run validate:locales
```

This runs automatically on:
- `npm run dev` (via predev hook)
- `npm run build` (via prebuild hook)

## Troubleshooting

### "Missing locale file" error
- Ensure `messages/{locale}.json` exists
- Check that the locale is in `SUPPORTED_LOCALES`

### "Missing key in locale file" error
- Compare the locale file against `en.json`
- All keys in `en.json` must exist in every locale file
- Key names must be identical (e.g., `analyseData` not `analyzeData`)

### Language not changing
- Check `NEXT_LOCALE` cookie is being set
- Verify the locale switcher is using `SELECTABLE_LOCALES`
- Clear browser cookies and try again

### Admin routes showing translations
- Admin routes should NOT use i18n
- ESLint rule in `.eslintrc.json` prevents `next-intl` imports in `/app/admin/**`
- Admin layout has `translate="no"` attribute

## Architecture

```
User Action (Language Selector)
        ↓
Cookie Set (NEXT_LOCALE)
        ↓
Page Reload
        ↓
Middleware validates cookie
        ↓
i18n/request.ts loads messages (throws if missing)
        ↓
NextIntlClientProvider wraps app
        ↓
UI renders in selected language
```

## Testing Localisation

1. Open the app
2. Click the language selector (globe icon)
3. Select a non-English language (e.g., Français)
4. **Verify ALL UI text changes** - not just some elements
5. Refresh the page - language should persist
6. Check browser cookies for `NEXT_LOCALE`
