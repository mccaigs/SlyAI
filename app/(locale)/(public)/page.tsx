import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { Hero } from "@/components/home/hero";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth();

  // Fetch user profile for personalisation if logged in
  let userProfile:
    | {
        educationalStage?: string | null;
        primarySubject?: string | null;
        challengingTopics?: string | null;
      }
    | undefined;
  let userName: string | null = null;

  if (session?.user?.email) {
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { userProfile: true },
    });
    userProfile = user?.userProfile
      ? {
          educationalStage: user.userProfile.educationalStage,
          primarySubject: user.userProfile.primarySubject,
          challengingTopics: user.userProfile.challengingTopics,
        }
      : undefined;
    userName = user?.name || session.user.email.split("@")[0];
  }

  return (
    <>
      <Hero
        isAuthenticated={!!session}
        userName={userName}
        userProfile={userProfile}
      />
    </>
  );
}
