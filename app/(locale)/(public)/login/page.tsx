import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { userId, redirectToSignIn } = await auth();
  const { callbackUrl } = await searchParams;

  // Already signed in — go to post-login routing
  if (userId) {
    redirect((callbackUrl || "/post-login") as any);
  }

  // Not signed in — delegate to Clerk's managed sign-in flow
  return redirectToSignIn(
    callbackUrl
      ? { returnBackUrl: callbackUrl }
      : undefined,
  );
}
