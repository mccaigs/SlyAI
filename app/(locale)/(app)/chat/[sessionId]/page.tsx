import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { ChatSessionWrapper } from "./chat-session-wrapper";

export const dynamic = "force-dynamic";

interface ChatSessionPageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function ChatSessionPage({ params }: ChatSessionPageProps) {
  const { sessionId } = await params;
  const { userId } = await auth();

  if (!userId) {
    redirect("/login");
  }

  // ChatSessionWrapper is a client component that fetches session data from Convex
  return <ChatSessionWrapper sessionId={sessionId} />;
}
