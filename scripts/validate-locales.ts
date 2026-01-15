/**
 * =============================================================================
 * BUILD-TIME LOCALE VALIDATOR
 * =============================================================================
 *
 * This script validates that:
 * 1. All locales in SUPPORTED_LOCALES have corresponding .json files
 * 2. All locale files contain the same top-level keys as the base (en.json)
 * 3. No locale file is missing any required translation keys
 *
 * Run this:
 * - On dev start
 * - In CI
 * - Before production build
 *
 * Usage: npx tsx scripts/validate-locales.ts
 *
 * =============================================================================
 */

import fs from "fs";
import path from "path";

// Import the canonical locale list
// Note: We read the file directly to avoid module resolution issues in scripts
const i18nPath = path.join(process.cwd(), "i18n.ts");
const i18nContent = fs.readFileSync(i18nPath, "utf8");

// Extract SUPPORTED_LOCALES from the file
const localeMatch = i18nContent.match(
    /export const SUPPORTED_LOCALES = \[([\s\S]*?)\] as const/
);
if (!localeMatch) {
    console.error("❌ Could not find SUPPORTED_LOCALES in i18n.ts");
    process.exit(1);
}

// Parse the locales from the matched content
const localeListContent = localeMatch[1];
const SUPPORTED_LOCALES = localeListContent
    .split("\n")
    .map((line) => {
        const match = line.match(/"([^"]+)"/);
        return match ? match[1] : null;
    })
    .filter((locale): locale is string => locale !== null);

console.log("🔍 Validating locales...\n");
console.log(`📋 Found ${SUPPORTED_LOCALES.length} supported locales\n`);

const messagesDir = path.join(process.cwd(), "messages");
const baseLocalePath = path.join(messagesDir, "en.json");

// Check if base locale file exists
if (!fs.existsSync(baseLocalePath)) {
    console.error("❌ Base locale file missing: messages/en.json");
    console.error("   This file is required as the reference for all translations.");
    process.exit(1);
}

// Helper to strip BOM from file content
function stripBOM(content: string): string {
    // Remove UTF-8 BOM and UTF-16 BOM
    if (content.charCodeAt(0) === 0xFEFF) {
        return content.slice(1);
    }
    // Handle null bytes from UTF-16
    return content.replace(/\0/g, '');
}

// Load base locale for key comparison
let baseLocale: Record<string, unknown>;
try {
    const rawContent = fs.readFileSync(baseLocalePath, "utf8");
    const cleanContent = stripBOM(rawContent);
    baseLocale = JSON.parse(cleanContent);
} catch (err) {
    console.error("❌ Failed to parse base locale file: messages/en.json");
    console.error("   Error:", err instanceof Error ? err.message : err);
    process.exit(1);
}

// Get all top-level keys from base locale
const baseKeys = Object.keys(baseLocale);
console.log(`📝 Base locale (en.json) has ${baseKeys.length} top-level keys\n`);

let hasErrors = false;
const errors: string[] = [];
const warnings: string[] = [];

// Validate each supported locale
for (const locale of SUPPORTED_LOCALES) {
    const localeFile = path.join(messagesDir, `${locale}.json`);

    // Check if file exists
    if (!fs.existsSync(localeFile)) {
        errors.push(`❌ Missing locale file: messages/${locale}.json`);
        hasErrors = true;
        continue;
    }

    // Parse the locale file
    let localeData: Record<string, unknown>;
    try {
        const rawContent = fs.readFileSync(localeFile, "utf8");
        const cleanContent = stripBOM(rawContent);
        localeData = JSON.parse(cleanContent);
    } catch {
        errors.push(`❌ Invalid JSON in locale file: messages/${locale}.json`);
        hasErrors = true;
        continue;
    }

    // Check for missing top-level keys
    const localeKeys = Object.keys(localeData);
    const missingKeys = baseKeys.filter((key) => !(key in localeData));
    const extraKeys = localeKeys.filter((key) => !(key in baseLocale));

    if (missingKeys.length > 0) {
        errors.push(
            `❌ Missing keys in ${locale}.json: ${missingKeys.join(", ")}`
        );
        hasErrors = true;
    }

    if (extraKeys.length > 0) {
        warnings.push(
            `⚠️  Extra keys in ${locale}.json (not in base): ${extraKeys.join(", ")}`
        );
    }

    // Deep key validation (check nested keys)
    const deepMissingKeys = findMissingKeys(baseLocale, localeData, "");
    if (deepMissingKeys.length > 0) {
        errors.push(
            `❌ Missing nested keys in ${locale}.json:\n     ${deepMissingKeys.slice(0, 10).join("\n     ")}${deepMissingKeys.length > 10 ? `\n     ... and ${deepMissingKeys.length - 10} more` : ""}`
        );
        hasErrors = true;
    }
}

// Helper function to find missing nested keys
function findMissingKeys(
    base: Record<string, unknown>,
    target: Record<string, unknown>,
    prefix: string
): string[] {
    const missing: string[] = [];

    for (const key of Object.keys(base)) {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        const baseValue = base[key];
        const targetValue = target[key];

        if (targetValue === undefined) {
            missing.push(fullKey);
        } else if (
            typeof baseValue === "object" &&
            baseValue !== null &&
            !Array.isArray(baseValue)
        ) {
            if (
                typeof targetValue === "object" &&
                targetValue !== null &&
                !Array.isArray(targetValue)
            ) {
                missing.push(
                    ...findMissingKeys(
                        baseValue as Record<string, unknown>,
                        targetValue as Record<string, unknown>,
                        fullKey
                    )
                );
            }
        }
    }

    return missing;
}

// Print results
console.log("─".repeat(60));

if (warnings.length > 0) {
    console.log("\n⚠️  WARNINGS:\n");
    warnings.forEach((warning) => console.log(`   ${warning}`));
}

if (errors.length > 0) {
    console.log("\n❌ ERRORS:\n");
    errors.forEach((error) => console.log(`   ${error}`));
    console.log("\n─".repeat(60));
    console.log("\n🚫 Locale validation FAILED");
    console.log("   Fix the above errors before building.\n");
    process.exit(1);
}

console.log("\n✅ All locale files validated successfully!");
console.log(`   Checked ${SUPPORTED_LOCALES.length} locales`);
console.log("─".repeat(60) + "\n");
process.exit(0);
