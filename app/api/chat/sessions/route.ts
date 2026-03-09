import { auth } from "@clerk/nextjs/server";
import { ApiErrors } from "@/lib/api-error";

// GET /api/chat/sessions — List chat sessions (supports ?standalone=true&limit=N)
export async function GET() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Chat sessions");
}
