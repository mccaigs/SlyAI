/**
 * Migration Script: Encrypt Existing API Keys
 * 
 * This script encrypts all existing plaintext API keys in the database.
 * Run this ONCE after deploying the encryption service.
 * 
 * Usage:
 *   npx tsx scripts/migrate-encrypt-api-keys.ts
 * 
 * IMPORTANT:
 * - Ensure ENCRYPTION_KEY is set in your environment
 * - Backup your database before running
 * - This script is idempotent - it skips already encrypted keys
 */

import { prisma } from "../lib/prisma";
import { encryptSecret } from "../lib/security/encryption";

async function isAlreadyEncrypted(value: string): Promise<boolean> {
    try {
        const parsed = JSON.parse(value);
        return !!(parsed.ciphertext && parsed.iv && parsed.authTag);
    } catch {
        return false;
    }
}

async function migrateApiKeys() {
    console.log("🔐 Starting API key encryption migration...\n");

    const providers = await prisma.apiProvider.findMany({
        where: {
            apiKey: {
                not: null,
            },
        },
        select: {
            id: true,
            slug: true,
            name: true,
            apiKey: true,
        },
    });

    console.log(`Found ${providers.length} providers with API keys\n`);

    let encrypted = 0;
    let skipped = 0;
    let failed = 0;

    for (const provider of providers) {
        if (!provider.apiKey) {
            skipped++;
            continue;
        }

        try {
            const alreadyEncrypted = await isAlreadyEncrypted(provider.apiKey);

            if (alreadyEncrypted) {
                console.log(`⏭️  Skipping ${provider.name} (${provider.slug}) - already encrypted`);
                skipped++;
                continue;
            }

            const encryptedKey = encryptSecret(provider.apiKey);

            await prisma.apiProvider.update({
                where: { id: provider.id },
                data: { apiKey: encryptedKey },
            });

            console.log(`✅ Encrypted ${provider.name} (${provider.slug})`);
            encrypted++;
        } catch (error) {
            console.error(`❌ Failed to encrypt ${provider.name} (${provider.slug}):`, error);
            failed++;
        }
    }

    console.log("\n📊 Migration Summary:");
    console.log(`   Encrypted: ${encrypted}`);
    console.log(`   Skipped:   ${skipped}`);
    console.log(`   Failed:    ${failed}`);
    console.log(`   Total:     ${providers.length}`);

    if (failed > 0) {
        console.error("\n⚠️  Some keys failed to encrypt. Check the errors above.");
        process.exit(1);
    }

    console.log("\n✨ Migration completed successfully!");
}

migrateApiKeys()
    .catch((error) => {
        console.error("❌ Migration failed:", error);
        process.exit(1);
    })
    .finally(() => {
        prisma.$disconnect();
    });
