export const locales = [
  "en-GB", // UK English (default)
  "en-US", // American English
  "en-IE", // Ireland
  "en-AU", // Australia
  "en-NZ", // New Zealand
  "en-CA", // Canada
  "en-IN", // India
  "en-ZA", // South Africa
  "en",    // International English (fallback)
] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en-GB";

export const localeNames: Record<Locale, string> = {
  "en-GB": "English (UK)",
  "en-US": "English (US)",
  "en-IE": "English (Ireland)",
  "en-AU": "English (Australia)",
  "en-NZ": "English (New Zealand)",
  "en-CA": "English (Canada)",
  "en-IN": "English (India)",
  "en-ZA": "English (South Africa)",
  "en": "English (International)",
};

export const localeFlags: Record<Locale, string> = {
  "en-GB": "🇬🇧",
  "en-US": "🇺🇸",
  "en-IE": "🇮🇪",
  "en-AU": "🇦🇺",
  "en-NZ": "🇳🇿",
  "en-CA": "🇨🇦",
  "en-IN": "🇮🇳",
  "en-ZA": "🇿🇦",
  "en": "🌐",
};
