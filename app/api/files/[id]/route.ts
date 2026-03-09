import { auth } from "@clerk/nextjs/server";
import { ApiErrors } from "@/lib/api-error";

// GET /api/files/:id — Get file details/preview
export async function GET() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("File preview");
}

// DELETE /api/files/:id — Delete a file
export async function DELETE() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("File deletion");
}
