import { auth } from "@clerk/nextjs/server";
import { ApiErrors } from "@/lib/api-error";

// POST /api/files/upload — Upload a file
export async function POST() {
  const { userId } = await auth();
  if (!userId) return ApiErrors.unauthorized();

  return ApiErrors.notImplemented("File upload");
}
