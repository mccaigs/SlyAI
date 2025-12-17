"use server";

import { generateObject } from "ai";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getProviderModel } from "@/lib/ai/router";
import { getDefaultModelForPlan } from "@/lib/ai/models";
import type { SubscriptionPlan } from "@/lib/ai/models";
import { requireActiveSubscription } from "@/lib/subscription";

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

export async function generateEssayOutline(topic: string, type: string) {
  const session = await auth();

  if (!session?.user?.email) {
    throw new Error("Unauthorised");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { userProfile: true, subscription: true },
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

  const modelConfig = getDefaultModelForPlan(userPlan);
  const model = getProviderModel(modelConfig);

  try {
    const { object } = await generateObject({
      model: model as any,
      schema: essayOutlineSchema,
      prompt,
      temperature: 0.7,
    });

    return { success: true, outline: object };
  } catch (error) {
    console.error("Failed to generate outline:", error);
    return { success: false, error: "Failed to generate outline" };
  }
}
