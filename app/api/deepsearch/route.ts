import { auth } from "@clerk/nextjs/server";
import { ApiErrors } from "@/lib/api-error";

// POST /api/deepsearch — Execute a deep search query
export async function POST() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("DeepSearch");
}
