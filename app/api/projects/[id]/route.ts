import { auth } from "@clerk/nextjs/server";
import { fetchMutation, fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { ApiErrors } from "@/lib/api-error";
import { NextResponse } from "next/server";

// GET /api/projects/:id — Get a single project
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const { userId } = session;
  if (!userId) return ApiErrors.unauthorized();

  const token = await session.getToken({ template: "convex" });
  if (!token) return ApiErrors.internal("Convex token not available");

  try {
    const { id } = await params;
    const workspace = await fetchQuery(
      api.workspaces.getWorkspace,
      { workspaceId: id as any },
      { token }
    );

    if (!workspace) {
      return ApiErrors.notFound("Project");
    }

    return NextResponse.json(workspace);
  } catch (error) {
    console.error("Failed to get project:", error);
    return ApiErrors.internal("Failed to get project");
  }
}

// PATCH /api/projects/:id — Update a project
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const { userId } = session;
  if (!userId) return ApiErrors.unauthorized();

  const token = await session.getToken({ template: "convex" });
  if (!token) return ApiErrors.internal("Convex token not available");

  try {
    const { id } = await params;
    const body = await request.json();
    const { name, description, color, icon } = body;

    await fetchMutation(
      api.workspaces.updateWorkspace,
      {
        workspaceId: id as any,
        name,
        description,
        color,
        icon,
      },
      { token }
    );

    // Fetch updated workspace
    const workspace = await fetchQuery(
      api.workspaces.getWorkspace,
      { workspaceId: id as any },
      { token }
    );

    if (!workspace) {
      return ApiErrors.notFound("Project");
    }

    return NextResponse.json(workspace);
  } catch (error) {
    console.error("Failed to update project:", error);
    return ApiErrors.internal("Failed to update project");
  }
}

// DELETE /api/projects/:id — Delete a project
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const { userId } = session;
  if (!userId) return ApiErrors.unauthorized();

  const token = await session.getToken({ template: "convex" });
  if (!token) return ApiErrors.internal("Convex token not available");

  try {
    const { id } = await params;
    await fetchMutation(
      api.workspaces.deleteWorkspace,
      { workspaceId: id as any },
      { token }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete project:", error);
    return ApiErrors.internal("Failed to delete project");
  }
}
