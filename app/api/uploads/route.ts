import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { auth } from "@/lib/auth";
import { requireActiveSubscription } from "@/lib/subscription";

export const runtime = "nodejs";

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  // Guard: Require active subscription for uploads
  // This costs storage space
  const hasAccess = await requireActiveSubscription(session.user.id);
  if (!hasAccess) {
    return NextResponse.json(
      { error: "Active subscription required", code: "SUBSCRIPTION_REQUIRED" },
      { status: 402 }
    );
  }

  const formData = await req.formData();
  const files = formData.getAll("files");

  if (!files.length) {
    return NextResponse.json({ error: "No files provided" }, { status: 400 });
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadDir, { recursive: true });

  const uploaded: UploadedFile[] = [];

  for (const entry of files) {
    if (!(entry instanceof File)) {
      continue;
    }

    const id = randomUUID();
    const safeName = entry.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const fileName = `${id}-${safeName}`;
    const filePath = path.join(uploadDir, fileName);

    const arrayBuffer = await entry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await writeFile(filePath, buffer);

    uploaded.push({
      id,
      name: entry.name,
      size: entry.size,
      type: entry.type,
      url: `/uploads/${fileName}`,
    });
  }

  return NextResponse.json({ files: uploaded satisfies UploadedFile[] });
}
