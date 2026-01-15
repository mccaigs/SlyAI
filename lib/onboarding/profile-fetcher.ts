/**
 * User Profile Fetcher
 * 
 * Fetches the user's complete AI context for personalising AI outputs.
 * This includes:
 * - Writing style profile (from AIWritingProfile)
 * - Academic context (education level, subjects, referencing style)
 * - Regional context (country, spelling convention)
 * 
 * MANDATORY: Every AI call must include this context.
 */

import { prisma } from "@/lib/prisma";

export interface UserAIContext {
  userId: string;
  
  // Writing profile
  writingProfile: {
    spellingConvention: "british" | "american" | "mixed";
    formalityScore: number;
    sentenceComplexity: number;
    vocabularyLevel: number;
    passiveVoiceRatio: number;
    toneDescriptor: string;
    avgSentenceLength: number;
  } | null;
  
  // Academic context
  educationLevel: string | null;
  subjects: string[];
  referencingStyle: string | null;
  
  // Regional context
  country: string | null;
  countrySpelling: "british" | "american";
  
  // ASN/SEND Accessibility Settings
  accessibility: {
    dyslexiaFontEnabled: boolean;
    simplifiedLanguageEnabled: boolean;
    reducedCognitiveLoadEnabled: boolean;
    highContrastEnabled: boolean;
    textToSpeechEnabled: boolean;
    speechToTextEnabled: boolean;
  };
  
  // Learning needs (e.g., "Dyslexia", "ADHD", "Autism")
  learningNeeds: string[];
}

export async function getUserAIContext(userId: string): Promise<UserAIContext | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      onboardingCompleted: true,
      userProfile: {
        select: {
          country: true,
          educationalStage: true,
          subjects: true,
          referencingStyle: true,
          learningNeeds: true,
          dyslexiaFontEnabled: true,
          simplifiedLanguageEnabled: true,
          reducedCognitiveLoadEnabled: true,
          highContrastEnabled: true,
          textToSpeechEnabled: true,
          speechToTextEnabled: true,
        },
      },
      aiWritingProfile: {
        select: {
          spellingConvention: true,
          formalityScore: true,
          sentenceComplexity: true,
          vocabularyLevel: true,
          passiveVoiceRatio: true,
          toneDescriptor: true,
          avgSentenceLength: true,
        },
      },
    },
  });

  if (!user) {
    return null;
  }

  // Determine spelling convention from country if not set in profile
  const countrySpelling = getCountrySpelling(user.userProfile?.country ?? null);

  return {
    userId: user.id,
    writingProfile: user.aiWritingProfile
      ? {
          spellingConvention: user.aiWritingProfile.spellingConvention as "british" | "american" | "mixed",
          formalityScore: user.aiWritingProfile.formalityScore,
          sentenceComplexity: user.aiWritingProfile.sentenceComplexity,
          vocabularyLevel: user.aiWritingProfile.vocabularyLevel,
          passiveVoiceRatio: user.aiWritingProfile.passiveVoiceRatio,
          toneDescriptor: user.aiWritingProfile.toneDescriptor,
          avgSentenceLength: user.aiWritingProfile.avgSentenceLength,
        }
      : null,
    educationLevel: user.userProfile?.educationalStage ?? null,
    subjects: user.userProfile?.subjects ?? [],
    referencingStyle: user.userProfile?.referencingStyle ?? null,
    country: user.userProfile?.country ?? null,
    countrySpelling,
    accessibility: {
      dyslexiaFontEnabled: user.userProfile?.dyslexiaFontEnabled ?? false,
      simplifiedLanguageEnabled: user.userProfile?.simplifiedLanguageEnabled ?? false,
      reducedCognitiveLoadEnabled: user.userProfile?.reducedCognitiveLoadEnabled ?? false,
      highContrastEnabled: user.userProfile?.highContrastEnabled ?? false,
      textToSpeechEnabled: user.userProfile?.textToSpeechEnabled ?? false,
      speechToTextEnabled: user.userProfile?.speechToTextEnabled ?? false,
    },
    learningNeeds: user.userProfile?.learningNeeds ?? [],
  };
}

function getCountrySpelling(countryCode: string | null): "british" | "american" {
  if (!countryCode) return "british";
  
  // Countries that use American spelling
  const americanCountries = [
    "US", "PH", "JP", "KR", "TW", "BR", "MX", "AR", "CL", "CO", "PE",
  ];
  
  return americanCountries.includes(countryCode) ? "american" : "british";
}

/**
 * Generate a system prompt modifier based on user's AI context.
 * This should be prepended or merged with any AI system prompt.
 */
export function generateStyleDirective(context: UserAIContext): string {
  const directives: string[] = [];

  // Spelling directive
  const spelling = context.writingProfile?.spellingConvention ?? context.countrySpelling;
  if (spelling === "british") {
    directives.push("Use British English spelling (e.g., colour, centre, organise, programme).");
  } else if (spelling === "american") {
    directives.push("Use American English spelling (e.g., color, center, organize, program).");
  } else {
    directives.push("Be consistent with spelling - prefer British English when uncertain.");
  }

  // Education level directive
  if (context.educationLevel) {
    const levelDirective = getEducationLevelDirective(context.educationLevel);
    if (levelDirective) {
      directives.push(levelDirective);
    }
  }

  // Subject context
  if (context.subjects.length > 0) {
    directives.push(`The user studies: ${context.subjects.join(", ")}. Tailor examples and explanations accordingly.`);
  }

  // Referencing style
  if (context.referencingStyle) {
    const refDirective = getReferencingDirective(context.referencingStyle);
    if (refDirective) {
      directives.push(refDirective);
    }
  }

  // Writing style directives
  if (context.writingProfile) {
    const styleDirectives = getWritingStyleDirectives(context.writingProfile);
    directives.push(...styleDirectives);
  }

  // ASN/SEND Accessibility directives
  const accessibilityDirectives = getAccessibilityDirectives(context);
  if (accessibilityDirectives.length > 0) {
    directives.push(...accessibilityDirectives);
  }

  if (directives.length === 0) {
    return "";
  }

  return `\n\n## Writing Style Requirements\n${directives.map(d => `- ${d}`).join("\n")}`;
}

function getEducationLevelDirective(level: string): string | null {
  switch (level) {
    case "gcse":
      return "Write at a GCSE/secondary school level. Use clear, accessible language suitable for 14-16 year olds.";
    case "a-level":
      return "Write at an A-Level/sixth form level. Use sophisticated but accessible academic language.";
    case "undergraduate":
      return "Write at an undergraduate university level. Use appropriate academic register and terminology.";
    case "postgraduate":
      return "Write at a postgraduate/masters level. Use advanced academic language and assume domain expertise.";
    case "doctoral":
      return "Write at a doctoral/PhD level. Use highly specialised academic language and nuanced argumentation.";
    case "professional":
      return "Write at a professional/expert level. Use precise, industry-standard terminology.";
    default:
      return null;
  }
}

function getReferencingDirective(style: string): string | null {
  switch (style) {
    case "harvard":
      return "When citing sources, use Harvard referencing format (Author, Year).";
    case "apa":
      return "When citing sources, use APA 7th edition format.";
    case "mla":
      return "When citing sources, use MLA format.";
    case "chicago":
      return "When citing sources, use Chicago/Turabian format.";
    case "oscola":
      return "When citing sources, use OSCOLA legal referencing format.";
    case "ieee":
      return "When citing sources, use IEEE numbered referencing format.";
    case "vancouver":
      return "When citing sources, use Vancouver/numbered medical referencing format.";
    default:
      return null;
  }
}

function getWritingStyleDirectives(profile: NonNullable<UserAIContext["writingProfile"]>): string[] {
  const directives: string[] = [];

  // Formality
  if (profile.formalityScore > 0.7) {
    directives.push("Use formal academic language. Avoid contractions and colloquialisms.");
  } else if (profile.formalityScore < 0.3) {
    directives.push("Use a conversational, accessible tone while maintaining clarity.");
  }

  // Sentence complexity
  if (profile.sentenceComplexity > 0.7) {
    directives.push("Use varied, complex sentence structures with subordinate clauses where appropriate.");
  } else if (profile.sentenceComplexity < 0.3) {
    directives.push("Prefer clear, concise sentences. Avoid overly complex constructions.");
  }

  // Vocabulary
  if (profile.vocabularyLevel > 0.7) {
    directives.push("Use sophisticated, discipline-specific vocabulary where appropriate.");
  } else if (profile.vocabularyLevel < 0.3) {
    directives.push("Use accessible vocabulary. Explain technical terms when introduced.");
  }

  // Voice
  if (profile.passiveVoiceRatio > 0.4) {
    directives.push("Use passive voice when appropriate for academic objectivity.");
  } else if (profile.passiveVoiceRatio < 0.15) {
    directives.push("Prefer active voice for clarity and directness.");
  }

  // Tone
  if (profile.toneDescriptor) {
    directives.push(`Match the user's ${profile.toneDescriptor} writing tone.`);
  }

  // Sentence length
  if (profile.avgSentenceLength > 25) {
    directives.push(`Target around ${Math.round(profile.avgSentenceLength)} words per sentence on average.`);
  } else if (profile.avgSentenceLength < 15) {
    directives.push("Keep sentences relatively short and punchy.");
  }

  return directives;
}

/**
 * Generate ASN/SEND accessibility directives based on user settings
 * These are CRITICAL for ensuring AI responses are accessible to users with learning needs
 */
function getAccessibilityDirectives(context: UserAIContext): string[] {
  const directives: string[] = [];

  // Learning needs specific adaptations
  if (context.learningNeeds.length > 0) {
    for (const need of context.learningNeeds) {
      switch (need.toLowerCase()) {
        case "dyslexia":
          directives.push("ACCESSIBILITY: User has dyslexia. Use clear, well-structured paragraphs. Avoid dense text blocks. Use bullet points and numbered lists where appropriate.");
          break;
        case "adhd":
          directives.push("ACCESSIBILITY: User has ADHD. Keep responses focused and concise. Use clear headings and structure. Break information into digestible chunks.");
          break;
        case "autism":
        case "asd":
          directives.push("ACCESSIBILITY: User is autistic. Be literal and precise. Avoid idioms and ambiguous language. Provide clear, structured information.");
          break;
        case "dyscalculia":
          directives.push("ACCESSIBILITY: User has dyscalculia. When explaining numerical concepts, use visual representations and step-by-step breakdowns.");
          break;
        case "visual impairment":
          directives.push("ACCESSIBILITY: User has visual impairment. Ensure all content is screen-reader friendly. Describe any visual elements in detail.");
          break;
        case "hearing impairment":
          directives.push("ACCESSIBILITY: User has hearing impairment. Provide text-based explanations for any audio content.");
          break;
      }
    }
  }

  // Simplified language setting
  if (context.accessibility.simplifiedLanguageEnabled) {
    directives.push("ACCESSIBILITY: Use simplified language. Break down complex concepts into smaller, easier-to-understand parts. Avoid jargon unless necessary, and explain it when used.");
  }

  // Reduced cognitive load setting
  if (context.accessibility.reducedCognitiveLoadEnabled) {
    directives.push("ACCESSIBILITY: Reduce cognitive load. Use bullet points, short paragraphs, and clear structure. Avoid overwhelming the user with too much information at once. Chunk information into manageable pieces.");
  }

  // Dyslexia font enabled (indicates user needs dyslexia-friendly formatting)
  if (context.accessibility.dyslexiaFontEnabled && !context.learningNeeds.includes("Dyslexia")) {
    directives.push("ACCESSIBILITY: Format responses to be dyslexia-friendly. Use clear spacing, avoid justified text, and keep line lengths moderate.");
  }

  return directives;
}
