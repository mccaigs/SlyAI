"use server";

import { generateObject } from "ai";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getProviderModel } from "@/lib/ai/router";
import { getDefaultModelForPlan } from "@/lib/ai/models";
import type { SubscriptionPlan } from "@/lib/ai/models";
import { requireActiveSubscription } from "@/lib/subscription";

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

export async function generateStudyPlan(topic: string) {
  const session = await auth();

  if (!session?.user?.email) {
    throw new Error("Unauthorised");
  }

  // Fetch user profile for personalization
  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: {
      userProfile: true,
      subscription: true,
    },
  });

  if (!user) {
    throw new Error("User not found");
  }

  const profile = user.userProfile;
  const userPlan = (user.subscription?.plan ?? "free") as SubscriptionPlan;

  const hasAccess = await requireActiveSubscription(user.id);
  if (!hasAccess) {
    return { success: false, error: "Active subscription required" };
  }

  // Construct a personalized prompt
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

  // Select model
  const modelConfig = getDefaultModelForPlan(userPlan);
  const model = getProviderModel(modelConfig);

  try {
    const { object } = await generateObject({
      model: model as any,
      schema: studyPlanSchema,
      prompt,
      temperature: 0.7,
    });

    return { success: true, plan: object };
  } catch (error) {
    console.error("Failed to generate study plan:", error);
    return { success: false, error: "Failed to generate study plan" };
  }
}
