
import * as fs from 'fs';
import * as path from 'path';

const MESSAGES_DIR = path.join(process.cwd(), 'messages');
const SOURCE_FILE = path.join(MESSAGES_DIR, 'en-GB.json');

function deepMerge(target: any, source: any) {
    for (const key in source) {
        if (source.hasOwnProperty(key)) {
            if (source[key] instanceof Object && key in target && target[key] instanceof Object) {
                deepMerge(target[key], source[key]);
            } else {
                if (!(key in target)) {
                    // Key missing in target, copy from source
                    target[key] = source[key];
                }
                // If key exists, keep target's value (translation)
            }
        }
    }
}

// Specific structure fix for StudentlyAI
function fixStructure(content: any) {
    // Move modes and quickActions to home if they are at root
    if (content.modes && !content.home?.modes) {
        if (!content.home) content.home = {};
        content.home.modes = content.modes;
        delete content.modes;
    }

    if (content.quickActions && !content.home?.quickActions) {
        if (!content.home) content.home = {};
        content.home.quickActions = content.quickActions;
        delete content.quickActions;
    }

    // Also checking for 'prices' vs 'pricing' if mentioned
    if (content.nav?.prices && !content.nav?.pricing) {
        content.nav.pricing = content.nav.prices;
        delete content.nav.prices;
    }

    return content;
}

function enforceKeys(target: any, source: any, pathName = '') {
    const sortedTarget: any = {};

    // Ensure all keys from source exist in target
    for (const key of Object.keys(source)) {
        if (typeof source[key] === 'object' && source[key] !== null && !Array.isArray(source[key])) {
            const nextPath = pathName ? `${pathName}.${key}` : key;
            // Recurse
            if (!target[key]) {
                target[key] = JSON.parse(JSON.stringify(source[key])); // Deep copy fallback
            } else {
                target[key] = enforceKeys(target[key], source[key], nextPath);
            }
        } else {
            // Primitive or Array
            if (target[key] === undefined) {
                console.log(`Missing key added: ${pathName}.${key}`);
                target[key] = source[key]; // Fallback to source
            }
        }
        sortedTarget[key] = target[key];
    }

    // Preserve keys in target that are not in source? 
    // User instructions: "No extra siblings". So we should strictly follow source keys?
    // "Ensure the exact same key structure, No extra siblings"

    // So we only keep keys that are in source.
    return sortedTarget;
}

async function main() {
    const sourceContent = JSON.parse(fs.readFileSync(SOURCE_FILE, 'utf-8'));

    const files = fs.readdirSync(MESSAGES_DIR).filter(f => f.endsWith('.json') && f !== 'en-GB.json');

    for (const file of files) {
        const filePath = path.join(MESSAGES_DIR, file);
        let content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

        // 1. Structural Migration (moving specific blocks)
        content = fixStructure(content);

        // 2. Canonical Enforcement (Keys must match en-GB)
        // We only enforce for 'home' and 'nav' as requested, 
        // OR should we enforce for the whole file? 
        // User request: "Canonical Locale Alignment (Homepage Only)" 
        // Tasks 2: "Canonical schema extraction... { home: ..., nav: ... }"
        // Task 3: "Locale normalisation... Ensure the exact same key structure, No missing keys, No extra siblings"

        // I will enforce strictly for home and nav sections.
        if (content.home) {
            content.home = enforceKeys(content.home, sourceContent.home, 'home');
        } else {
            content.home = JSON.parse(JSON.stringify(sourceContent.home));
        }

        if (content.nav) {
            content.nav = enforceKeys(content.nav, sourceContent.nav, 'nav');
        } else {
            content.nav = JSON.parse(JSON.stringify(sourceContent.nav));
        }

        fs.writeFileSync(filePath, JSON.stringify(content, null, 2));
        console.log(`Processed ${file}`);
    }
}

main().catch(console.error);
