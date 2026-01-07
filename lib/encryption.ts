/**
 * Encryption at Rest for Secrets
 * 
 * Implements envelope encryption for API keys and sensitive credentials.
 * Uses AES-256-GCM with a master key from environment variables.
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 16; // 128 bits
const AUTH_TAG_LENGTH = 16; // 128 bits

/**
 * Get master encryption key from environment
 * In production, this should be stored in a secure key management service (AWS KMS, Azure Key Vault, etc.)
 */
function getMasterKey(): Buffer {
  const masterKey = process.env.ENCRYPTION_MASTER_KEY;
  
  if (!masterKey) {
    throw new Error(
      "ENCRYPTION_MASTER_KEY not set. Generate one with: openssl rand -hex 32"
    );
  }

  if (masterKey.length !== 64) { // 32 bytes = 64 hex chars
    throw new Error("ENCRYPTION_MASTER_KEY must be 32 bytes (64 hex characters)");
  }

  return Buffer.from(masterKey, "hex");
}

/**
 * Encrypt a value using AES-256-GCM
 */
function encrypt(plaintext: string, key: Buffer): {
  ciphertext: string;
  iv: string;
  authTag: string;
} {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let ciphertext = cipher.update(plaintext, "utf8", "hex");
  ciphertext += cipher.final("hex");
  
  const authTag = cipher.getAuthTag();

  return {
    ciphertext,
    iv: iv.toString("hex"),
    authTag: authTag.toString("hex"),
  };
}

/**
 * Decrypt a value using AES-256-GCM
 */
function decrypt(
  ciphertext: string,
  key: Buffer,
  iv: string,
  authTag: string
): string {
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(iv, "hex")
  );
  
  decipher.setAuthTag(Buffer.from(authTag, "hex"));
  
  let plaintext = decipher.update(ciphertext, "hex", "utf8");
  plaintext += decipher.final("utf8");
  
  return plaintext;
}

/**
 * Store an encrypted secret
 */
export async function storeSecret(
  key: string,
  value: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  const masterKey = getMasterKey();
  const { ciphertext, iv, authTag } = encrypt(value, masterKey);
  
  // Store as JSON with all encryption metadata
  const encryptedValue = JSON.stringify({
    ciphertext,
    iv,
    authTag,
  });

  await prisma.encryptedSecret.upsert({
    where: { key },
    update: {
      encryptedValue,
      metadata: metadata as any,
      updatedAt: new Date(),
    },
    create: {
      id: generateId(),
      key,
      encryptedValue,
      algorithm: ALGORITHM,
      keyVersion: 1,
      metadata: metadata as any,
    },
  });
}

/**
 * Retrieve and decrypt a secret
 */
export async function getSecret(key: string): Promise<string | null> {
  const record = await prisma.encryptedSecret.findUnique({
    where: { key },
  });

  if (!record) {
    return null;
  }

  const masterKey = getMasterKey();
  const { ciphertext, iv, authTag } = JSON.parse(record.encryptedValue);
  
  return decrypt(ciphertext, masterKey, iv, authTag);
}

/**
 * Delete a secret
 */
export async function deleteSecret(key: string): Promise<void> {
  await prisma.encryptedSecret.delete({
    where: { key },
  });
}

/**
 * Rotate encryption key for a secret
 * (Re-encrypt with new master key)
 */
export async function rotateSecretKey(key: string): Promise<void> {
  // Get current value
  const currentValue = await getSecret(key);
  
  if (!currentValue) {
    throw new Error(`Secret ${key} not found`);
  }

  // Re-encrypt with current master key (which should be the new one)
  const masterKey = getMasterKey();
  const { ciphertext, iv, authTag } = encrypt(currentValue, masterKey);
  
  const encryptedValue = JSON.stringify({
    ciphertext,
    iv,
    authTag,
  });

  await prisma.encryptedSecret.update({
    where: { key },
    data: {
      encryptedValue,
      keyVersion: { increment: 1 },
      lastRotatedAt: new Date(),
      updatedAt: new Date(),
    },
  });
}

/**
 * List all secret keys (not values) - for admin dashboard
 */
export async function listSecretKeys(): Promise<Array<{
  key: string;
  keyVersion: number;
  lastRotatedAt: Date;
  createdAt: Date;
}>> {
  const secrets = await prisma.encryptedSecret.findMany({
    select: {
      key: true,
      keyVersion: true,
      lastRotatedAt: true,
      createdAt: true,
    },
    orderBy: { key: "asc" },
  });

  return secrets;
}

/**
 * Migrate existing plaintext API keys to encrypted storage
 * This should be run once during deployment
 */
export async function migrateApiKeysToEncryption(): Promise<{
  migrated: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let migrated = 0;

  try {
    // Get all API providers with plaintext keys
    const providers = await prisma.apiProvider.findMany({
      where: {
        apiKey: {
          not: null,
        },
      },
    });

    for (const provider of providers) {
      if (!provider.apiKey) continue;

      try {
        // Store encrypted version
        await storeSecret(`provider_${provider.id}_api_key`, provider.apiKey, {
          providerId: provider.id,
          providerSlug: provider.slug,
        });

        // Clear plaintext key from database
        await prisma.apiProvider.update({
          where: { id: provider.id },
          data: { apiKey: null },
        });

        migrated++;
      } catch (error) {
        errors.push(
          `Failed to migrate provider ${provider.slug}: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      }
    }
  } catch (error) {
    errors.push(
      `Migration failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  return { migrated, errors };
}

/**
 * Get API key for a provider (decrypted)
 * This is the main function to use when you need a provider's API key
 */
export async function getProviderApiKey(providerId: string): Promise<string | null> {
  return getSecret(`provider_${providerId}_api_key`);
}

/**
 * Store API key for a provider (encrypted)
 */
export async function storeProviderApiKey(
  providerId: string,
  apiKey: string
): Promise<void> {
  const provider = await prisma.apiProvider.findUnique({
    where: { id: providerId },
    select: { slug: true },
  });

  if (!provider) {
    throw new Error(`Provider ${providerId} not found`);
  }

  await storeSecret(`provider_${providerId}_api_key`, apiKey, {
    providerId,
    providerSlug: provider.slug,
  });
}
