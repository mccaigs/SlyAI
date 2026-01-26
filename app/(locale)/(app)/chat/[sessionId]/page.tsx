import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import { ChatSessionClient } from "./chat-session-client";

export const dynamic = "force-dynamic";

interface ChatSessionPageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function ChatSessionPage({ params }: ChatSessionPageProps) {
  const { sessionId } = await params;
  const session = await auth();

  if (!session?.user?.email) {
    redirect("/login");
  }

  // Fetch the chat session with messages
  const chatSession = await prisma.chatSession.findUnique({
    where: { id: sessionId },
    include: {
      ChatMessage: {
        orderBy: { createdAt: "asc" },
      },
      User: {
        select: { email: true },
      },
    },
  });

  // Check if session exists and belongs to user
  if (!chatSession) {
    notFound();
  }

  if (chatSession.User.email !== session.user.email) {
    notFound();
  }

  // Convert messages to the format expected by ChatInterface
  const initialMessages = chatSession.ChatMessage.map((msg) => ({
    id: msg.id,
    role: msg.role as "user" | "assistant",
    content: msg.content,
  }));

  // Check if this is a new session (only has user message, no assistant response)
  const needsInitialResponse = 
    initialMessages.length === 1 && 
    initialMessages[0].role === "user";

  return (
    <ChatSessionClient 
      sessionId={sessionId} 
      initialMessages={initialMessages}
      autoSendFirst={needsInitialResponse}
    />
  );
}
