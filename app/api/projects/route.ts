import { auth } from "@clerk/nextjs/server";
import { fetchMutation, fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { ApiErrors } from "@/lib/api-error";
import { NextResponse } from "next/server";

// GET /api/projects — List user's projects
export async function GET() {
  const session = await auth();
  const { userId } = session;
  if (!userId) return ApiErrors.unauthorized();

  const token = await session.getToken({ template: "convex" });
  if (!token) return ApiErrors.internal("Convex token not available");

  try {
    const workspaces = await fetchQuery(
      api.workspaces.listMyWorkspaces,
      {},
      { token }
    );

    // Transform workspaces to projects format with id field
    const projects = workspaces.map((ws) => ({
      id: ws._id,
      name: ws.name,
      icon: ws.icon || null,
      color: ws.color || null,
      memoryScope: ws.memoryScope || "PROJECT_ONLY",
      isDefault: false,
      systemPrompt: null,
      instructions: null,
    }));

    return NextResponse.json(projects);
  } catch (error) {
    console.error("Failed to list projects:", error);
    return ApiErrors.internal("Failed to list projects");
  }
}

// POST /api/projects — Create a new project
export async function POST(request: Request) {
  const session = await auth();
  const { userId } = session;
  if (!userId) return ApiErrors.unauthorized();

  const token = await session.getToken({ template: "convex" });
  if (!token) return ApiErrors.internal("Convex token not available");

  try {
    const body = await request.json();
    const { name, icon, color, memoryScope } = body;

    console.log("Creating project with:", { name, icon, color, memoryScope });

    if (!name || typeof name !== "string") {
      return ApiErrors.badRequest("Name is required");
    }

    if (memoryScope && !["PROJECT_ONLY", "GLOBAL"].includes(memoryScope)) {
      return ApiErrors.badRequest("memoryScope must be PROJECT_ONLY or GLOBAL");
    }

    const workspaceId = await fetchMutation(
      api.workspaces.createWorkspace,
      {
        name,
        icon,
        color,
        memoryScope: memoryScope || "PROJECT_ONLY",
      },
      { token }
    );

    console.log("Created workspace with ID:", workspaceId);

    // Fetch the created workspace to return full details
    const workspace = await fetchQuery(
      api.workspaces.getWorkspace,
      { workspaceId },
      { token }
    );

    if (!workspace) {
      console.error("Failed to retrieve workspace after creation:", workspaceId);
      return ApiErrors.internal("Failed to retrieve created project");
    }

    console.log("Successfully created project:", workspace);

    return NextResponse.json({
      id: workspace._id,
      name: workspace.name,
      icon: workspace.icon,
      color: workspace.color,
      memoryScope: workspace.memoryScope,
    });
  } catch (error) {
    console.error("Failed to create project:", error);
    return ApiErrors.internal("Failed to create project.");
  }
}
