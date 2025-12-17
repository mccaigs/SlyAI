import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import { ChatSessionClient } from "./chat-session-client";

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
      messages: {
        orderBy: { createdAt: "asc" },
      },
      user: {
        select: { email: true },
      },
    },
  });

  // Check if session exists and belongs to user
  if (!chatSession) {
    notFound();
  }

  if (chatSession.user.email !== session.user.email) {
    notFound();
  }

  // Convert messages to the format expected by ChatInterface
  const initialMessages = chatSession.messages.map((msg) => ({
    id: msg.id,
    role: msg.role as "user" | "assistant",
    content: msg.content,
  }));

  // Check if this is a new session (only has user message, no assistant response)
  const needsInitialResponse = 
    initialMessages.length === 1 && 
    initialMessages[0].role === "user";

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <ChatSessionClient 
        sessionId={sessionId} 
        initialMessages={initialMessages}
        autoSendFirst={needsInitialResponse}
      />
    </div>
  );
}
