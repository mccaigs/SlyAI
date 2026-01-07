/**
 * Encryption Service for API Keys and Secrets
 * 
 * SECURITY CRITICAL: This module handles encryption/decryption of sensitive data.
 * Uses AES-256-GCM with unique IVs per secret for authenticated encryption.
 * 
 * REQUIREMENTS:
 * - ENCRYPTION_KEY must be set in environment (32-byte base64-encoded key)
 * - Never log plaintext secrets
 * - Never expose decrypted values in API responses
 */

import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;

export interface EncryptedPayload {
    ciphertext: string;
    iv: string;
    authTag: string;
}

class EncryptionService {
    private encryptionKey: Buffer;

    constructor() {
        const keyEnv = process.env.ENCRYPTION_KEY;
        
        if (!keyEnv) {
            throw new Error(
                "ENCRYPTION_KEY environment variable is not set. " +
                "Generate one with: node -e \"console.log(crypto.randomBytes(32).toString('base64'))\""
            );
        }

        try {
            this.encryptionKey = Buffer.from(keyEnv, "base64");
            
            if (this.encryptionKey.length !== KEY_LENGTH) {
                throw new Error(
                    `ENCRYPTION_KEY must be ${KEY_LENGTH} bytes (base64-encoded). ` +
                    `Current length: ${this.encryptionKey.length} bytes`
                );
            }
        } catch (error) {
            throw new Error(
                "Invalid ENCRYPTION_KEY format. Must be base64-encoded 32-byte key. " +
                `Error: ${error instanceof Error ? error.message : "Unknown error"}`
            );
        }
    }

    encryptSecret(plaintext: string): EncryptedPayload {
        if (!plaintext || plaintext.trim().length === 0) {
            throw new Error("Cannot encrypt empty secret");
        }

        const iv = crypto.randomBytes(IV_LENGTH);
        const cipher = crypto.createCipheriv(ALGORITHM, this.encryptionKey, iv);

        let ciphertext = cipher.update(plaintext, "utf8", "base64");
        ciphertext += cipher.final("base64");

        const authTag = cipher.getAuthTag();

        return {
            ciphertext,
            iv: iv.toString("base64"),
            authTag: authTag.toString("base64"),
        };
    }

    decryptSecret(payload: EncryptedPayload): string {
        if (!payload.ciphertext || !payload.iv || !payload.authTag) {
            throw new Error("Invalid encrypted payload: missing required fields");
        }

        try {
            const iv = Buffer.from(payload.iv, "base64");
            const authTag = Buffer.from(payload.authTag, "base64");
            const decipher = crypto.createDecipheriv(ALGORITHM, this.encryptionKey, iv);
            
            decipher.setAuthTag(authTag);

            let plaintext = decipher.update(payload.ciphertext, "base64", "utf8");
            plaintext += decipher.final("utf8");

            return plaintext;
        } catch (error) {
            throw new Error(
                "Decryption failed. Key may have changed or data is corrupted. " +
                `Error: ${error instanceof Error ? error.message : "Unknown error"}`
            );
        }
    }

    encryptSecretToString(plaintext: string): string {
        const payload = this.encryptSecret(plaintext);
        return JSON.stringify(payload);
    }

    decryptSecretFromString(encryptedString: string): string {
        try {
            const payload = JSON.parse(encryptedString) as EncryptedPayload;
            return this.decryptSecret(payload);
        } catch (error) {
            throw new Error(
                "Failed to parse encrypted secret. " +
                `Error: ${error instanceof Error ? error.message : "Unknown error"}`
            );
        }
    }
}

let encryptionServiceInstance: EncryptionService | null = null;

export function getEncryptionService(): EncryptionService {
    if (!encryptionServiceInstance) {
        encryptionServiceInstance = new EncryptionService();
    }
    return encryptionServiceInstance;
}

export function encryptSecret(plaintext: string): string {
    return getEncryptionService().encryptSecretToString(plaintext);
}

export function decryptSecret(encryptedString: string): string {
    return getEncryptionService().decryptSecretFromString(encryptedString);
}
