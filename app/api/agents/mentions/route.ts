import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/agents/mentions
 * Returns a lightweight list of agents for @mention autocomplete
 */
export async function GET(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q")?.toLowerCase() || "";

    const agents = await prisma.agent.findMany({
      where: {
        status: "active",
        OR: [
          { userId: user.id },
          { isPrebuilt: true },
        ],
        ...(query && {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { slug: { contains: query, mode: "insensitive" } },
          ],
        }),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        icon: true,
        color: true,
        description: true,
        category: true,
        isPrebuilt: true,
      },
      orderBy: [
        { isPrebuilt: "desc" },
        { usageCount: "desc" },
      ],
      take: 10,
    });

    return NextResponse.json({ agents });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (_error) {
    return NextResponse.json({ error: "Failed to fetch agents" }, { status: 500 });
  }
}
