/**
 * Centralized ID generation utilities
 * 
 * TEMPORARY WORKAROUND:
 * These utilities exist because the Prisma client cannot be regenerated while
 * the dev server is running (Windows file lock on query_engine-windows.dll.node).
 * 
 * REMOVAL INSTRUCTIONS:
 * 1. Stop the dev server: Ctrl+C
 * 2. Run: npx prisma generate
 * 3. Restart: npm run dev
 * 4. Remove all uses of generateId() from server routes
 * 5. Delete this file
 * 
 * After regeneration, Prisma will auto-generate IDs via @default(cuid())
 */

/**
 * Generate a unique ID for database entities.
 * Uses crypto.randomUUID() which is available in Node.js 14.17+ and all modern runtimes.
 * 
 * @returns A UUID v4 string
 */
export function generateId(): string {
    return crypto.randomUUID();
}

/**
 * Generate current timestamp for updatedAt fields.
 * 
 * TEMPORARY: Required until Prisma client recognizes @updatedAt directive.
 * 
 * @returns Current Date object
 */
export function generateTimestamp(): Date {
    return new Date();
}
