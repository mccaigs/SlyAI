/**
 * Re-encrypt API keys that were stored as plain text
 * Run with: npx tsx scripts/re-encrypt-api-keys.ts
 */

import { prisma } from "../lib/prisma";
import { encryptSecret } from "../lib/security/encryption";

async function reEncryptApiKeys() {
    console.log("🔐 Re-encrypting API keys...\n");

    try {
        // Get all providers with API keys
        const providers = await prisma.apiProvider.findMany({
            where: {
                apiKey: {
                    not: null,
                },
            },
        });

        console.log(`Found ${providers.length} provider(s) with API keys\n`);

        for (const provider of providers) {
            if (!provider.apiKey) continue;

            try {
                // Check if already encrypted (encrypted keys are JSON objects)
                JSON.parse(provider.apiKey);
                console.log(`✓ ${provider.name}: Already encrypted, skipping`);
                continue;
            } catch {
                // Not JSON, so it's plain text - encrypt it
                console.log(`🔄 ${provider.name}: Re-encrypting plain text key...`);
                
                const encryptedKey = encryptSecret(provider.apiKey);
                
                await prisma.apiProvider.update({
                    where: { id: provider.id },
                    data: { apiKey: encryptedKey },
                });
                
                console.log(`✓ ${provider.name}: Successfully encrypted`);
            }
        }

        console.log("\n✅ Re-encryption complete!");
    } catch (error) {
        console.error("❌ Error re-encrypting keys:", error);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

reEncryptApiKeys();
