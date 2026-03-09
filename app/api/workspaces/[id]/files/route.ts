import { auth } from "@clerk/nextjs/server";
import { ApiErrors } from "@/lib/api-error";

// GET /api/workspaces/:id/files — List workspace files
export async function GET() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Workspace files");
}

// DELETE /api/workspaces/:id/files — Remove a file from workspace
export async function DELETE() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Workspace file removal");
}
