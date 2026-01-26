import { notFound } from "next/navigation";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { AgentWorkspace } from "@/components/agents";

export const dynamic = "force-dynamic";

interface AgentPageProps {
  params: Promise<{ slug: string }>;
}

export default async function AgentPage({ params }: AgentPageProps) {
  const { slug } = await params;
  const session = await auth();

  if (!session?.user?.email) {
    notFound();
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });

  if (!user) {
    notFound();
  }

  // Find agent by slug (lookup by slug)
  const agent = await prisma.agent.findFirst({
    where: {
      slug,
      OR: [
        { userId: user.id },
        { isPrebuilt: true },
      ],
    },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      icon: true,
      color: true,
      systemPrompt: true,
      welcomeMessage: true,
      category: true,
      tags: true,
      tone: true,
      academicLevel: true,
      allowedTools: true,
      status: true,
      isPrebuilt: true,
      userId: true,
    },
  });

  if (!agent) {
    notFound();
  }

  // Increment usage count
  await prisma.agent.update({
    where: { id: agent.id },
    data: { usageCount: { increment: 1 } },
  });

  return (
    <AgentWorkspace
      agent={{
        ...agent,
        isOwner: agent.userId === user.id,
      }}
    />
  );
}
