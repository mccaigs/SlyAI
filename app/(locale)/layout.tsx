import type { ReactNode } from "react";
import { getLocale, getMessages } from "next-intl/server";
import IntlProvider from "@/components/providers/intl-provider";

export const dynamic = "force-dynamic";

/**
 * =============================================================================
 * LOCALE LAYOUT - Single source of i18n for all localised routes
 * =============================================================================
 * 
 * This layout wraps ALL routes that require localisation:
 *   - (app)/* routes (authenticated app shell)
 *   - (public)/* routes (public pages like landing, blog, pricing)
 * 
 * Routes OUTSIDE this group (e.g., /admin) are completely isolated from i18n.
 * 
 * ⚠️ SERVER/CLIENT BOUNDARY:
 * This is a SERVER COMPONENT that fetches messages server-side.
 * IntlProvider is a CLIENT COMPONENT that provides the context.
 * DO NOT use NextIntlClientProvider directly in this server component.
 * 
 * =============================================================================
 */

export default async function LocaleLayout({ children }: { children: ReactNode }) {
  // Mark i18n as active for dev-time guard in /admin
  if (process.env.NODE_ENV !== "production") {
    const intlState = globalThis as typeof globalThis & { __NEXT_INTL_ACTIVE__?: boolean };
    intlState.__NEXT_INTL_ACTIVE__ = true;
  }

  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <IntlProvider locale={locale} messages={messages}>
      {children}
    </IntlProvider>
  );
}
