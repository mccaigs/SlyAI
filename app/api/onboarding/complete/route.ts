import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";

export async function POST() {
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

    // Verify user has completed all steps
    const userProfile = await prisma.userProfile.findUnique({
      where: { userId: user.id },
      select: {
        country: true,
        subjects: true,
        aiStyleProfile: true,
      },
    });

    if (!userProfile) {
      return NextResponse.json(
        { error: "Please complete all onboarding steps first" },
        { status: 400 }
      );
    }

    // Validate required data exists
    if (!userProfile.country) {
      return NextResponse.json(
        { error: "Please complete the basics step first" },
        { status: 400 }
      );
    }

    if (!userProfile.subjects || userProfile.subjects.length === 0) {
      return NextResponse.json(
        { error: "Please complete the academics step first" },
        { status: 400 }
      );
    }

    // Check for writing samples
    const sampleCount = await prisma.writingSample.count({
      where: { userId: user.id },
    });

    if (sampleCount === 0) {
      return NextResponse.json(
        { error: "Please upload writing samples first" },
        { status: 400 }
      );
    }

    // Check for AI analysis
    if (!userProfile.aiStyleProfile) {
      return NextResponse.json(
        { error: "Please complete the writing analysis first" },
        { status: 400 }
      );
    }

    // Create the AIWritingProfile from the stored analysis
    const analysis = userProfile.aiStyleProfile as Record<string, unknown>;
    
    // Upsert AIWritingProfile
    await prisma.aIWritingProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        spellingConvention: (analysis.spellingConvention as string) || "british",
        formalityScore: (analysis.formalityScore as number) || 0.5,
        sentenceComplexity: (analysis.sentenceComplexity as number) || 0.5,
        vocabularyLevel: (analysis.vocabularyLevel as number) || 0.5,
        passiveVoiceRatio: (analysis.passiveVoiceRatio as number) || 0.2,
        toneDescriptor: (analysis.toneDescriptor as string) || "analytical",
        structuralPatterns: (analysis.structuralPatterns as string[]) || [],
        avgSentenceLength: (analysis.avgSentenceLength as number) || 20,
        avgParagraphLength: (analysis.avgParagraphLength as number) || 5,
        avgWordLength: (analysis.avgWordLength as number) || 5,
        consistencyScore: (analysis.consistencyScore as number) || 0.7,
        confidenceScore: (analysis.confidenceScore as number) || 0.7,
        sampleCount: sampleCount,
        totalWordCount: 0, // Will be calculated from samples if needed
      },
      update: {
        spellingConvention: (analysis.spellingConvention as string) || "british",
        formalityScore: (analysis.formalityScore as number) || 0.5,
        sentenceComplexity: (analysis.sentenceComplexity as number) || 0.5,
        vocabularyLevel: (analysis.vocabularyLevel as number) || 0.5,
        passiveVoiceRatio: (analysis.passiveVoiceRatio as number) || 0.2,
        toneDescriptor: (analysis.toneDescriptor as string) || "analytical",
        structuralPatterns: (analysis.structuralPatterns as string[]) || [],
        avgSentenceLength: (analysis.avgSentenceLength as number) || 20,
        avgParagraphLength: (analysis.avgParagraphLength as number) || 5,
        avgWordLength: (analysis.avgWordLength as number) || 5,
        consistencyScore: (analysis.consistencyScore as number) || 0.7,
        confidenceScore: (analysis.confidenceScore as number) || 0.7,
        sampleCount: sampleCount,
        version: { increment: 1 },
      },
    });

    // Mark onboarding as complete
    await prisma.userProfile.update({
      where: { userId: user.id },
      data: { onboardingStep: 5 },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { onboardingCompleted: true },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to complete onboarding:", error);
    return NextResponse.json(
      { error: "Failed to complete onboarding" },
      { status: 500 }
    );
  }
}
