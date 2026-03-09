"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { ChatSessionClient } from "./chat-session-client";
import { Loader2 } from "lucide-react";

interface ChatSessionWrapperProps {
  sessionId: string;
}

export function ChatSessionWrapper({ sessionId }: ChatSessionWrapperProps) {
  const sessionData = useQuery(api.chat.getChatSession, {
    sessionId: sessionId as Id<"chatSessions">,
  });

  // Loading state
  if (sessionData === undefined) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Session not found or unauthorized
  if (!sessionData) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Session not found</p>
      </div>
    );
  }

  // Convert messages to the format expected by ChatSessionClient
  const initialMessages = sessionData.messages.map((msg) => ({
    id: msg._id,
    role: msg.role as "user" | "assistant",
    content: msg.content,
  }));

  // Check if this is a new session (only has user message, no assistant response)
  const needsInitialResponse =
    initialMessages.length === 1 && initialMessages[0].role === "user";

  return (
    <ChatSessionClient
      sessionId={sessionId}
      initialMessages={initialMessages}
      autoSendFirst={needsInitialResponse}
    />
  );
}
