import { auth } from "@clerk/nextjs/server";
import { ApiErrors } from "@/lib/api-error";

// GET /api/chat/sessions/:id — Get a chat session with messages
export async function GET() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Chat session retrieval");
}

// DELETE /api/chat/sessions/:id — Delete a chat session
export async function DELETE() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Chat session deletion");
}
