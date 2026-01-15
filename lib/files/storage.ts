import { promises as fs } from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

const UPLOAD_DIR = process.env.FILE_UPLOAD_DIR || './uploads';

export interface StorageResult {
  storageKey: string;
  size: number;
}

export interface FileStorage {
  save(buffer: Buffer, originalName: string, mimeType: string): Promise<StorageResult>;
  read(storageKey: string): Promise<Buffer>;
  delete(storageKey: string): Promise<void>;
  getPath(storageKey: string): string;
}

class LocalFileStorage implements FileStorage {
  private uploadDir: string;

  constructor(uploadDir: string = UPLOAD_DIR) {
    this.uploadDir = uploadDir;
  }

  private async ensureDir(): Promise<void> {
    try {
      await fs.access(this.uploadDir);
    } catch {
      await fs.mkdir(this.uploadDir, { recursive: true });
    }
  }

  async save(buffer: Buffer, originalName: string, mimeType: string): Promise<StorageResult> {
    await this.ensureDir();

    const ext = path.extname(originalName) || this.getExtFromMime(mimeType);
    const fileName = `${randomUUID()}${ext}`;
    const filePath = path.join(this.uploadDir, fileName);

    await fs.writeFile(filePath, buffer);

    return {
      storageKey: fileName,
      size: buffer.length,
    };
  }

  async read(storageKey: string): Promise<Buffer> {
    const filePath = this.getPath(storageKey);
    return fs.readFile(filePath);
  }

  async delete(storageKey: string): Promise<void> {
    const filePath = this.getPath(storageKey);
    try {
      await fs.unlink(filePath);
    } catch (err) {
      // File might not exist, that's okay
      console.warn(`Failed to delete file ${storageKey}:`, err);
    }
  }

  getPath(storageKey: string): string {
    return path.join(this.uploadDir, storageKey);
  }

  private getExtFromMime(mimeType: string): string {
    const mimeToExt: Record<string, string> = {
      'application/pdf': '.pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
      'text/plain': '.txt',
      'text/markdown': '.md',
    };
    return mimeToExt[mimeType] || '';
  }
}

// Export singleton instance
export const fileStorage: FileStorage = new LocalFileStorage();

// Supported file types
export const SUPPORTED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
] as const;

export const SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'] as const;

// Max file size: 20MB
export const MAX_FILE_SIZE = 20 * 1024 * 1024;

export function isValidFileType(mimeType: string): boolean {
  return SUPPORTED_MIME_TYPES.includes(mimeType as typeof SUPPORTED_MIME_TYPES[number]);
}

export function isValidFileSize(size: number): boolean {
  return size > 0 && size <= MAX_FILE_SIZE;
}

export function getFileTypeLabel(mimeType: string): string {
  const labels: Record<string, string> = {
    'application/pdf': 'PDF',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
    'text/plain': 'TXT',
    'text/markdown': 'MD',
  };
  return labels[mimeType] || 'Unknown';
}
