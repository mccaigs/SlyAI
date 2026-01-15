import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SimpleChatInterface } from "@/components/chat/simple-chat-interface";
import { ProjectView } from "@/components/projects/project-view";

interface ChatPageProps {
  searchParams: Promise<{ projectId?: string; sessionId?: string; new?: string }>;
}

export default async function ChatPage({ searchParams }: ChatPageProps) {
  const session = await auth();
  const { projectId, sessionId, new: isNewChat } = await searchParams;

  // Safety check - should be caught by layout, but be defensive
  if (!session?.user?.email) {
    return (
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center h-full">
        <p className="text-muted-foreground">Please log in to continue.</p>
      </div>
    );
  }

  // Fetch user profile for personalisation
  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { userProfile: true },
  });

  const userName = user?.name || session.user.email.split("@")[0] || null;
  const userProfile = user?.userProfile;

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
      educationalStage={userProfile?.educationalStage}
      primarySubject={userProfile?.primarySubject}
      challengingTopics={userProfile?.challengingTopics}
      projectId={projectId || null}
      sessionId={sessionId}
    />
  );
}
