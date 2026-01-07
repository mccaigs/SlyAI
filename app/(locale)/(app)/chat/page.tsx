import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SimpleChatInterface } from "@/components/chat/simple-chat-interface";

export default async function ChatPage() {
  const session = await auth();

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

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden h-full">
      <SimpleChatInterface
        userName={userName}
        educationalStage={userProfile?.educationalStage}
        primarySubject={userProfile?.primarySubject}
        challengingTopics={userProfile?.challengingTopics}
      />
    </div>
  );
}
