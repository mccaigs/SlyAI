"use server";

/**
 * Server Actions
 * 
 * NOTE: Chat operations now use Convex directly via hooks.
 * This file is kept for any remaining server actions that don't involve chat.
 */

import { auth } from "@clerk/nextjs/server";

export async function getAuthSession() {
  const { userId } = await auth();
  return userId ? { userId } : null;
}
