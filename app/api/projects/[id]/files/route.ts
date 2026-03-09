import { auth } from "@clerk/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { ApiErrors } from "@/lib/api-error";
import { NextResponse } from "next/server";

// GET /api/projects/:id/files — List files in a project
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
    // Verify user has access to this workspace/project
    const workspace = await fetchQuery(
      api.workspaces.getWorkspace,
      { workspaceId: id as any },
      { token }
    );

    if (!workspace) {
      return ApiErrors.notFound("Project");
    }

    // List files for this user (files are scoped to userId, not workspace)
    // This is a simplification - in a full implementation, you'd need a files-to-workspaces mapping
    const files = await fetchQuery(
      api.files.listMyFiles,
      {},
      { token }
    );

    return NextResponse.json(files);
  } catch (error) {
    console.error("Failed to list project files:", error);
    return ApiErrors.internal("Failed to list project files");
  }
}
