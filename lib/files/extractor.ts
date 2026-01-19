import { fileStorage } from './storage';

type PdfParseResult = {
  text: string;
};

type PdfParse = (buffer: Buffer) => Promise<PdfParseResult>;

export interface ExtractionResult {
  text: string;
  success: boolean;
  error?: string;
}

export async function extractText(storageKey: string, mimeType: string): Promise<ExtractionResult> {
  try {
    const buffer = await fileStorage.read(storageKey);

    switch (mimeType) {
      case 'application/pdf':
        return extractPdfText(buffer);
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        return extractDocxText(buffer);
      case 'text/plain':
      case 'text/markdown':
        return extractPlainText(buffer);
      default:
        return { text: '', success: false, error: `Unsupported file type: ${mimeType}` };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return { text: '', success: false, error: message };
  }
}

async function extractPdfText(buffer: Buffer): Promise<ExtractionResult> {
  try {
    // Dynamic import to avoid issues if pdf-parse is not installed
    const pdfParseModule = await import('pdf-parse');
    const pdfParse = ("default" in pdfParseModule ? pdfParseModule.default : pdfParseModule) as unknown as PdfParse;
    const data = await pdfParse(buffer);
    const text = normalizeText(data.text);
    return { text, success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'PDF extraction failed';
    return { text: '', success: false, error: message };
  }
}

async function extractDocxText(buffer: Buffer): Promise<ExtractionResult> {
  try {
    // Dynamic import to avoid issues if mammoth is not installed
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ buffer });
    const text = normalizeText(result.value);
    return { text, success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'DOCX extraction failed';
    return { text: '', success: false, error: message };
  }
}

function extractPlainText(buffer: Buffer): ExtractionResult {
  try {
    const text = normalizeText(buffer.toString('utf-8'));
    return { text, success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Text extraction failed';
    return { text: '', success: false, error: message };
  }
}

function normalizeText(text: string): string {
  return text
    // Normalize line endings
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Collapse multiple newlines to max 2
    .replace(/\n{3,}/g, '\n\n')
    // Collapse multiple spaces to single space
    .replace(/[ \t]+/g, ' ')
    // Trim lines
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    // Final trim
    .trim();
}

export function chunkText(text: string, maxChunkSize: number = 50000): string[] {
  if (text.length <= maxChunkSize) {
    return [text];
  }

  const chunks: string[] = [];
  let currentChunk = '';
  const paragraphs = text.split('\n\n');

  for (const paragraph of paragraphs) {
    if (currentChunk.length + paragraph.length + 2 > maxChunkSize) {
      if (currentChunk) {
        chunks.push(currentChunk.trim());
      }
      // If a single paragraph is too large, split it
      if (paragraph.length > maxChunkSize) {
        const words = paragraph.split(' ');
        currentChunk = '';
        for (const word of words) {
          if (currentChunk.length + word.length + 1 > maxChunkSize) {
            chunks.push(currentChunk.trim());
            currentChunk = word;
          } else {
            currentChunk += (currentChunk ? ' ' : '') + word;
          }
        }
      } else {
        currentChunk = paragraph;
      }
    } else {
      currentChunk += (currentChunk ? '\n\n' : '') + paragraph;
    }
  }

  if (currentChunk) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}

export function calculateRelevanceScore(text: string, query: string): number {
  if (!query.trim()) return 0;

  const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  const textLower = text.toLowerCase();

  let score = 0;
  for (const term of queryTerms) {
    const regex = new RegExp(term, 'gi');
    const matches = textLower.match(regex);
    if (matches) {
      score += matches.length;
    }
  }

  // Normalize by text length to avoid bias toward longer texts
  return score / Math.sqrt(text.length);
}
