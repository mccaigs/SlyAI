import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Hero } from "@/components/home/hero";

export default async function HomePage() {
  const session = await auth();

  // Fetch user profile for personalisation if logged in
  let userProfile = null;
  let userName = null;

  if (session?.user?.email) {
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { userProfile: true },
    });
    userProfile = user?.userProfile;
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
