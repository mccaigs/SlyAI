import { auth } from "@clerk/nextjs/server";
import { ApiErrors } from "@/lib/api-error";

// POST /api/workspaces/:id/chat — Workspace AI chat
export async function POST() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("Workspace chat");
}
