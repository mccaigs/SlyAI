import { auth, currentUser } from "@clerk/nextjs/server";
import { SimpleChatInterface } from "@/components/chat/simple-chat-interface";
import { ProjectView } from "@/components/projects/project-view";

export const dynamic = "force-dynamic";

interface ChatPageProps {
  searchParams: Promise<{ projectId?: string; sessionId?: string; new?: string; agent?: string; tool?: string; prompt?: string }>;
}

export default async function ChatPage({ searchParams }: ChatPageProps) {
  const { userId } = await auth();
  const {
    projectId,
    sessionId,
    new: isNewChat,
    agent: agentSlug,
    tool: initialTool,
    prompt: initialPrompt,
  } = await searchParams;

  // Safety check - should be caught by layout, but be defensive
  if (!userId) {
    return (
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center h-full">
        <p className="text-muted-foreground">Please log in to continue.</p>
      </div>
    );
  }

  const clerkUser = await currentUser();
  const userName = clerkUser?.firstName ?? null;
  
  // If we have a projectId but no sessionId and not explicitly requesting new chat,
  // show the project view (like ChatGPT's project workspace)
  if (projectId && !sessionId && !isNewChat) {
    return <ProjectView projectId={projectId} />;
  }

  // Otherwise show the chat interface
  // For standalone chats: projectId will be undefined/null
  // For project chats: projectId will be set
  return (
    <SimpleChatInterface
      userName={userName}
      projectId={projectId || null}
      sessionId={sessionId}
      agentSlug={agentSlug}
      initialTool={initialTool}
      initialPrompt={initialPrompt}
    />
  );
}
