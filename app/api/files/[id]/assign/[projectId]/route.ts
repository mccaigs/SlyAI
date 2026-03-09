import { auth } from "@clerk/nextjs/server";
import { ApiErrors } from "@/lib/api-error";

// DELETE /api/files/:id/assign/:projectId — Remove file from project
export async function DELETE() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("File unassignment");
}
