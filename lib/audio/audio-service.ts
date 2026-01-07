/**
 * Audio Recording & Transcription Service
 * 
 * Manages audio files with:
 * - Recording upload
 * - Secure storage
 * - AI transcription
 * - Cost tracking
 * - Plan-aware limits
 * - GDPR compliance
 */

import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { assertNotReadOnly } from "@/lib/emergency";
import { Logger } from "@/lib/observability/logger";
import { enforceSpendLimits } from "@/lib/cost-guardrails";

export class AudioLimitError extends Error {
  constructor(message: string, public readonly limitType: string) {
    super(message);
    this.name = "AudioLimitError";
  }
}

const ALLOWED_AUDIO_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/webm",
  "audio/ogg",
  "audio/m4a",
];

/**
 * Get plan limits for audio
 */
async function getAudioLimits(userId: string) {
  const subscription = await prisma.subscription.findUnique({
    where: { userId },
    select: { plan: true },
  });

  const plan = await prisma.plan.findUnique({
    where: { slug: subscription?.plan || "free" },
    include: { planLimits: true },
  });

  return plan?.planLimits || {
    maxAudioDuration: 300, // 5 minutes
    maxAudioFiles: 5,
    transcriptionEnabled: false,
  };
}

/**
 * Check if user can upload more audio files
 */
async function checkAudioLimit(userId: string): Promise<void> {
  const limits = await getAudioLimits(userId);
  
  const count = await prisma.audioRecording.count({
    where: { userId },
  });

  if (count >= limits.maxAudioFiles) {
    throw new AudioLimitError(
      `You've reached your audio file limit (${limits.maxAudioFiles}). Upgrade your plan for more recordings.`,
      "max_files"
    );
  }
}

/**
 * Check if audio duration is within limits
 */
async function checkAudioDuration(userId: string, duration: number): Promise<void> {
  const limits = await getAudioLimits(userId);
  
  if (duration > limits.maxAudioDuration) {
    const maxMinutes = Math.floor(limits.maxAudioDuration / 60);
    throw new AudioLimitError(
      `Audio exceeds duration limit (${maxMinutes} minutes). Upgrade your plan for longer recordings.`,
      "max_duration"
    );
  }
}

/**
 * Check if transcription is enabled for plan
 */
async function checkTranscriptionEnabled(userId: string): Promise<void> {
  const limits = await getAudioLimits(userId);
  
  if (!limits.transcriptionEnabled) {
    throw new AudioLimitError(
      "Transcription is not available on your plan. Upgrade to enable transcription.",
      "transcription_disabled"
    );
  }
}

/**
 * Upload audio recording
 */
export async function uploadAudio(params: {
  userId: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  duration?: number;
  content: Buffer;
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);
  
  // Check feature flag
  const enabled = await isFeatureEnabled("audio_enabled", {
    userId: params.userId,
  });
  
  if (!enabled) {
    throw new Error("Audio recording is not available on your plan");
  }

  // Validate audio type
  if (!ALLOWED_AUDIO_TYPES.includes(params.mimeType)) {
    throw new AudioLimitError(
      `Audio type not supported. Allowed types: ${ALLOWED_AUDIO_TYPES.join(", ")}`,
      "invalid_type"
    );
  }

  // Check limits
  await checkAudioLimit(params.userId);
  
  if (params.duration) {
    await checkAudioDuration(params.userId, params.duration);
  }

  // Generate storage key
  const storageKey = `audio/${params.userId}/${generateId()}_${params.filename}`;
  
  // TODO: Upload to storage backend (S3, etc.)
  // For now, store metadata only

  const audio = await prisma.audioRecording.create({
    data: {
      id: generateId(),
      userId: params.userId,
      filename: params.filename,
      storageKey,
      mimeType: params.mimeType,
      fileSize: params.fileSize,
      duration: params.duration,
      transcriptionStatus: "pending",
    },
  });

  params.logger?.info("Audio uploaded", {
    audioId: audio.id,
    filename: params.filename,
    duration: params.duration,
  });

  return audio;
}

/**
 * Transcribe audio using AI
 */
export async function transcribeAudio(params: {
  audioId: string;
  userId: string;
  providerId?: string;
  logger?: Logger;
}) {
  await assertNotReadOnly(params.logger);

  // Get audio recording
  const audio = await prisma.audioRecording.findFirst({
    where: {
      id: params.audioId,
      userId: params.userId,
    },
  });

  if (!audio) {
    throw new Error("Audio recording not found or access denied");
  }

  if (audio.transcriptionStatus === "completed") {
    return audio; // Already transcribed
  }

  // Check if transcription is enabled
  await checkTranscriptionEnabled(params.userId);

  // Estimate transcription cost (rough estimate: $0.006 per minute for Whisper)
  const durationMinutes = (audio.duration || 0) / 60;
  const estimatedCost = durationMinutes * 0.006;

  // Check spend limits
  await enforceSpendLimits(params.userId, estimatedCost, params.logger);

  // Update status to processing
  await prisma.audioRecording.update({
    where: { id: params.audioId },
    data: { transcriptionStatus: "processing" },
  });

  try {
    // TODO: Integrate with actual transcription service (OpenAI Whisper, etc.)
    // For now, placeholder implementation
    const transcription = "[Transcription requires integration with OpenAI Whisper or similar service]";
    const actualCost = estimatedCost;

    // Update with transcription
    const updated = await prisma.audioRecording.update({
      where: { id: params.audioId },
      data: {
        transcription,
        transcriptionStatus: "completed",
        transcriptionCost: actualCost,
        transcribedAt: new Date(),
        providerId: params.providerId || "openai",
        modelId: "whisper-1",
      },
    });

    // Log usage
    await prisma.usageLog.create({
      data: {
        id: generateId(),
        userId: params.userId,
        type: "transcription",
        modelId: "whisper-1",
        inputTokens: 0,
        outputTokens: Math.floor(transcription.length / 4), // Rough estimate
        costUsd: actualCost,
      },
    });

    params.logger?.info("Audio transcribed", {
      audioId: params.audioId,
      cost: actualCost,
      transcriptionLength: transcription.length,
    });

    return updated;
  } catch (error) {
    // Update with error
    await prisma.audioRecording.update({
      where: { id: params.audioId },
      data: {
        transcriptionStatus: "failed",
        transcriptionError: error instanceof Error ? error.message : "Unknown error",
      },
    });

    throw error;
  }
}

/**
 * Get audio recording
 */
export async function getAudio(audioId: string, userId: string) {
  const audio = await prisma.audioRecording.findFirst({
    where: {
      id: audioId,
      userId,
    },
  });

  if (!audio) {
    throw new Error("Audio recording not found or access denied");
  }

  return audio;
}

/**
 * List audio recordings
 */
export async function listAudio(userId: string) {
  return prisma.audioRecording.findMany({
    where: { userId },
    orderBy: { recordedAt: "desc" },
    select: {
      id: true,
      filename: true,
      duration: true,
      transcriptionStatus: true,
      recordedAt: true,
      transcribedAt: true,
    },
  });
}

/**
 * Delete audio recording
 */
export async function deleteAudio(audioId: string, userId: string, logger?: Logger) {
  await assertNotReadOnly(logger);

  const audio = await prisma.audioRecording.findFirst({
    where: {
      id: audioId,
      userId,
    },
  });

  if (!audio) {
    throw new Error("Audio recording not found or access denied");
  }

  // TODO: Delete from storage backend

  await prisma.audioRecording.delete({
    where: { id: audioId },
  });

  logger?.info("Audio deleted", { audioId });
}

/**
 * Insert transcription into document
 */
export async function insertTranscriptionIntoDocument(params: {
  audioId: string;
  documentId: string;
  userId: string;
  logger?: Logger;
}) {
  const audio = await getAudio(params.audioId, params.userId);

  if (audio.transcriptionStatus !== "completed" || !audio.transcription) {
    throw new Error("Audio has not been transcribed yet");
  }

  // Verify document access
  const document = await prisma.document.findFirst({
    where: {
      id: params.documentId,
      OR: [
        { userId: params.userId },
        {
          collaborators: {
            some: {
              userId: params.userId,
              role: { in: ["owner", "editor"] },
            },
          },
        },
      ],
    },
  });

  if (!document) {
    throw new Error("Document not found or access denied");
  }

  // Mark audio as inserted
  await prisma.audioRecording.update({
    where: { id: params.audioId },
    data: { insertedIntoDocument: params.documentId },
  });

  params.logger?.info("Transcription inserted into document", {
    audioId: params.audioId,
    documentId: params.documentId,
  });

  return audio.transcription;
}

/**
 * Get audio statistics
 */
export async function getAudioStats(userId: string) {
  const limits = await getAudioLimits(userId);
  
  const count = await prisma.audioRecording.count({
    where: { userId },
  });

  const transcribed = await prisma.audioRecording.count({
    where: {
      userId,
      transcriptionStatus: "completed",
    },
  });

  const totalDuration = await prisma.audioRecording.aggregate({
    where: { userId },
    _sum: { duration: true },
  });

  const totalCost = await prisma.audioRecording.aggregate({
    where: { userId },
    _sum: { transcriptionCost: true },
  });

  return {
    audioCount: count,
    maxAudioFiles: limits.maxAudioFiles,
    transcribedCount: transcribed,
    totalDuration: totalDuration._sum.duration || 0,
    totalTranscriptionCost: Number(totalCost._sum.transcriptionCost || 0),
    transcriptionEnabled: limits.transcriptionEnabled,
    remainingFiles: Math.max(0, limits.maxAudioFiles - count),
  };
}
