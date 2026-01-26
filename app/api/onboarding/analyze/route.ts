import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { analyzeWritingStyle } from "@/lib/onboarding/writing-analyzer";
import type { AIWritingAnalysis } from "@/lib/onboarding/types";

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

    // Get user's writing samples from database
    const samples = await prisma.writingSample.findMany({
      where: { userId: user.id },
      select: { content: true, wordCount: true },
    });

    if (samples.length === 0) {
      return NextResponse.json(
        { error: "No writing samples found. Please upload your writing first." },
        { status: 400 }
      );
    }

    // Combine all writing samples
    const allText = samples.map((s) => s.content).join("\n\n");
    const totalWordCount = samples.reduce((sum, s) => sum + s.wordCount, 0);

    // Perform AI-powered writing style analysis
    const analysis: AIWritingAnalysis = await analyzeWritingStyle(
      allText,
      totalWordCount,
      samples.length
    );

    return NextResponse.json(analysis);
  } catch (error) {
    console.error("Failed to analyze writing:", error);
    return NextResponse.json(
      { error: "Failed to analyze writing style. Please try again." },
      { status: 500 }
    );
  }
}
