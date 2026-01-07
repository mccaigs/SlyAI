# Security Module

## API Key Encryption

All API keys are encrypted at rest using AES-256-GCM with unique initialization vectors per secret.

### Setup

1. Generate an encryption key:
```bash
node -e "console.log(crypto.randomBytes(32).toString('base64'))"
```

2. Add to your `.env`:
```env
ENCRYPTION_KEY="your-base64-encoded-key-here"
```

### Migration

If you have existing plaintext API keys in the database, run the migration script:

```bash
npx tsx scripts/migrate-encrypt-api-keys.ts
```

### Security Properties

- **Algorithm**: AES-256-GCM (authenticated encryption)
- **IV**: Unique 12-byte IV per secret
- **Auth Tag**: 16-byte authentication tag
- **Key Size**: 32 bytes (256 bits)

### Usage

```typescript
import { encryptSecret, decryptSecret } from "@/lib/security/encryption";

// Encrypt before storing
const encrypted = encryptSecret("sk-plaintext-key");
await prisma.apiProvider.update({
  where: { id },
  data: { apiKey: encrypted }
});

// Decrypt only at execution time
const provider = await prisma.apiProvider.findUnique({ where: { id } });
const plaintext = decryptSecret(provider.apiKey);
```

### Security Rules

1. **Never log plaintext secrets**
2. **Never expose decrypted values in API responses**
3. **Only decrypt at execution time**
4. **Rotate encryption key periodically**
5. **Backup encryption key securely**

### Key Rotation

To rotate the encryption key:

1. Generate a new key
2. Update `ENCRYPTION_KEY` in environment
3. Re-run migration script to re-encrypt all secrets
4. Verify all providers work correctly
