"use server";

import { z } from "zod";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { executeAiTaskStructured, AiExecutionError } from "@/lib/ai";
import { canUse, incrementUsage, formatEntitlementError } from "@/lib/entitlements";
import { generateId } from "@/lib/id-utils";

// Define the schema for the study plan
const studyPlanSchema = z.object({
  title: z.string(),
  summary: z.string().describe("A brief overview of the study plan"),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]),
  modules: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      duration: z.string().describe("Estimated time to complete, e.g., '45 mins'"),
      activities: z.array(z.string()).describe("List of specific study activities"),
      resources: z.array(z.string()).describe("Suggested types of resources (e.g., 'Video', 'Textbook')"),
    })
  ),
});

export type StudyPlan = z.infer<typeof studyPlanSchema>;

interface GenerateStudyPlanSuccess {
  success: true;
  plan: StudyPlan;
  remaining: number;
}

interface GenerateStudyPlanError {
  success: false;
  error: string;
  code?: string;
  remaining?: number;
  limit?: number;
}

type GenerateStudyPlanResult = GenerateStudyPlanSuccess | GenerateStudyPlanError;

export async function generateStudyPlan(topic: string): Promise<GenerateStudyPlanResult> {
  // Step 1: Authenticate
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error("Unauthorised");
  }

  // Step 2: Fetch user profile for personalization
  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: {
      userProfile: true,
      Subscription: true,
    },
  });

  if (!user) {
    throw new Error("User not found");
  }

  // Step 3: Check entitlement via canUse()
  const entitlement = await canUse(user.id, "study_plan");
  if (!entitlement.allowed) {
    const errorMessage = formatEntitlementError(entitlement, "Study Planner");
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

  // Step 5: Construct a personalized prompt
  const profile = user.userProfile;
  let prompt = `Create a detailed study plan for the topic: "${topic}".`;

  if (profile) {
    prompt += `\n\nStudent Profile:
- Educational Stage: ${profile.educationalStage || "Unknown"}
- Primary Subject: ${profile.primarySubject || "General"}
- Learning Style: ${profile.learningStyle || "Mixed"}
`;

    if (profile.learningNeeds && profile.learningNeeds.length > 0) {
      prompt += `- Learning Needs: ${profile.learningNeeds.join(", ")}\n`;
    }

    if (profile.challengingTopics) {
      prompt += `- Areas found challenging: ${profile.challengingTopics}\n`;
    }
  }

  prompt += `\nPlease adapt the content, difficulty, and activities to match the student's profile. 
If the student has specific learning needs (e.g., Dyslexia), suggest appropriate formats and tools.
Focus on active recall and spaced repetition.`;

  // Step 6: Execute through central execution layer
  try {
    const result = await executeAiTaskStructured({
      requestId: generateId(),
      userId: user.id,
      planId: plan.id,
      prompt,
      schema: studyPlanSchema,
      options: {
        temperature: 0.7,
      },
    });

    // Step 7: Increment usage after successful execution
    await incrementUsage(user.id, "study_plan");

    return {
      success: true,
      plan: result.object as unknown as StudyPlan,
      remaining: entitlement.remaining - 1,
    };
  } catch (error) {
    console.error("Failed to generate study plan:", error);

    // Return user-safe error message
    if (error instanceof AiExecutionError) {
      return { success: false, error: error.userMessage, code: error.code };
    }

    return { success: false, error: "Failed to generate study plan" };
  }
}
