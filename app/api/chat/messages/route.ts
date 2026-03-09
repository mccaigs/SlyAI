import { auth } from "@clerk/nextjs/server";
import { ApiErrors } from "@/lib/api-error";

// POST /api/chat/messages — Save a chat message
export async function POST() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Chat message saving");
}
