import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AuthenticatedHero } from "@/components/home/authenticated-hero";

export default async function ChatPage() {
  const session = await auth();
  
  // Fetch user profile for personalisation
  const user = await prisma.user.findUnique({
    where: { email: session?.user?.email! },
    include: { userProfile: true },
  });

  const userName = user?.name || session?.user?.email?.split("@")[0] || null;
  const userProfile = user?.userProfile;

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
      <AuthenticatedHero
        userName={userName}
        educationalStage={userProfile?.educationalStage}
        primarySubject={userProfile?.primarySubject}
        learningGoals={userProfile?.learningGoals}
        challengingTopics={userProfile?.challengingTopics}
      />
    </div>
  );
}
