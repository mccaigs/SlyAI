import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Locales supported by the app
const locales = [
  "en-GB",
  "en-US",
  "en-IE",
  "en-AU",
  "en-NZ",
  "en-CA",
  "en-IN",
  "en-ZA",
  "en",
];

const defaultLocale = "en-GB";

function getLocaleFromAcceptLanguage(acceptLanguage: string | null): string | null {
  if (!acceptLanguage) return null;

  const languages = acceptLanguage
    .split(",")
    .map((lang) => {
      const [code, priority] = lang.trim().split(";q=");
      return { code: code.trim(), priority: parseFloat(priority || "1") };
    })
    .sort((a, b) => b.priority - a.priority);

  for (const { code } of languages) {
    // Try exact match first
    if (locales.includes(code)) {
      return code;
    }
    // Try base language match
    const baseCode = code.split("-")[0];
    const match = locales.find((l) => l.startsWith(baseCode + "-") || l === baseCode);
    if (match) {
      return match;
    }
  }

  return null;
}

export function middleware(request: NextRequest) {
  // Skip POST requests entirely (server actions, form submissions)
  if (request.method !== "GET") {
    return NextResponse.next();
  }

  // Skip if it's a Next.js internal request
  const pathname = request.nextUrl.pathname;
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const response = NextResponse.next();

  // Check if locale cookie already exists
  const localeCookie = request.cookies.get("NEXT_LOCALE")?.value;

  if (!localeCookie || !locales.includes(localeCookie)) {
    // Detect locale from Accept-Language header
    const acceptLanguage = request.headers.get("accept-language");
    const detectedLocale = getLocaleFromAcceptLanguage(acceptLanguage) || defaultLocale;

    // Set the locale cookie
    response.cookies.set("NEXT_LOCALE", detectedLocale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365, // 1 year
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  // Only run on page routes
  matcher: ["/", "/((?!_next|api|favicon.ico).*)"],
};
