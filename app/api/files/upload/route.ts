import { auth } from '@/lib/convex-auth-server';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { fileStorage, isValidFileType, isValidFileSize, MAX_FILE_SIZE, SUPPORTED_MIME_TYPES } from '@/lib/files/storage';
import { extractText } from '@/lib/files/extractor';

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Validate file type
    if (!isValidFileType(file.type)) {
      return NextResponse.json(
        { 
          error: 'Unsupported file type', 
          supported: SUPPORTED_MIME_TYPES,
          received: file.type 
        }, 
        { status: 400 }
      );
    }

    // Validate file size
    if (!isValidFileSize(file.size)) {
      return NextResponse.json(
        { 
          error: 'File too large', 
          maxSize: MAX_FILE_SIZE,
          received: file.size 
        }, 
        { status: 400 }
      );
    }

    // Read file buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Store file
    const { storageKey, size } = await fileStorage.save(buffer, file.name, file.type);

    // Create database record
    const fileRecord = await prisma.file.create({
      data: {
        userId: session.user.id,
        name: file.name,
        mimeType: file.type,
        size,
        storageKey,
      },
    });

    // Extract text asynchronously (don't block response)
    extractText(storageKey, file.type).then(async (result) => {
      if (result.success && result.text) {
        await prisma.file.update({
          where: { id: fileRecord.id },
          data: { extractedText: result.text },
        });
      } else if (result.error) {
        console.error(`Text extraction failed for ${fileRecord.id}:`, result.error);
      }
    }).catch(console.error);

    return NextResponse.json({
      id: fileRecord.id,
      name: fileRecord.name,
      mimeType: fileRecord.mimeType,
      size: fileRecord.size,
      createdAt: fileRecord.createdAt,
    }, { status: 201 });

  } catch (err) {
    console.error('File upload error:', err);
    return NextResponse.json(
      { error: 'Failed to upload file' },
      { status: 500 }
    );
  }
}

export const config = {
  api: {
    bodyParser: false,
  },
};
