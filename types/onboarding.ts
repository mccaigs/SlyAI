// Onboarding types and interfaces
// Phase 3: Non-blocking onboarding that improves AI quality without restricting access

export type OnboardingStep = 1 | 2 | 3 | 4 | 5;

export interface AcademicContext {
  courseName?: string;
  subjects?: string[];
  educationalStage?: string;
  academicYear?: string;
  townCity?: string;
  region?: string;
}

export interface SupportNeeds {
  learningNeeds?: string[];
  learningSupportTools?: string[];
}

export interface LearningStyle {
  learningStyle?: string;
  learningGoals?: string;
  challengingTopics?: string[];
  studyFrequency?: string;
}

export interface DeviceAccess {
  primaryDevice?: string;
  internetAccess?: string;
}

export interface PrivacyConsent {
  dataPolicyAccepted?: boolean;
  modelImprovementConsent?: boolean;
}

export interface OnboardingData {
  academicContext?: AcademicContext;
  supportNeeds?: SupportNeeds;
  learningStyle?: LearningStyle;
  deviceAccess?: DeviceAccess;
  privacyConsent?: PrivacyConsent;
}

export interface OnboardingState {
  onboardingCompleted: boolean;
  onboardingStep: OnboardingStep;
  onboardingData: OnboardingData;
}

export const ONBOARDING_STEPS = [
  { id: 1 as OnboardingStep, title: "Academic Context", description: "Your course, subjects, and education level" },
  { id: 2 as OnboardingStep, title: "Support Needs", description: "Learning needs and support tools" },
  { id: 3 as OnboardingStep, title: "Learning Style", description: "How you learn best" },
  { id: 4 as OnboardingStep, title: "Device & Access", description: "Your devices and internet access" },
  { id: 5 as OnboardingStep, title: "Privacy & Consent", description: "Data policy and preferences" },
] as const;

export const EDUCATIONAL_STAGES = [
  "KS3",
  "GCSE",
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

export const LEARNING_NEEDS = [
  "Dyslexia",
  "Dyspraxia",
  "ADHD",
  "Autism Spectrum",
  "Visual Impairment",
  "Hearing Impairment",
  "English as Additional Language",
  "None",
  "Prefer not to say",
  "Other",
] as const;

export const LEARNING_SUPPORT_TOOLS = [
  "Screen reader",
  "Text-to-speech",
  "Speech-to-text",
  "Spell checker",
  "Mind mapping software",
  "Note-taking apps",
  "None",
  "Other",
] as const;

export const LEARNING_STYLES = [
  "Visual (diagrams, charts, videos)",
  "Auditory (lectures, discussions, podcasts)",
  "Reading/Writing (notes, textbooks, articles)",
  "Kinesthetic (hands-on, practice, experiments)",
  "Mixed / No preference",
] as const;

export const STUDY_FREQUENCIES = [
  "Daily",
  "Several times a week",
  "Weekly",
  "A few times a month",
  "Before exams only",
] as const;

export const PRIMARY_DEVICES = [
  "Laptop",
  "Desktop",
  "Tablet",
  "Smartphone",
  "Chromebook",
] as const;

export const INTERNET_ACCESS_LEVELS = [
  "Reliable broadband",
  "Mobile data only",
  "Shared / limited access",
  "Intermittent",
] as const;

export const UK_REGIONS = [
  "East Midlands",
  "East of England",
  "London",
  "North East",
  "North West",
  "Northern Ireland",
  "Scotland",
  "South East",
  "South West",
  "Wales",
  "West Midlands",
  "Yorkshire and the Humber",
  "Other / Outside UK",
] as const;
