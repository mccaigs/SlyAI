"use server";

import prisma from "@/lib/prisma";
import { generateId, generateTimestamp } from "@/lib/id-utils";

import { auth } from "@/lib/convex-auth-server";
import { requireActiveSubscription } from "@/lib/subscription";

export async function getChatSessions() {
  const session = await auth();
  if (!session?.user?.id) return [];

  // Query chat sessions with their message count
  const sessions = await prisma.chatSession.findMany({
    where: { userId: session.user.id },
    include: {
      _count: {
        select: { ChatMessage: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return sessions;
}

export async function createChatSession(title?: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");

  const hasAccess = await requireActiveSubscription(session.user.id);
  if (!hasAccess) throw new Error("Subscription required");

  const sessionData = await prisma.chatSession.create({
    data: {
      id: generateId(),
      title,
      userId: session.user.id,
      updatedAt: generateTimestamp(),
    },
  });

  return sessionData;
}
