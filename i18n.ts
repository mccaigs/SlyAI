/**
 * =============================================================================
 * CANONICAL LOCALE CONFIGURATION
 * =============================================================================
 * This file is the SINGLE SOURCE OF TRUTH for all supported locales.
 * 
 * ⚠️  NEVER duplicate this list elsewhere (middleware, routing, etc.)
 * ⚠️  NEVER add silent fallbacks to English
 * ⚠️  ALL locale files in /messages must match this list
 * =============================================================================
 */

export const SUPPORTED_LOCALES = [
  // Base English (fallback reference only - NOT for user selection)
  "en",
  // English variants
  "en-GB", // UK English (default)
  "en-US", // American English
  "en-IE", // Ireland
  "en-AU", // Australia
  "en-NZ", // New Zealand
  "en-CA", // Canada
  "en-IN", // India
  "en-ZA", // South Africa
  "en-SG", // Singapore
  "en-AE", // United Arab Emirates
  "en-MT", // Malta (English)
  // EU official languages
  "de-DE", // German (Germany)
  "de-AT", // German (Austria)
  "fr-FR", // French (France)
  "fr-BE", // French (Belgium)
  "fr-LU", // French (Luxembourg)
  "nl-NL", // Dutch (Netherlands)
  "nl-BE", // Dutch (Belgium)
  "it-IT", // Italian
  "es-ES", // Spanish
  "pt-PT", // Portuguese
  "pl-PL", // Polish
  "ro-RO", // Romanian
  "bg-BG", // Bulgarian
  "cs-CZ", // Czech
  "da-DK", // Danish
  "et-EE", // Estonian
  "fi-FI", // Finnish
  "el-GR", // Greek (Greece)
  "el-CY", // Greek (Cyprus)
  "hu-HU", // Hungarian
  "hr-HR", // Croatian
  "lv-LV", // Latvian
  "lt-LT", // Lithuanian
  "mt-MT", // Maltese
  "sk-SK", // Slovak
  "sl-SI", // Slovenian
  "sv-SE", // Swedish
] as const;

// Legacy export for backwards compatibility
export const locales = SUPPORTED_LOCALES;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const defaultLocale: Locale = "en-GB";

/**
 * Validate that a locale is supported. Throws if invalid.
 * Use this instead of silently falling back to English.
 */
export function validateLocale(locale: string): asserts locale is Locale {
  if (!SUPPORTED_LOCALES.includes(locale as Locale)) {
    throw new Error(
      `❌ Invalid locale: "${locale}". Supported locales: ${SUPPORTED_LOCALES.join(", ")}`
    );
  }
}

/**
 * Check if a locale is supported without throwing.
 */
export function isValidLocale(locale: string): locale is Locale {
  return SUPPORTED_LOCALES.includes(locale as Locale);
}

export const localeNames: Record<Locale, string> = {
  "en": "English",
  "en-GB": "English (UK)",
  "en-US": "English (US)",
  "en-IE": "English (Ireland)",
  "en-AU": "English (Australia)",
  "en-NZ": "English (New Zealand)",
  "en-CA": "English (Canada)",
  "en-IN": "English (India)",
  "en-ZA": "English (South Africa)",
  "en-SG": "English (Singapore)",
  "en-AE": "English (United Arab Emirates)",
  "en-MT": "English (Malta)",
  "de-DE": "Deutsch",
  "de-AT": "Deutsch (Österreich)",
  "fr-FR": "Français",
  "fr-BE": "Français (Belgique)",
  "fr-LU": "Français (Luxembourg)",
  "nl-NL": "Nederlands",
  "nl-BE": "Nederlands (België)",
  "it-IT": "Italiano",
  "es-ES": "Español",
  "pt-PT": "Português",
  "pl-PL": "Polski",
  "ro-RO": "Română",
  "bg-BG": "Български",
  "cs-CZ": "Čeština",
  "da-DK": "Dansk",
  "et-EE": "Eesti",
  "fi-FI": "Suomi",
  "el-GR": "Ελληνικά",
  "el-CY": "Ελληνικά (Κύπρος)",
  "hu-HU": "Magyar",
  "hr-HR": "Hrvatski",
  "lv-LV": "Latviešu",
  "lt-LT": "Lietuvių",
  "mt-MT": "Malti",
  "sk-SK": "Slovenčina",
  "sl-SI": "Slovenščina",
  "sv-SE": "Svenska",
};

export const localeFlags: Record<Locale, string> = {
  "en": "🌐",
  "en-GB": "🇬🇧",
  "en-US": "🇺🇸",
  "en-IE": "🇮🇪",
  "en-AU": "🇦🇺",
  "en-NZ": "🇳🇿",
  "en-CA": "🇨🇦",
  "en-IN": "🇮🇳",
  "en-ZA": "🇿🇦",
  "en-SG": "🇸🇬",
  "en-AE": "🇦🇪",
  "en-MT": "🇲🇹",
  "de-DE": "🇩🇪",
  "de-AT": "🇦🇹",
  "fr-FR": "🇫🇷",
  "fr-BE": "🇧🇪",
  "fr-LU": "🇱🇺",
  "nl-NL": "🇳🇱",
  "nl-BE": "🇧🇪",
  "it-IT": "🇮🇹",
  "es-ES": "🇪🇸",
  "pt-PT": "🇵🇹",
  "pl-PL": "🇵🇱",
  "ro-RO": "🇷🇴",
  "bg-BG": "🇧🇬",
  "cs-CZ": "🇨🇿",
  "da-DK": "🇩🇰",
  "et-EE": "🇪🇪",
  "fi-FI": "🇫🇮",
  "el-GR": "🇬🇷",
  "el-CY": "🇨🇾",
  "hu-HU": "🇭🇺",
  "hr-HR": "🇭🇷",
  "lv-LV": "🇱🇻",
  "lt-LT": "🇱🇹",
  "mt-MT": "🇲🇹",
  "sk-SK": "🇸🇰",
  "sl-SI": "🇸🇮",
  "sv-SE": "🇸🇪",
};
