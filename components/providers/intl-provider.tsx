"use client";

import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

/**
 * =============================================================================
 * CLIENT-SIDE INTL PROVIDER WRAPPER
 * =============================================================================
 * 
 * ⚠️ CRITICAL: This component MUST remain a Client Component ("use client")
 * 
 * PURPOSE:
 * - Wraps NextIntlClientProvider as a dedicated client boundary
 * - Prevents server/client context leaks
 * - Ensures useTranslations() hooks work correctly in all client components
 * 
 * USAGE:
 * - Import this in the (locale)/layout.tsx SERVER component
 * - Pass locale and messages from server-side getMessages()
 * - DO NOT use NextIntlClientProvider directly in server components
 * 
 * ARCHITECTURE RULES:
 * 1. Server components fetch data (messages, locale)
 * 2. Client provider component (this) provides context
 * 3. Client components consume hooks (useTranslations)
 * 
 * Never mix these responsibilities.
 * =============================================================================
 */

interface IntlProviderProps {
    locale: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    messages: any;
    children: ReactNode;
}

export default function IntlProvider({
    locale,
    messages,
    children,
}: IntlProviderProps) {
    return (
        <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
            {children}
        </NextIntlClientProvider>
    );
}
