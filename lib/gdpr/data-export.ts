/**
 * GDPR Article 15: Right to Data Portability
 * 
 * Allows users to export all their personal data in a structured format.
 */

import { prisma } from "@/lib/prisma";

export interface UserDataExport {
  user: {
    id: string;
    email: string;
    name: string | null;
    createdAt: Date;
    onboardingCompleted: boolean;
  };
  profile?: {
    firstName: string | null;
    lastName: string | null;
    bio: string | null;
  };
  userProfile?: {
    primarySubject: string | null;
    educationalStage: string | null;
    academicYear: string | null;
    learningNeeds: string[];
    locale: string | null;
  };
  aiWritingProfile?: {
    spellingConvention: string;
    formalityScore: number;
    sentenceComplexity: number;
    vocabularyLevel: number;
    toneDescriptor: string;
  };
  subscription?: {
    plan: string;
    status: string;
    currentPeriodStart: Date | null;
    currentPeriodEnd: Date | null;
  };
  chatSessions: Array<{
    id: string;
    title: string | null;
    createdAt: Date;
    messageCount: number;
  }>;
  usageLogs: Array<{
    type: string;
    inputTokens: number;
    outputTokens: number;
    costUsd: string;
    createdAt: Date;
  }>;
  totalUsage: {
    totalRequests: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCostUsd: string;
  };
}

/**
 * Export all user data in GDPR-compliant format
 */
export async function exportUserData(userId: string): Promise<UserDataExport> {
  // Fetch user data
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      Profile: true,
      userProfile: {
        select: {
          primarySubject: true,
          educationalStage: true,
          academicYear: true,
          learningNeeds: true,
          locale: true,
        },
      },
      aiWritingProfile: {
        select: {
          spellingConvention: true,
          formalityScore: true,
          sentenceComplexity: true,
          vocabularyLevel: true,
          toneDescriptor: true,
        },
      },
      Subscription: {
        select: {
          plan: true,
          status: true,
          currentPeriodStart: true,
          currentPeriodEnd: true,
        },
      },
      ChatSession: {
        select: {
          id: true,
          title: true,
          createdAt: true,
          _count: {
            select: { ChatMessage: true },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!user) {
    throw new Error("User not found");
  }

  // Fetch usage logs
  const usageLogs = await prisma.usageLog.findMany({
    where: { userId },
    select: {
      type: true,
      inputTokens: true,
      outputTokens: true,
      costUsd: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 1000, // Limit to last 1000 requests
  });

  // Calculate total usage
  const totalInputTokens = usageLogs.reduce((sum, log) => sum + log.inputTokens, 0);
  const totalOutputTokens = usageLogs.reduce((sum, log) => sum + log.outputTokens, 0);
  const totalCostUsd = usageLogs.reduce((sum, log) => sum + Number(log.costUsd), 0);

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
      onboardingCompleted: user.onboardingCompleted,
    },
    profile: user.Profile[0] ? {
      firstName: user.Profile[0].firstName,
      lastName: user.Profile[0].lastName,
      bio: user.Profile[0].bio,
    } : undefined,
    userProfile: user.userProfile ? {
      primarySubject: user.userProfile.primarySubject,
      educationalStage: user.userProfile.educationalStage,
      academicYear: user.userProfile.academicYear,
      learningNeeds: user.userProfile.learningNeeds,
      locale: user.userProfile.locale,
    } : undefined,
    aiWritingProfile: user.aiWritingProfile ? {
      spellingConvention: user.aiWritingProfile.spellingConvention,
      formalityScore: user.aiWritingProfile.formalityScore,
      sentenceComplexity: user.aiWritingProfile.sentenceComplexity,
      vocabularyLevel: user.aiWritingProfile.vocabularyLevel,
      toneDescriptor: user.aiWritingProfile.toneDescriptor,
    } : undefined,
    subscription: user.Subscription ? {
      plan: user.Subscription.plan,
      status: user.Subscription.status,
      currentPeriodStart: user.Subscription.currentPeriodStart,
      currentPeriodEnd: user.Subscription.currentPeriodEnd,
    } : undefined,
    chatSessions: user.ChatSession.map(session => ({
      id: session.id,
      title: session.title,
      createdAt: session.createdAt,
      messageCount: session._count.ChatMessage,
    })),
    usageLogs: usageLogs.map(log => ({
      type: log.type,
      inputTokens: log.inputTokens,
      outputTokens: log.outputTokens,
      costUsd: log.costUsd.toString(),
      createdAt: log.createdAt,
    })),
    totalUsage: {
      totalRequests: usageLogs.length,
      totalInputTokens,
      totalOutputTokens,
      totalCostUsd: totalCostUsd.toFixed(6),
    },
  };
}

/**
 * Export user data as JSON file
 */
export async function exportUserDataAsJson(userId: string): Promise<string> {
  const data = await exportUserData(userId);
  return JSON.stringify(data, null, 2);
}
