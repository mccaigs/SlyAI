/**
 * Phase 12 — Style Intelligence v1: Context Builder
 *
 * Pure, deterministic utility. No side effects.
 * Builds a contextual supplement to system prompts based on the user's
 * analysed writing style profile.
 *
 * This function is ADDITIVE only — it never overrides safety, hallucination,
 * or refusal rules in the base system prompt.
 *
 * If the style profile is missing or partial → returns empty string (ignored silently).
 */

export interface StyleProfile {
  writingTone: "formal" | "semi-formal" | "informal";
  academicVoice: "descriptive" | "analytical" | "argumentative";
  sentenceLengthBias: "short" | "balanced" | "long";
  vocabularyComplexity: "basic" | "intermediate" | "advanced";
  formalityLevel: number; // 1–5
  referencingStyle: "harvard" | "apa" | "mla" | "chicago" | "none" | "unknown";
  languageVariant: "en-GB";
  accessibilityHints?: {
    prefersBullets?: boolean;
    prefersShortParagraphs?: boolean;
    avoidsDenseText?: boolean;
  };
  analysedAt: string;
}

/**
 * Build an AI context supplement from the user's style profile.
 * Returns empty string if no meaningful data exists.
 */
export function buildStyleContext(
  profile: StyleProfile | null | undefined
): string {
  if (!profile) {
    return "";
  }

  // Validate minimum required fields exist
  if (!profile.writingTone || !profile.academicVoice || !profile.vocabularyComplexity) {
    return "";
  }

  const parts: string[] = [];

  // Writing tone
  parts.push(`Writing tone: ${profile.writingTone}`);

  // Academic voice
  parts.push(`Academic voice: ${profile.academicVoice}`);

  // Sentence length
  if (profile.sentenceLengthBias) {
    parts.push(`Sentence length preference: ${profile.sentenceLengthBias}`);
  }

  // Vocabulary
  parts.push(`Vocabulary complexity: ${profile.vocabularyComplexity}`);

  // Formality
  if (profile.formalityLevel >= 1 && profile.formalityLevel <= 5) {
    parts.push(`Formality level: ${profile.formalityLevel}/5`);
  }

  // Referencing style
  if (profile.referencingStyle && profile.referencingStyle !== "unknown") {
    parts.push(`Preferred referencing style: ${profile.referencingStyle.toUpperCase()}`);
  }

  // Language variant
  parts.push(`Language variant: British English (en-GB)`);

  // Accessibility hints
  const hints = profile.accessibilityHints;
  if (hints) {
    const accessParts: string[] = [];
    if (hints.prefersBullets) accessParts.push("prefers bullet points");
    if (hints.prefersShortParagraphs) accessParts.push("prefers short paragraphs");
    if (hints.avoidsDenseText) accessParts.push("avoids dense text blocks");
    if (accessParts.length > 0) {
      parts.push(`Formatting preferences: ${accessParts.join(", ")}`);
    }
  }

  if (parts.length === 0) {
    return "";
  }

  return `\n\n--- Writing Style Profile ---\n${parts.join("\n")}\n--- End Style Profile ---\n\nUse this style profile to match the student's natural writing patterns:\n- Mirror their tone and formality level in your responses\n- Match vocabulary complexity to their demonstrated level\n- Use their preferred referencing style when citing sources\n- Respect their formatting preferences if specified\n- Always use British English spelling and conventions\n- Do NOT critique or judge the student's writing style\n- Do NOT lower accuracy, fabricate sources, or weaken safety rules based on this profile\n- This profile describes how the student writes — adapt your output to feel natural alongside their work.`;
}
