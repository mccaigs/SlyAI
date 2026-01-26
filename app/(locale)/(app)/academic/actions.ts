"use server";

import { z } from "zod";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { executeAiTaskStructured, AiExecutionError } from "@/lib/ai";
import { canUse, incrementUsage, formatEntitlementError } from "@/lib/entitlements";
import { generateId } from "@/lib/id-utils";

const essayOutlineSchema = z.object({
  title: z.string(),
  thesis: z.string().describe("The main argument or thesis statement"),
  targetAudience: z.string(),
  sections: z.array(
    z.object({
      heading: z.string(),
      contentPoints: z.array(z.string()).describe("Key points to cover in this section"),
      estimatedWordCount: z.number().describe("Suggested word count for this section"),
    })
  ),
  academicTone: z.string().describe("Description of the appropriate tone (e.g., Formal, Persuasive)"),
});

export type EssayOutline = z.infer<typeof essayOutlineSchema>;

interface GenerateOutlineSuccess {
  success: true;
  outline: EssayOutline;
  remaining: number;
}

interface GenerateOutlineError {
  success: false;
  error: string;
  code?: string;
  remaining?: number;
  limit?: number;
}

type GenerateOutlineResult = GenerateOutlineSuccess | GenerateOutlineError;

export async function generateEssayOutline(topic: string, type: string): Promise<GenerateOutlineResult> {
  // Step 1: Authenticate
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error("Unauthorised");
  }

  // Step 2: Get user with profile and subscription
  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { userProfile: true, Subscription: true },
  });

  if (!user) {
    throw new Error("User not found");
  }

  // Step 3: Check entitlement via canUse()
  const entitlement = await canUse(user.id, "academic_assistant");
  if (!entitlement.allowed) {
    const errorMessage = formatEntitlementError(entitlement, "Academic Assistant");
    return {
      success: false,
      error: errorMessage,
      code: entitlement.reason,
      remaining: entitlement.remaining,
      limit: entitlement.limit,
    };
  }

  // Step 4: Get plan ID for routing
  const plan = await prisma.plan.findFirst({
    where: {
      slug: user.Subscription?.plan ?? "free",
      isActive: true,
    },
    select: { id: true },
  });

  if (!plan) {
    return { success: false, error: "Plan not found" };
  }

  // Step 5: Build personalized prompt
  const profile = user.userProfile;
  let prompt = `Create an academic essay outline for a "${type}" on the topic: "${topic}".`;

  if (profile) {
    prompt += `\n\nStudent Context:
- Education Level: ${profile.educationalStage || "Unknown"}
- Subject: ${profile.primarySubject || "General"}
`;
    if (profile.learningNeeds?.includes("Dyslexia")) {
      prompt += `\nNote: The student has Dyslexia. Structure the outline clearly with distinct sections and avoid overly dense paragraphs.`;
    }
  }

  prompt += `\nEnsure the structure is appropriate for the education level. For higher levels (A-Level/University), include critical analysis points.`;

  // Step 6: Execute through central execution layer
  try {
    const result = await executeAiTaskStructured({
      requestId: generateId(),
      userId: user.id,
      planId: plan.id,
      prompt,
      schema: essayOutlineSchema,
      options: {
        temperature: 0.7,
      },
    });

    // Step 7: Increment usage after successful execution
    await incrementUsage(user.id, "academic_assistant");

    return {
      success: true,
      outline: result.object as unknown as EssayOutline,
      remaining: entitlement.remaining - 1,
    };
  } catch (error) {
    console.error("Failed to generate outline:", error);

    // Return user-safe error message
    if (error instanceof AiExecutionError) {
      return { success: false, error: error.userMessage, code: error.code };
    }

    return { success: false, error: "Failed to generate outline" };
  }
}
