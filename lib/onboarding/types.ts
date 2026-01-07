/**
 * Onboarding Types
 * 
 * Central type definitions for the onboarding system.
 * These types are used across components, API endpoints, and AI analysis.
 */

export type OnboardingStep = 1 | 2 | 3 | 4 | 5;

export const ONBOARDING_STEPS = {
  BASICS: 1,
  ACADEMICS: 2,
  WRITING: 3,
  ANALYSIS: 4,
  CONFIRM: 5,
} as const;

export const STEP_LABELS: Record<OnboardingStep, string> = {
  1: "Basics",
  2: "Academics",
  3: "Writing Samples",
  4: "Analysis",
  5: "Confirm",
};

// Step 1: Basics
export interface BasicsData {
  country: string;
  primaryLanguage: string;
  educationLevel: EducationLevel;
}

export type EducationLevel = 
  | "gcse"
  | "a-level"
  | "undergraduate"
  | "postgraduate"
  | "doctoral"
  | "professional";

export const EDUCATION_LEVELS: { value: EducationLevel; label: string }[] = [
  { value: "gcse", label: "GCSE / Secondary" },
  { value: "a-level", label: "A-Level / Sixth Form" },
  { value: "undergraduate", label: "Undergraduate" },
  { value: "postgraduate", label: "Postgraduate / Masters" },
  { value: "doctoral", label: "Doctoral / PhD" },
  { value: "professional", label: "Professional Qualification" },
];

// Step 2: Academic Context
export interface AcademicsData {
  subjects: string[];
  courseName: string;
  institution: string;
  referencingStyle: ReferencingStyle;
}

export type ReferencingStyle = 
  | "harvard"
  | "apa"
  | "mla"
  | "chicago"
  | "oscola"
  | "ieee"
  | "vancouver"
  | "other";

export const REFERENCING_STYLES: { value: ReferencingStyle; label: string }[] = [
  { value: "harvard", label: "Harvard" },
  { value: "apa", label: "APA (7th Edition)" },
  { value: "mla", label: "MLA" },
  { value: "chicago", label: "Chicago / Turabian" },
  { value: "oscola", label: "OSCOLA (Legal)" },
  { value: "ieee", label: "IEEE" },
  { value: "vancouver", label: "Vancouver (Medical)" },
  { value: "other", label: "Other / Varies" },
];

// Step 3: Writing Upload
export interface WritingSampleData {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  wordCount: number;
  uploadedAt: Date;
}

export const MINIMUM_TOTAL_WORDS = 500;
export const MAXIMUM_FILE_SIZE_MB = 10;
export const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
];

// Step 4: AI Analysis Result
export interface AIWritingAnalysis {
  spellingConvention: "british" | "american" | "mixed";
  formalityScore: number;
  sentenceComplexity: number;
  vocabularyLevel: number;
  passiveVoiceRatio: number;
  toneDescriptor: string;
  structuralPatterns: string[];
  avgSentenceLength: number;
  avgParagraphLength: number;
  avgWordLength: number;
  consistencyScore: number;
  confidenceScore: number;
}

// Combined onboarding state
export interface OnboardingState {
  step: OnboardingStep;
  basics?: BasicsData;
  academics?: AcademicsData;
  writingSamples?: WritingSampleData[];
  analysis?: AIWritingAnalysis;
}

// Countries with their spelling conventions
export const COUNTRIES = [
  { code: "GB", name: "United Kingdom", spelling: "british" },
  { code: "US", name: "United States", spelling: "american" },
  { code: "CA", name: "Canada", spelling: "american" },
  { code: "AU", name: "Australia", spelling: "british" },
  { code: "NZ", name: "New Zealand", spelling: "british" },
  { code: "IE", name: "Ireland", spelling: "british" },
  { code: "ZA", name: "South Africa", spelling: "british" },
  { code: "IN", name: "India", spelling: "british" },
  { code: "PK", name: "Pakistan", spelling: "british" },
  { code: "NG", name: "Nigeria", spelling: "british" },
  { code: "KE", name: "Kenya", spelling: "british" },
  { code: "GH", name: "Ghana", spelling: "british" },
  { code: "MY", name: "Malaysia", spelling: "british" },
  { code: "SG", name: "Singapore", spelling: "british" },
  { code: "HK", name: "Hong Kong", spelling: "british" },
  { code: "PH", name: "Philippines", spelling: "american" },
  { code: "DE", name: "Germany", spelling: "british" },
  { code: "FR", name: "France", spelling: "british" },
  { code: "NL", name: "Netherlands", spelling: "british" },
  { code: "ES", name: "Spain", spelling: "british" },
  { code: "IT", name: "Italy", spelling: "british" },
  { code: "SE", name: "Sweden", spelling: "british" },
  { code: "NO", name: "Norway", spelling: "british" },
  { code: "DK", name: "Denmark", spelling: "british" },
  { code: "FI", name: "Finland", spelling: "british" },
  { code: "PL", name: "Poland", spelling: "british" },
  { code: "CZ", name: "Czech Republic", spelling: "british" },
  { code: "AT", name: "Austria", spelling: "british" },
  { code: "CH", name: "Switzerland", spelling: "british" },
  { code: "BE", name: "Belgium", spelling: "british" },
  { code: "PT", name: "Portugal", spelling: "british" },
  { code: "GR", name: "Greece", spelling: "british" },
  { code: "RO", name: "Romania", spelling: "british" },
  { code: "HU", name: "Hungary", spelling: "british" },
  { code: "BG", name: "Bulgaria", spelling: "british" },
  { code: "HR", name: "Croatia", spelling: "british" },
  { code: "SK", name: "Slovakia", spelling: "british" },
  { code: "SI", name: "Slovenia", spelling: "british" },
  { code: "EE", name: "Estonia", spelling: "british" },
  { code: "LV", name: "Latvia", spelling: "british" },
  { code: "LT", name: "Lithuania", spelling: "british" },
  { code: "AE", name: "United Arab Emirates", spelling: "british" },
  { code: "SA", name: "Saudi Arabia", spelling: "british" },
  { code: "QA", name: "Qatar", spelling: "british" },
  { code: "KW", name: "Kuwait", spelling: "british" },
  { code: "BH", name: "Bahrain", spelling: "british" },
  { code: "OM", name: "Oman", spelling: "british" },
  { code: "EG", name: "Egypt", spelling: "british" },
  { code: "JO", name: "Jordan", spelling: "british" },
  { code: "LB", name: "Lebanon", spelling: "british" },
  { code: "JP", name: "Japan", spelling: "american" },
  { code: "KR", name: "South Korea", spelling: "american" },
  { code: "CN", name: "China", spelling: "british" },
  { code: "TW", name: "Taiwan", spelling: "american" },
  { code: "TH", name: "Thailand", spelling: "british" },
  { code: "VN", name: "Vietnam", spelling: "british" },
  { code: "ID", name: "Indonesia", spelling: "british" },
  { code: "BR", name: "Brazil", spelling: "american" },
  { code: "MX", name: "Mexico", spelling: "american" },
  { code: "AR", name: "Argentina", spelling: "american" },
  { code: "CL", name: "Chile", spelling: "american" },
  { code: "CO", name: "Colombia", spelling: "american" as const },
  { code: "PE", name: "Peru", spelling: "american" as const },
].sort((a, b) => a.name.localeCompare(b.name)) as { code: string; name: string; spelling: "british" | "american" }[];

export const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "pt", name: "Portuguese" },
  { code: "nl", name: "Dutch" },
  { code: "pl", name: "Polish" },
  { code: "ru", name: "Russian" },
  { code: "uk", name: "Ukrainian" },
  { code: "ar", name: "Arabic" },
  { code: "zh", name: "Chinese" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "hi", name: "Hindi" },
  { code: "bn", name: "Bengali" },
  { code: "ur", name: "Urdu" },
  { code: "tr", name: "Turkish" },
  { code: "vi", name: "Vietnamese" },
  { code: "th", name: "Thai" },
  { code: "id", name: "Indonesian" },
  { code: "ms", name: "Malay" },
  { code: "tl", name: "Filipino" },
  { code: "sv", name: "Swedish" },
  { code: "no", name: "Norwegian" },
  { code: "da", name: "Danish" },
  { code: "fi", name: "Finnish" },
  { code: "cs", name: "Czech" },
  { code: "sk", name: "Slovak" },
  { code: "hu", name: "Hungarian" },
  { code: "ro", name: "Romanian" },
  { code: "bg", name: "Bulgarian" },
  { code: "el", name: "Greek" },
  { code: "he", name: "Hebrew" },
  { code: "fa", name: "Persian" },
].sort((a, b) => a.name.localeCompare(b.name));

// Common academic subjects
export const COMMON_SUBJECTS = [
  "Accounting",
  "Anthropology",
  "Architecture",
  "Art History",
  "Biology",
  "Business Studies",
  "Chemistry",
  "Computer Science",
  "Criminology",
  "Economics",
  "Education",
  "Engineering",
  "English Literature",
  "Environmental Science",
  "Film Studies",
  "Finance",
  "Geography",
  "History",
  "International Relations",
  "Law",
  "Linguistics",
  "Management",
  "Marketing",
  "Mathematics",
  "Media Studies",
  "Medicine",
  "Music",
  "Nursing",
  "Philosophy",
  "Physics",
  "Politics",
  "Psychology",
  "Public Health",
  "Religious Studies",
  "Social Work",
  "Sociology",
  "Statistics",
];
