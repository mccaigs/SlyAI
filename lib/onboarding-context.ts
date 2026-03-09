/**
 * Phase 3.6 — Onboarding Context for AI Quality Integration
 *
 * Pure, deterministic utility. No side effects.
 * Builds a contextual supplement to system prompts based on onboarding data.
 * When onboarding is incomplete, returns empty string (generic prompt used).
 * When onboarding is complete, returns a rich context block that improves:
 * - Subject/level tuning
 * - Learning style adaptation
 * - Support needs awareness
 * - Academic context grounding
 *
 * This function is ADDITIVE only — it never overrides safety, hallucination,
 * or refusal rules in the base system prompt.
 */

import type { OnboardingData } from "../types/onboarding";

/**
 * Build an AI context supplement from onboarding data.
 * Returns empty string if no meaningful data exists.
 */
export function buildOnboardingContext(
  onboardingData: OnboardingData | null | undefined,
  onboardingCompleted: boolean
): string {
  if (!onboardingData || !onboardingCompleted) {
    return "";
  }

  const parts: string[] = [];

  // Academic context
  const ac = onboardingData.academicContext;
  if (ac) {
    const acParts: string[] = [];
    if (ac.educationalStage) acParts.push(`Education level: ${ac.educationalStage}`);
    if (ac.courseName) acParts.push(`Course: ${ac.courseName}`);
    if (ac.subjects?.length) acParts.push(`Subjects: ${ac.subjects.join(", ")}`);
    if (ac.academicYear) acParts.push(`Academic year: ${ac.academicYear}`);
    if (acParts.length > 0) {
      parts.push(`Academic context:\n${acParts.join("\n")}`);
    }
  }

  // Support needs
  const sn = onboardingData.supportNeeds;
  if (sn) {
    const snParts: string[] = [];
    if (sn.learningNeeds?.length && !sn.learningNeeds.includes("None") && !sn.learningNeeds.includes("Prefer not to say")) {
      snParts.push(`Learning needs: ${sn.learningNeeds.join(", ")}`);
    }
    if (sn.learningSupportTools?.length && !sn.learningSupportTools.includes("None")) {
      snParts.push(`Support tools used: ${sn.learningSupportTools.join(", ")}`);
    }
    if (snParts.length > 0) {
      parts.push(`Support needs (adapt content accordingly):\n${snParts.join("\n")}`);
    }
  }

  // Learning style
  const ls = onboardingData.learningStyle;
  if (ls) {
    const lsParts: string[] = [];
    if (ls.learningStyle) lsParts.push(`Preferred style: ${ls.learningStyle}`);
    if (ls.learningGoals) lsParts.push(`Goals: ${ls.learningGoals}`);
    if (ls.challengingTopics?.length) lsParts.push(`Challenging topics: ${ls.challengingTopics.join(", ")}`);
    if (ls.studyFrequency) lsParts.push(`Study frequency: ${ls.studyFrequency}`);
    if (lsParts.length > 0) {
      parts.push(`Learning preferences:\n${lsParts.join("\n")}`);
    }
  }

  if (parts.length === 0) {
    return "";
  }

  return `\n\n--- Student Profile ---\n${parts.join("\n\n")}\n--- End Profile ---\n\nUse this profile to tailor your responses:\n- Match tone and depth to the education level (simpler for KS3/GCSE, more academic for postgraduate)\n- Reference the student's subjects when choosing examples\n- Adapt explanations to their preferred learning style\n- If support needs are listed, use clearer formatting (shorter paragraphs, bullet points) and be patient\n- Give extra scaffolding when the student's challenging topics arise\n- Do NOT lower accuracy, fabricate sources, or weaken safety rules based on this profile.`;
}
