import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { canUse, incrementUsage, formatEntitlementError } from "@/lib/entitlements";
import { generateId } from "@/lib/id-utils";
import crypto from "crypto";

// Helper to create a hash of the text for caching/deduplication
function hashText(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

// Simulated plagiarism detection - in production, integrate with a real service
// like Copyscape, Turnitin API, or use AI-based similarity detection
async function detectPlagiarism(text: string) {
  // This is a placeholder implementation
  // In production, you would:
  // 1. Send text to a plagiarism detection API
  // 2. Or use embeddings to compare against a database of known content
  // 3. Or use web search to find similar content

  // Simulate some processing time
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Generate mock results based on text length and content
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  // Simple heuristic for demo purposes
  const hasCommonPhrases = /the quick brown fox|lorem ipsum|to be or not to be/i.test(text);
  const hasQuotes = /"[^"]{50,}"/.test(text);

  let similarityScore = Math.floor(Math.random() * 15); // Base 0-15%

  if (hasCommonPhrases) similarityScore += 25;
  if (hasQuotes) similarityScore += 15;
  if (wordCount < 50) similarityScore = Math.min(similarityScore, 5);

  similarityScore = Math.min(similarityScore, 100);

  // Determine risk level
  let riskLevel: "low" | "medium" | "high";
  if (similarityScore < 15) {
    riskLevel = "low";
  } else if (similarityScore < 40) {
    riskLevel = "medium";
  } else {
    riskLevel = "high";
  }

  // Generate mock sources if similarity is detected
  const sources = [];
  if (similarityScore > 10) {
    sources.push({
      url: "https://example.com/academic-paper",
      title: "Academic Research Paper - Example University",
      matchPercentage: Math.floor(similarityScore * 0.6),
      matchedText: text.slice(0, 100) + "...",
    });
  }
  if (similarityScore > 25) {
    sources.push({
      url: "https://wikipedia.org/wiki/example",
      title: "Wikipedia - Related Topic",
      matchPercentage: Math.floor(similarityScore * 0.3),
      matchedText: text.slice(50, 150) + "...",
    });
  }
  if (similarityScore > 40) {
    sources.push({
      url: "https://example-journal.com/article",
      title: "Journal of Academic Studies",
      matchPercentage: Math.floor(similarityScore * 0.2),
      matchedText: text.slice(100, 200) + "...",
    });
  }

  return {
    similarityScore,
    riskLevel,
    sources,
    highlightedText: text, // In production, highlight matched portions
  };
}

export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const { text } = await request.json();

    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }

    if (text.length < 50) {
      return NextResponse.json(
        { error: "Text must be at least 50 characters" },
        { status: 400 }
      );
    }

    if (text.length > 50000) {
      return NextResponse.json(
        { error: "Text must be less than 50,000 characters" },
        { status: 400 }
      );
    }

    // Find the user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Guard: Check entitlement via canUse()
    const entitlement = await canUse(user.id, "plagiarism_check");
    if (!entitlement.allowed) {
      const errorMessage = formatEntitlementError(entitlement, "Plagiarism Check");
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

    // Check for plagiarism
    const result = await detectPlagiarism(text);

    // Store the report
    const textHash = hashText(text);

    await prisma.plagiarismReport.create({
      data: {
        id: generateId(),
        userId: user.id,
        textHash,
        originalText: text,
        similarityScore: result.similarityScore,
        sources: result.sources,
        riskLevel: result.riskLevel,
      },
    });

    // Increment usage after successful check
    await incrementUsage(user.id, "plagiarism_check");

    return NextResponse.json({
      ...result,
      remaining: entitlement.remaining - 1,
    });
  } catch (error) {
    console.error("Plagiarism check error:", error);
    return NextResponse.json(
      { error: "Failed to check plagiarism" },
      { status: 500 }
    );
  }
}
