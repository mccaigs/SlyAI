import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import {
  defaultLocale,
  SUPPORTED_LOCALES,
  isValidLocale,
  type Locale,
} from "@/i18n";

/**
 * =============================================================================
 * STRICT LOCALE MESSAGE LOADER
 * =============================================================================
 * 
 * ⚠️  NO SILENT FALLBACK TO ENGLISH
 * ⚠️  If a locale file is missing or invalid, this will THROW
 * ⚠️  Locales must come from explicit user selection or stored preference
 * 
 * =============================================================================
 */

/**
 * Load messages for a given locale. Throws if file is missing or invalid.
 * NEVER silently falls back to English.
 */
async function getMessages(locale: string): Promise<Record<string, unknown>> {
  // Validate that the locale is in our supported list
  if (!isValidLocale(locale)) {
    throw new Error(
      `❌ Unsupported locale: "${locale}". ` +
      `Supported locales: ${SUPPORTED_LOCALES.join(", ")}`
    );
  }

  try {
    const messages = (await import(`@/messages/${locale}.json`)).default;

    if (!messages || typeof messages !== "object") {
      throw new Error(`❌ Invalid locale file content: ${locale}.json`);
    }

    return messages;
  } catch (error) {
    // Re-throw with clear error message
    if (error instanceof Error && error.message.startsWith("❌")) {
      throw error;
    }
    throw new Error(
      `❌ Missing or invalid locale file: messages/${locale}.json. ` +
      `Make sure the file exists and contains valid JSON.`
    );
  }
}

export default getRequestConfig(async () => {
  // 1. Try to get locale from cookie (explicit user selection)
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get("NEXT_LOCALE")?.value;

  // 2. If cookie exists and is valid, use it
  if (localeCookie && isValidLocale(localeCookie)) {
    const messages = await getMessages(localeCookie);
    return {
      locale: localeCookie,
      messages,
      timeZone: "UTC",
    };
  }

  // 3. NO browser auto-detection - use default locale
  //    Users must explicitly select their language via the language switcher.
  //    This prevents silent fallback issues and ensures predictable behavior.
  const messages = await getMessages(defaultLocale);
  return {
    locale: defaultLocale,
    messages,
    timeZone: "UTC",
  };
});
