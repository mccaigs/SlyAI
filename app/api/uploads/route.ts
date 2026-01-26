import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { canUse, incrementUsage, formatEntitlementError } from "@/lib/entitlements";
import { uploadFile, FileLimitError } from "@/lib/files/file-service";
import { Logger } from "@/lib/observability/logger";
import { generateId } from "@/lib/id-utils";

export const runtime = "nodejs";

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
}

export async function POST(req: Request) {
  const requestId = generateId();
  const logger = new Logger({
    requestId,
    route: "/api/uploads",
    method: "POST",
  });

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  const userId = session.user.id;
  const userLogger = logger.withContext({ userId });

  // Check entitlement BEFORE processing files
  const entitlement = await canUse(userId, "file_upload");
  if (!entitlement.allowed) {
    const errorMessage = formatEntitlementError(entitlement, "File uploads");
    userLogger.warn("File upload blocked by entitlement", { reason: entitlement.reason });
    return NextResponse.json(
      { 
        error: errorMessage, 
        code: entitlement.reason === "no_subscription" ? "SUBSCRIPTION_REQUIRED" : "LIMIT_REACHED",
        remaining: entitlement.remaining,
        limit: entitlement.limit,
        used: entitlement.used,
      },
      { status: 402 }
    );
  }

  const formData = await req.formData();
  const files = formData.getAll("files");

  if (!files.length) {
    return NextResponse.json({ error: "No files provided" }, { status: 400 });
  }

  // Check if user has enough remaining uploads for all files
  if (files.length > entitlement.remaining) {
    return NextResponse.json(
      { 
        error: `You can only upload ${entitlement.remaining} more file(s) this month. You're trying to upload ${files.length}.`,
        code: "LIMIT_EXCEEDED",
        remaining: entitlement.remaining,
        requested: files.length,
      },
      { status: 400 }
    );
  }

  const uploaded: UploadedFile[] = [];
  const errors: { name: string; error: string }[] = [];

  for (const entry of files) {
    if (!(entry instanceof File)) {
      continue;
    }

    try {
      const arrayBuffer = await entry.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const file = await uploadFile({
        userId,
        filename: entry.name,
        mimeType: entry.type,
        fileSize: entry.size,
        content: buffer,
        logger: userLogger,
      });

      // Increment usage after successful upload
      await incrementUsage(userId, "file_upload");

      uploaded.push({
        id: file.id,
        name: file.originalName,
        size: file.fileSize,
        type: file.mimeType,
      });

      userLogger.info("File uploaded successfully", { fileId: file.id, filename: entry.name });
    } catch (error) {
      if (error instanceof FileLimitError) {
        errors.push({ name: entry.name, error: error.message });
        userLogger.warn("File upload failed due to limit", { filename: entry.name, limitType: error.limitType });
      } else {
        errors.push({ name: entry.name, error: "Upload failed" });
        userLogger.error("File upload failed", error instanceof Error ? error : undefined, { filename: entry.name });
      }
    }
  }

  if (uploaded.length === 0 && errors.length > 0) {
    return NextResponse.json(
      { error: "All uploads failed", errors },
      { status: 400 }
    );
  }

  return NextResponse.json({ 
    files: uploaded,
    errors: errors.length > 0 ? errors : undefined,
  });
}
