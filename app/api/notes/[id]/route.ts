import { auth } from "@clerk/nextjs/server";
import { ApiErrors } from "@/lib/api-error";

// GET /api/notes/:id — Get a single note
export async function GET() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Notes");
}

// PATCH /api/notes/:id — Update a note
export async function PATCH() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Note editing");
}

// DELETE /api/notes/:id — Delete a note
export async function DELETE() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Note deletion");
}
