import { NextResponse } from "next/server";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

// GET /api/currency/detect - Detect user's preferred currency
export async function GET() {
  try {
    const headersList = await headers();
    const acceptLanguage = headersList.get("accept-language") || "";

    // Map locale to currency
    const localeToCurrency: Record<string, string> = {
      "en-GB": "GBP",
      "en-US": "USD",
      "en-CA": "CAD",
      "en-AU": "AUD",
      "en-NZ": "NZD",
      "en-IE": "EUR",
      "fr-FR": "EUR",
      "fr-BE": "EUR",
      "de-DE": "EUR",
      "de-AT": "EUR",
      "es-ES": "EUR",
      "it-IT": "EUR",
      "nl-NL": "EUR",
      "nl-BE": "EUR",
      "pt-PT": "EUR",
      "sv-SE": "SEK",
      "da-DK": "DKK",
      "no-NO": "NOK",
      "fi-FI": "EUR",
      "pl-PL": "PLN",
      "cs-CZ": "CZK",
      "hu-HU": "HUF",
      "ro-RO": "RON",
      "bg-BG": "BGN",
      "hr-HR": "EUR",
      "sl-SI": "EUR",
      "sk-SK": "EUR",
      "et-EE": "EUR",
      "lv-LV": "EUR",
      "lt-LT": "EUR",
      "el-GR": "EUR",
      "cy-CY": "EUR",
      "mt-MT": "EUR",
    };

    // Parse Accept-Language header
    const locales = acceptLanguage
      .split(",")
      .map((lang) => lang.split(";")[0].trim().toLowerCase());

    // Find matching currency
    let detectedCurrency = "GBP"; // Default fallback

    for (const locale of locales) {
      // Try exact match first
      if (localeToCurrency[locale]) {
        detectedCurrency = localeToCurrency[locale];
        break;
      }

      // Try language-only match (e.g., "en" from "en-GB")
      const langOnly = locale.split("-")[0];
      const matchingLocale = Object.keys(localeToCurrency).find((key) =>
        key.startsWith(langOnly)
      );
      if (matchingLocale) {
        detectedCurrency = localeToCurrency[matchingLocale];
        break;
      }
    }

    // Only return supported currencies (GBP, USD, EUR)
    const supportedCurrencies = ["GBP", "USD", "EUR"];
    const currency = supportedCurrencies.includes(detectedCurrency)
      ? detectedCurrency
      : "GBP";

    return NextResponse.json({ currency, detectedFrom: acceptLanguage });
  } catch (error) {
    console.error("[API] Failed to detect currency:", error);
    return NextResponse.json({ currency: "GBP" }, { status: 200 });
  }
}
