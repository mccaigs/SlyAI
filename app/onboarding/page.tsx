"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronRight,
  ChevronLeft,
  GraduationCap,
  Accessibility,
  Brain,
  Laptop,
  Shield,
  Check,
  Loader2,
} from "lucide-react";
import { StudentlyLogo } from "@/components/icons/studently-logo";

const STEPS = [
  { id: 1, title: "Academic Context", icon: GraduationCap },
  { id: 2, title: "Support Needs", icon: Accessibility },
  { id: 3, title: "Learning Style", icon: Brain },
  { id: 4, title: "Device & Access", icon: Laptop },
  { id: 5, title: "Privacy & Consent", icon: Shield },
];

const EDUCATIONAL_STAGES = [
  // Further Education (Post-16)
  "A-Level",
  "BTEC Level 3",
  "T-Level",
  "Access to HE",
  "Apprenticeship",
  "Foundation Year",
  // Higher Education
  "HNC/HND",
  "Undergraduate Degree",
  "Postgraduate/Masters",
  "PhD/Doctorate",
  // Other
  "Professional Qualification",
  "Adult Learning",
  "Other",
];

const UK_REGIONS = [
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
];

const LEARNING_NEEDS = [
  "Dyslexia",
  "Dyspraxia",
  "ADHD",
  "ASD",
  "Visual impairment",
  "Hearing impairment",
  "Other",
  "None",
];

const SUPPORT_TOOLS = [
  "Text-to-speech",
  "Speech-to-text",
  "Simplified language",
  "Larger fonts",
  "Reduced cognitive load mode",
  "Dyslexia-friendly fonts",
];

const LEARNING_STYLES = [
  { value: "visual", label: "Visual", description: "I learn best through images, diagrams, and videos" },
  { value: "auditory", label: "Auditory", description: "I learn best through listening and discussion" },
  { value: "kinaesthetic", label: "Kinaesthetic", description: "I learn best through hands-on activities" },
  { value: "mixed", label: "Mixed", description: "I use a combination of learning styles" },
];

const STUDY_FREQUENCIES = [
  "Daily",
  "A few times a week",
  "Weekly",
  "Occasionally",
];

const DEVICES = [
  { value: "laptop", label: "Laptop / Desktop" },
  { value: "tablet", label: "Tablet" },
  { value: "smartphone", label: "Smartphone" },
];

const INTERNET_ACCESS = [
  { value: "reliable", label: "Yes, reliable internet" },
  { value: "sometimes unreliable", label: "Sometimes unreliable" },
  { value: "limited", label: "Limited access" },
];

interface OnboardingData {
  primarySubject: string;
  educationalStage: string;
  academicYear: string;
  townCity: string;
  region: string;
  learningNeeds: string[];
  learningSupportTools: string[];
  learningStyle: string;
  learningGoals: string;
  challengingTopics: string;
  studyFrequency: string;
  primaryDevice: string;
  internetAccess: string;
  dataPolicyAccepted: boolean;
  modelImprovementConsent: boolean;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [data, setData] = useState<OnboardingData>({
    primarySubject: "",
    educationalStage: "",
    academicYear: "",
    townCity: "",
    region: "",
    learningNeeds: [],
    learningSupportTools: [],
    learningStyle: "",
    learningGoals: "",
    challengingTopics: "",
    studyFrequency: "",
    primaryDevice: "",
    internetAccess: "",
    dataPolicyAccepted: false,
    modelImprovementConsent: false,
  });

  const updateField = <K extends keyof OnboardingData>(field: K, value: OnboardingData[K]) => {
    setData((prev) => ({ ...prev, [field]: value }));
  };

  const toggleArrayField = (field: "learningNeeds" | "learningSupportTools", value: string) => {
    setData((prev) => {
      const arr = prev[field];
      if (arr.includes(value)) {
        return { ...prev, [field]: arr.filter((v) => v !== value) };
      }
      return { ...prev, [field]: [...arr, value] };
    });
  };

  const canProceed = () => {
    switch (currentStep) {
      case 1:
        return data.primarySubject && data.educationalStage;
      case 2:
        return true; // Optional step
      case 3:
        return data.learningStyle;
      case 4:
        return data.primaryDevice && data.internetAccess;
      case 5:
        return data.dataPolicyAccepted;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (currentStep < 5) {
      setCurrentStep((s) => s + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((s) => s - 1);
    }
  };

  const handleSubmit = async () => {
    if (!data.dataPolicyAccepted) return;
    
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (response.ok) {
        router.push("/chat");
      } else {
        console.error("Failed to save onboarding data");
        setIsSubmitting(false);
      }
    } catch (error) {
      console.error("Error submitting onboarding:", error);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Header */}
      <header className="flex shrink-0 items-center justify-center px-4 py-6">
        <div className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <StudentlyLogo className="h-7 w-10" />
          StudentlyAI
        </div>
      </header>

      {/* Progress indicator */}
      <div className="mx-auto w-full max-w-2xl px-4">
        <div className="flex items-center justify-between">
          {STEPS.map((step, index) => (
            <div key={step.id} className="flex flex-1 items-center">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                  currentStep > step.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : currentStep === step.id
                    ? "border-primary bg-background text-primary"
                    : "border-border bg-background text-muted-foreground"
                }`}
              >
                {currentStep > step.id ? (
                  <Check className="h-5 w-5" />
                ) : (
                  <step.icon className="h-5 w-5" />
                )}
              </div>
              {index < STEPS.length - 1 && (
                <div
                  className={`h-0.5 flex-1 transition-colors ${
                    currentStep > step.id ? "bg-primary" : "bg-border"
                  }`}
                />
              )}
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between">
          {STEPS.map((step) => (
            <span
              key={step.id}
              className={`text-xs ${
                currentStep === step.id ? "text-foreground font-medium" : "text-muted-foreground"
              }`}
              style={{ width: `${100 / STEPS.length}%`, textAlign: "center" }}
            >
              <span className="hidden sm:inline">{step.title}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Main content */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-2xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"
            >
              {/* Step 1: Academic Context */}
              {currentStep === 1 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-semibold text-foreground sm:text-2xl">
                      Tell us about your studies
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      This helps us personalise your learning experience.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-foreground">
                        What course or subject are you currently studying?
                      </label>
                      <input
                        type="text"
                        value={data.primarySubject}
                        onChange={(e) => updateField("primarySubject", e.target.value)}
                        placeholder="e.g. GCSE English Literature"
                        className="mt-1.5 w-full rounded-lg border border-border bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-foreground">
                        What educational stage are you at?
                      </label>
                      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {EDUCATIONAL_STAGES.map((stage) => (
                          <button
                            key={stage}
                            type="button"
                            onClick={() => updateField("educationalStage", stage)}
                            className={`rounded-lg border px-4 py-3 text-sm transition ${
                              data.educationalStage === stage
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-foreground hover:bg-muted"
                            }`}
                          >
                            {stage}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-foreground">
                        Which academic year are you in?
                      </label>
                      <input
                        type="text"
                        value={data.academicYear}
                        onChange={(e) => updateField("academicYear", e.target.value)}
                        placeholder="e.g. Year 11, Year 1 of A-Levels"
                        className="mt-1.5 w-full rounded-lg border border-border bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-sm font-medium text-foreground">
                          Town/City
                        </label>
                        <input
                          type="text"
                          value={data.townCity}
                          onChange={(e) => updateField("townCity", e.target.value)}
                          placeholder="e.g. Manchester"
                          className="mt-1.5 w-full rounded-lg border border-border bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-foreground">
                          UK Region
                        </label>
                        <select
                          value={data.region}
                          onChange={(e) => updateField("region", e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-border bg-background px-4 py-3 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          <option value="">Select region</option>
                          {UK_REGIONS.map((region) => (
                            <option key={region} value={region}>
                              {region}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: ASN/SEND */}
              {currentStep === 2 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-semibold text-foreground sm:text-2xl">
                      Support Needs
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Help us understand how we can best support your learning. This is optional.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-foreground">
                        Do you have any Additional Support Needs (ASN) or Special Educational Needs and Disabilities (SEND)?
                      </label>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Select all that apply, or choose "None" if not applicable.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {LEARNING_NEEDS.map((need) => (
                          <button
                            key={need}
                            type="button"
                            onClick={() => {
                              if (need === "None") {
                                updateField("learningNeeds", ["None"]);
                              } else {
                                const newNeeds = data.learningNeeds.filter((n) => n !== "None");
                                if (newNeeds.includes(need)) {
                                  updateField("learningNeeds", newNeeds.filter((n) => n !== need));
                                } else {
                                  updateField("learningNeeds", [...newNeeds, need]);
                                }
                              }
                            }}
                            className={`rounded-full border px-4 py-2 text-sm transition ${
                              data.learningNeeds.includes(need)
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-foreground hover:bg-muted"
                            }`}
                          >
                            {need}
                          </button>
                        ))}
                      </div>
                    </div>

                    {data.learningNeeds.length > 0 && !data.learningNeeds.includes("None") && (
                      <div>
                        <label className="block text-sm font-medium text-foreground">
                          What tools or adjustments support your learning best?
                        </label>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Select all that apply.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {SUPPORT_TOOLS.map((tool) => (
                            <button
                              key={tool}
                              type="button"
                              onClick={() => toggleArrayField("learningSupportTools", tool)}
                              className={`rounded-full border px-4 py-2 text-sm transition ${
                                data.learningSupportTools.includes(tool)
                                  ? "border-primary bg-primary/10 text-primary"
                                  : "border-border text-foreground hover:bg-muted"
                              }`}
                            >
                              {tool}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Step 3: Learning Style */}
              {currentStep === 3 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-semibold text-foreground sm:text-2xl">
                      Your Learning Style
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Tell us how you prefer to learn so we can tailor our responses.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-foreground">
                        What is your preferred learning style?
                      </label>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {LEARNING_STYLES.map((style) => (
                          <button
                            key={style.value}
                            type="button"
                            onClick={() => updateField("learningStyle", style.value)}
                            className={`rounded-lg border p-4 text-left transition ${
                              data.learningStyle === style.value
                                ? "border-primary bg-primary/10"
                                : "border-border hover:bg-muted"
                            }`}
                          >
                            <span className={`font-medium ${data.learningStyle === style.value ? "text-primary" : "text-foreground"}`}>
                              {style.label}
                            </span>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {style.description}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-foreground">
                        What are your main goals for using StudentlyAI?
                      </label>
                      <textarea
                        value={data.learningGoals}
                        onChange={(e) => updateField("learningGoals", e.target.value)}
                        placeholder="e.g. Improve my essay writing, prepare for exams, understand complex topics..."
                        rows={3}
                        className="mt-1.5 w-full resize-none rounded-lg border border-border bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-foreground">
                        Which topics or subjects do you find most challenging?
                      </label>
                      <textarea
                        value={data.challengingTopics}
                        onChange={(e) => updateField("challengingTopics", e.target.value)}
                        placeholder="e.g. Algebra, Shakespeare, Chemical equations..."
                        rows={2}
                        className="mt-1.5 w-full resize-none rounded-lg border border-border bg-background px-4 py-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-foreground">
                        How often do you plan to use StudentlyAI?
                      </label>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {STUDY_FREQUENCIES.map((freq) => (
                          <button
                            key={freq}
                            type="button"
                            onClick={() => updateField("studyFrequency", freq)}
                            className={`rounded-full border px-4 py-2 text-sm transition ${
                              data.studyFrequency === freq
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-foreground hover:bg-muted"
                            }`}
                          >
                            {freq}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 4: Device & Access */}
              {currentStep === 4 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-semibold text-foreground sm:text-2xl">
                      Device & Access
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Help us optimise your experience for your setup.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-foreground">
                        What device will you primarily use?
                      </label>
                      <div className="mt-3 grid gap-3 sm:grid-cols-3">
                        {DEVICES.map((device) => (
                          <button
                            key={device.value}
                            type="button"
                            onClick={() => updateField("primaryDevice", device.value)}
                            className={`rounded-lg border p-4 text-center transition ${
                              data.primaryDevice === device.value
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-foreground hover:bg-muted"
                            }`}
                          >
                            {device.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-foreground">
                        Do you have reliable internet access?
                      </label>
                      <div className="mt-3 grid gap-3">
                        {INTERNET_ACCESS.map((access) => (
                          <button
                            key={access.value}
                            type="button"
                            onClick={() => updateField("internetAccess", access.value)}
                            className={`rounded-lg border p-4 text-left transition ${
                              data.internetAccess === access.value
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border text-foreground hover:bg-muted"
                            }`}
                          >
                            {access.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 5: Consent */}
              {currentStep === 5 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-semibold text-foreground sm:text-2xl">
                      Privacy & Consent
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Please review and accept our policies to continue.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4 transition hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={data.dataPolicyAccepted}
                        onChange={(e) => updateField("dataPolicyAccepted", e.target.checked)}
                        className="mt-0.5 h-5 w-5 shrink-0 rounded border-border text-primary focus:ring-primary"
                      />
                      <div>
                        <span className="font-medium text-foreground">
                          I have read and understood the data privacy policy
                        </span>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Your data is stored securely and used only to provide and improve your learning experience.{" "}
                          <a href="/privacy" className="text-primary underline">
                            Read full policy
                          </a>
                        </p>
                      </div>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-4 transition hover:bg-muted/50">
                      <input
                        type="checkbox"
                        checked={data.modelImprovementConsent}
                        onChange={(e) => updateField("modelImprovementConsent", e.target.checked)}
                        className="mt-0.5 h-5 w-5 shrink-0 rounded border-border text-primary focus:ring-primary"
                      />
                      <div>
                        <span className="font-medium text-foreground">
                          I agree that my anonymised performance data may be used to improve StudentlyAI
                        </span>
                        <p className="mt-1 text-sm text-muted-foreground">
                          This is optional. Your personal information is never shared.
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Navigation buttons */}
          <div className="mt-6 flex items-center justify-between">
            <button
              type="button"
              onClick={handleBack}
              disabled={currentStep === 1}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                currentStep === 1
                  ? "cursor-not-allowed text-muted-foreground"
                  : "text-foreground hover:bg-muted"
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>

            {currentStep < 5 ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={!canProceed()}
                className={`flex items-center gap-2 rounded-lg px-6 py-2 text-sm font-medium transition ${
                  canProceed()
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "cursor-not-allowed bg-muted text-muted-foreground"
                }`}
              >
                Continue
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canProceed() || isSubmitting}
                className={`flex items-center gap-2 rounded-lg px-6 py-2 text-sm font-medium transition ${
                  canProceed() && !isSubmitting
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "cursor-not-allowed bg-muted text-muted-foreground"
                }`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    Get Started
                    <ChevronRight className="h-4 w-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
