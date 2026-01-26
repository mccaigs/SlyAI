import { fetchQuery } from "convex/nextjs";
import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { api } from "@/convex/_generated/api";
import { prisma } from "@/lib/prisma";

export type ConvexAuthSession = {
  user: {
    id: string;
    email: string;
    role?: string;
  };
} | null;

export async function auth(): Promise<ConvexAuthSession> {
  const token = await convexAuthNextjsToken();
  
  if (!token) {
    return null;
  }

  const convexUser = await fetchQuery(
    api.users.getCurrentUser,
    {},
    { token }
  );

  if (!convexUser) {
    return null;
  }

  const dbUser = await prisma.user.findUnique({
    where: { email: convexUser.email },
    select: { id: true, email: true, role: true },
  });

  if (!dbUser) {
    return null;
  }

  return {
    user: {
      id: dbUser.id,
      email: dbUser.email,
      role: dbUser.role || undefined,
    },
  };
}
