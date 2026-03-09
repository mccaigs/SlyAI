import { auth } from "@clerk/nextjs/server";
import { ApiErrors } from "@/lib/api-error";

// POST /api/workspaces/join — Join a workspace via invite code
export async function POST() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Workspace joining");
}

// DELETE /api/workspaces/join — Leave a workspace
export async function DELETE() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Workspace leaving");
}
