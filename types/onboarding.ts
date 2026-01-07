// Onboarding types and interfaces

export type OnboardingStep = 1 | 2 | 3 | 4 | 5;

export interface OnboardingData {
  step: OnboardingStep;
  // Step 1: Basics
  country?: string;
  primaryLanguage?: string;
  educationalStage?: string;
  
  // Step 2: Academic Context
  subjects?: string[];
  courseName?: string;
  institution?: string;
  referencingStyle?: string;
  
  // Step 3: Writing Upload
  writingSamples?: WritingSampleData[];
  
  // Step 4: AI Analysis (auto-generated)
  aiStyleProfile?: AIStyleProfile;
  
  // Step 5: Confirmation
  confirmed?: boolean;
}

export interface WritingSampleData {
  id?: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  content: string;
}

export interface AIStyleProfile {
  tone: string;
  formality: string;
  sentenceStructure: string;
  vocabularyComplexity: string;
  spellingConvention: 'british' | 'american' | 'mixed';
  keyCharacteristics: string[];
  samplePhrases: string[];
  confidence: number;
  generatedAt: string;
}

export const ONBOARDING_STEPS = [
  { id: 1, title: "Basics", description: "Your location and education level" },
  { id: 2, title: "Academic Context", description: "Your subjects and institution" },
  { id: 3, title: "Writing Samples", description: "Upload your academic writing" },
  { id: 4, title: "AI Analysis", description: "Analyzing your writing style" },
  { id: 5, title: "Confirmation", description: "Review and save your profile" },
] as const;

export const COUNTRIES = [
  { code: "GB", name: "United Kingdom", spelling: "british" },
  { code: "US", name: "United States", spelling: "american" },
  { code: "CA", name: "Canada", spelling: "mixed" },
  { code: "AU", name: "Australia", spelling: "british" },
  { code: "IE", name: "Ireland", spelling: "british" },
  { code: "NZ", name: "New Zealand", spelling: "british" },
  { code: "IN", name: "India", spelling: "british" },
  { code: "ZA", name: "South Africa", spelling: "british" },
  { code: "SG", name: "Singapore", spelling: "british" },
  { code: "AE", name: "United Arab Emirates", spelling: "british" },
  { code: "DE", name: "Germany", spelling: "mixed" },
  { code: "FR", name: "France", spelling: "mixed" },
  { code: "NL", name: "Netherlands", spelling: "mixed" },
  { code: "ES", name: "Spain", spelling: "mixed" },
  { code: "IT", name: "Italy", spelling: "mixed" },
  { code: "PL", name: "Poland", spelling: "mixed" },
  { code: "SE", name: "Sweden", spelling: "mixed" },
  { code: "DK", name: "Denmark", spelling: "mixed" },
  { code: "NO", name: "Norway", spelling: "mixed" },
  { code: "FI", name: "Finland", spelling: "mixed" },
  { code: "CH", name: "Switzerland", spelling: "mixed" },
  { code: "AT", name: "Austria", spelling: "mixed" },
  { code: "BE", name: "Belgium", spelling: "mixed" },
  { code: "LU", name: "Luxembourg", spelling: "mixed" },
  { code: "Other", name: "Other", spelling: "mixed" },
] as const;

export const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "de", name: "German" },
  { code: "fr", name: "French" },
  { code: "es", name: "Spanish" },
  { code: "it", name: "Italian" },
  { code: "nl", name: "Dutch" },
  { code: "pl", name: "Polish" },
  { code: "sv", name: "Swedish" },
  { code: "da", name: "Danish" },
  { code: "fi", name: "Finnish" },
  { code: "no", name: "Norwegian" },
  { code: "pt", name: "Portuguese" },
  { code: "Other", name: "Other" },
] as const;

export const EDUCATION_LEVELS = [
  "A-Level",
  "BTEC Level 3",
  "T-Level",
  "Access to HE",
  "Apprenticeship",
  "Foundation Year",
  "HNC/HND",
  "Undergraduate Degree",
  "Postgraduate/Masters",
  "PhD/Doctorate",
  "Professional Qualification",
  "Adult Learning",
  "Other",
] as const;

export const SUBJECTS = [
  "Computer Science",
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Engineering",
  "Medicine",
  "Law",
  "Economics",
  "Business",
  "Psychology",
  "English Literature",
  "History",
  "Philosophy",
  "Politics",
  "Sociology",
  "Geography",
  "Art & Design",
  "Music",
  "Architecture",
  "Other",
] as const;

export const REFERENCING_STYLES = [
  "Harvard",
  "APA",
  "MLA",
  "Chicago",
  "IEEE",
  "Vancouver",
  "OSCOLA",
  "Other",
] as const;

export const MIN_WRITING_SAMPLE_LENGTH = 500; // words
export const MAX_WRITING_SAMPLE_SIZE = 10 * 1024 * 1024; // 10MB
export const ALLOWED_FILE_TYPES = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"];
