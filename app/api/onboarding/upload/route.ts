import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import { ALLOWED_FILE_TYPES, MAXIMUM_FILE_SIZE_MB } from "@/lib/onboarding/types";

const MAX_FILE_SIZE = MAXIMUM_FILE_SIZE_MB * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Ensure user profile exists
    let userProfile = await prisma.userProfile.findUnique({
      where: { userId: user.id },
    });

    if (!userProfile) {
      userProfile = await prisma.userProfile.create({
        data: {
          id: generateId(),
          userId: user.id,
          updatedAt: new Date(),
        },
      });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file type
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Please upload PDF, DOCX, or TXT files." },
        { status: 400 }
      );
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File too large. Maximum size is ${MAXIMUM_FILE_SIZE_MB}MB.` },
        { status: 400 }
      );
    }

    // Read file content
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Extract text based on file type
    let content = "";
    
    if (file.type === "text/plain") {
      content = buffer.toString("utf-8");
    } else if (file.type === "application/pdf") {
      // Extract text from PDF using basic approach
      // In production, use pdf-parse or similar library
      content = extractTextFromPdfBuffer(buffer);
    } else if (
      file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      // Extract text from DOCX
      // In production, use mammoth.js or similar library
      content = extractTextFromDocxBuffer(buffer);
    }

    // Calculate word count
    const wordCount = countWords(content);

    if (wordCount < 10) {
      return NextResponse.json(
        { error: "Could not extract sufficient text from the file. Please try a different file." },
        { status: 400 }
      );
    }

    // Store writing sample
    const sample = await prisma.writingSample.create({
      data: {
        userId: userProfile.userId,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        content,
        wordCount,
      },
    });

    return NextResponse.json({
      id: sample.id,
      fileName: sample.fileName,
      fileType: sample.fileType,
      fileSize: sample.fileSize,
      wordCount: sample.wordCount,
      uploadedAt: sample.uploadedAt,
    });
  } catch (error) {
    console.error("Failed to upload file:", error);
    return NextResponse.json(
      { error: "Failed to upload file" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await auth();

    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const sampleId = searchParams.get("id");

    if (!sampleId) {
      return NextResponse.json({ error: "Sample ID required" }, { status: 400 });
    }

    // Verify ownership and delete
    const sample = await prisma.writingSample.findFirst({
      where: {
        id: sampleId,
        userId: user.id,
      },
    });

    if (!sample) {
      return NextResponse.json({ error: "Sample not found" }, { status: 404 });
    }

    await prisma.writingSample.delete({
      where: { id: sampleId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete sample:", error);
    return NextResponse.json(
      { error: "Failed to delete sample" },
      { status: 500 }
    );
  }
}

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0).length;
}

function extractTextFromPdfBuffer(buffer: Buffer): string {
  // Basic PDF text extraction
  // This is a simplified approach - in production use pdf-parse
  const text = buffer.toString("utf-8");
  
  // Try to extract text streams from PDF
  const textMatches: string[] = [];
  const streamRegex = /stream[\r\n]+([\s\S]*?)[\r\n]+endstream/g;
  let match;
  
  while ((match = streamRegex.exec(text)) !== null) {
    // Try to decode text from stream
    const streamContent = match[1];
    // Extract visible text (simplified)
    const textContent = streamContent
      .replace(/[^\x20-\x7E\r\n]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (textContent.length > 20) {
      textMatches.push(textContent);
    }
  }
  
  // Also try to extract text between parentheses (PDF text objects)
  const parenRegex = /\(([^)]+)\)/g;
  while ((match = parenRegex.exec(text)) !== null) {
    const content = match[1].replace(/\\/g, "");
    if (content.length > 2 && /[a-zA-Z]/.test(content)) {
      textMatches.push(content);
    }
  }
  
  return textMatches.join(" ").replace(/\s+/g, " ").trim();
}

function extractTextFromDocxBuffer(buffer: Buffer): string {
  // Basic DOCX text extraction
  // DOCX is a ZIP file containing XML
  const text = buffer.toString("utf-8");
  
  // Extract text from XML content
  const textContent: string[] = [];
  
  // Look for <w:t> tags which contain text in DOCX
  const textRegex = /<w:t[^>]*>([^<]+)<\/w:t>/g;
  let match;
  
  while ((match = textRegex.exec(text)) !== null) {
    textContent.push(match[1]);
  }
  
  // If no XML tags found, try plain text extraction
  if (textContent.length === 0) {
    // Fall back to extracting readable text
    const readable = text
      .replace(/[^\x20-\x7E\r\n]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return readable;
  }
  
  return textContent.join(" ").trim();
}
