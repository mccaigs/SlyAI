import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { defaultLocale, locales, type Locale } from "@/i18n";

export default getRequestConfig(async () => {
  // Try to get locale from cookie first
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get("NEXT_LOCALE")?.value;

  if (localeCookie && locales.includes(localeCookie as Locale)) {
    return {
      locale: localeCookie,
      messages: (await import(`@/messages/${localeCookie}.json`)).default,
    };
  }

  // Fall back to Accept-Language header
  const headersList = await headers();
  const acceptLanguage = headersList.get("accept-language");

  if (acceptLanguage) {
    // Parse Accept-Language header
    const browserLocales = acceptLanguage
      .split(",")
      .map((lang) => {
        const [locale, q = "1"] = lang.trim().split(";q=");
        return { locale: locale.trim(), quality: parseFloat(q) };
      })
      .sort((a, b) => b.quality - a.quality);

    // Find the first matching locale
    for (const { locale } of browserLocales) {
      // Check exact match
      if (locales.includes(locale as Locale)) {
        return {
          locale,
          messages: (await import(`@/messages/${locale}.json`)).default,
        };
      }
      // Check language-only match (e.g., "en" matches "en-GB")
      const langOnly = locale.split("-")[0];
      const matchingLocale = locales.find((l) => l.startsWith(langOnly));
      if (matchingLocale) {
        return {
          locale: matchingLocale,
          messages: (await import(`@/messages/${matchingLocale}.json`)).default,
        };
      }
    }
  }

  // Default to en-GB
  return {
    locale: defaultLocale,
    messages: (await import(`@/messages/${defaultLocale}.json`)).default,
  };
});
