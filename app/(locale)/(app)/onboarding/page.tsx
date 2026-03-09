"use client";

import { useState, useCallback, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  Heart,
  Brain,
  Monitor,
  Shield,
  ChevronRight,
  ChevronLeft,
  Check,
  X,
  Loader2,
} from "lucide-react";
import {
  ONBOARDING_STEPS,
  EDUCATIONAL_STAGES,
  SUBJECTS,
  LEARNING_NEEDS,
  LEARNING_SUPPORT_TOOLS,
  LEARNING_STYLES,
  STUDY_FREQUENCIES,
  PRIMARY_DEVICES,
  INTERNET_ACCESS_LEVELS,
  UK_REGIONS,
  type OnboardingData,
  type OnboardingStep,
} from "@/types/onboarding";

const STEP_ICONS = [GraduationCap, Heart, Brain, Monitor, Shield];

export default function OnboardingPage() {
  const router = useRouter();
  const onboardingState = useQuery(api.onboarding.getOnboardingState);
  const saveStep = useMutation(api.onboarding.saveOnboardingStep);
  const advance = useMutation(api.onboarding.advanceOnboardingStep);
  const goBack = useMutation(api.onboarding.goBackOnboardingStep);
  const complete = useMutation(api.onboarding.completeOnboarding);

  const [localData, setLocalData] = useState<OnboardingData>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  // Sync server state to local on load
  useEffect(() => {
    if (onboardingState?.onboardingData) {
      setLocalData(onboardingState.onboardingData as OnboardingData);
    }
    if (onboardingState?.onboardingCompleted) {
      setCompleted(true);
    }
  }, [onboardingState]);

  const currentStep = (onboardingState?.onboardingStep ?? 1) as OnboardingStep;

  const updateLocalData = useCallback(
    (stepKey: string, field: string, value: unknown) => {
      setLocalData((prev) => ({
        ...prev,
        [stepKey]: {
          ...((prev as Record<string, any>)[stepKey] ?? {}),
          [field]: value,
        },
      }));
    },
    []
  );

  const handleSaveAndContinue = async () => {
    setSaving(true);
    setError(null);
    try {
      const stepKeys: Record<number, string> = {
        1: "academicContext",
        2: "supportNeeds",
        3: "learningStyle",
        4: "deviceAccess",
        5: "privacyConsent",
      };
      const key = stepKeys[currentStep];
      const stepData = (localData as Record<string, any>)[key] ?? {};

      await saveStep({ step: currentStep, data: stepData });

      if (currentStep === 5) {
        // Attempt completion
        const privacyConsent = (localData as Record<string, any>)
          .privacyConsent;
        if (!privacyConsent?.dataPolicyAccepted) {
          setError("You must accept the data policy to complete onboarding.");
          setSaving(false);
          return;
        }
        await complete();
        setCompleted(true);
      } else {
        await advance();
      }
    } catch (err: any) {
      setError(err.message || "Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleBack = async () => {
    setSaving(true);
    setError(null);
    try {
      // Save current step data before going back
      const stepKeys: Record<number, string> = {
        1: "academicContext",
        2: "supportNeeds",
        3: "learningStyle",
        4: "deviceAccess",
        5: "privacyConsent",
      };
      const key = stepKeys[currentStep];
      const stepData = (localData as Record<string, any>)[key] ?? {};
      await saveStep({ step: currentStep, data: stepData });
      await goBack();
    } catch (err: any) {
      setError(err.message || "Failed to go back.");
    } finally {
      setSaving(false);
    }
  };

  const handleExit = () => {
    router.push("/chat");
  };

  // Loading state
  if (onboardingState === undefined) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Completion screen
  if (completed) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
            <Check className="h-8 w-8 text-green-600 dark:text-green-400" />
          </div>
          <h1 className="mb-2 text-2xl font-bold text-foreground">
            Onboarding Complete
          </h1>
          <p className="mb-6 text-muted-foreground">
            Your profile is set up. StudentlyAI will now tailor responses to
            your academic context, learning style, and support needs.
          </p>
          <button
            onClick={() => router.push("/chat")}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
          >
            Start chatting
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const StepIcon = STEP_ICONS[currentStep - 1];

  return (
    <div className="flex h-full flex-col">
      {/* Header with exit */}
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold text-foreground">
            Set up your profile
          </h1>
          <p className="text-sm text-muted-foreground">
            This helps StudentlyAI give you better, more relevant answers. You
            can skip this at any time.
          </p>
        </div>
        <button
          onClick={handleExit}
          className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
          Skip for now
        </button>
      </div>

      {/* Progress bar */}
      <div className="border-b border-border px-6 py-3">
        <div className="flex items-center gap-2">
          {ONBOARDING_STEPS.map((step, i) => {
            const Icon = STEP_ICONS[i];
            const isActive = step.id === currentStep;
            const isDone = step.id < currentStep;
            return (
              <div key={step.id} className="flex items-center gap-2">
                {i > 0 && (
                  <div
                    className={`h-px w-6 ${isDone ? "bg-primary" : "bg-border"}`}
                  />
                )}
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : isDone
                        ? "bg-primary/20 text-primary"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isDone ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </div>
                <span
                  className={`hidden text-xs sm:inline ${isActive ? "font-medium text-foreground" : "text-muted-foreground"}`}
                >
                  {step.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-2xl">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <StepIcon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                {ONBOARDING_STEPS[currentStep - 1].title}
              </h2>
              <p className="text-sm text-muted-foreground">
                {ONBOARDING_STEPS[currentStep - 1].description}
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
              {error}
            </div>
          )}

          {currentStep === 1 && (
            <Step1AcademicContext
              data={localData.academicContext ?? {}}
              onChange={(field, value) =>
                updateLocalData("academicContext", field, value)
              }
            />
          )}
          {currentStep === 2 && (
            <Step2SupportNeeds
              data={localData.supportNeeds ?? {}}
              onChange={(field, value) =>
                updateLocalData("supportNeeds", field, value)
              }
            />
          )}
          {currentStep === 3 && (
            <Step3LearningStyle
              data={localData.learningStyle ?? {}}
              onChange={(field, value) =>
                updateLocalData("learningStyle", field, value)
              }
            />
          )}
          {currentStep === 4 && (
            <Step4DeviceAccess
              data={localData.deviceAccess ?? {}}
              onChange={(field, value) =>
                updateLocalData("deviceAccess", field, value)
              }
            />
          )}
          {currentStep === 5 && (
            <Step5PrivacyConsent
              data={localData.privacyConsent ?? {}}
              onChange={(field, value) =>
                updateLocalData("privacyConsent", field, value)
              }
            />
          )}
        </div>
      </div>

      {/* Footer navigation */}
      <div className="flex items-center justify-between border-t border-border px-6 py-4">
        <div>
          {currentStep > 1 && (
            <button
              onClick={handleBack}
              disabled={saving}
              className="flex items-center gap-1 rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">
            Step {currentStep} of 5
          </span>
          <button
            onClick={handleSaveAndContinue}
            disabled={saving}
            className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {currentStep === 5 ? "Complete" : "Continue"}
            {!saving && currentStep < 5 && (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Step Components ─── */

function FieldLabel({
  children,
  optional,
}: {
  children: React.ReactNode;
  optional?: boolean;
}) {
  return (
    <label className="mb-1.5 block text-sm font-medium text-foreground">
      {children}
      {optional && (
        <span className="ml-1 text-xs font-normal text-muted-foreground">
          (optional)
        </span>
      )}
    </label>
  );
}

function SelectField({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string | undefined;
  onChange: (v: string) => void;
  options: readonly string[];
  placeholder?: string;
}) {
  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground transition focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
    >
      <option value="">{placeholder ?? "Select..."}</option>
      {options.map((opt) => (
        <option key={opt} value={opt}>
          {opt}
        </option>
      ))}
    </select>
  );
}

function MultiSelectChips({
  selected,
  onChange,
  options,
}: {
  selected: string[];
  onChange: (v: string[]) => void;
  options: readonly string[];
}) {
  const toggle = (opt: string) => {
    if (selected.includes(opt)) {
      onChange(selected.filter((s) => s !== opt));
    } else {
      onChange([...selected, opt]);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = selected.includes(opt);
        return (
          <button
            key={opt}
            type="button"
            onClick={() => toggle(opt)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              active
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

function TextInput({
  value,
  onChange,
  placeholder,
}: {
  value: string | undefined;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <input
      type="text"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground transition focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
    />
  );
}

function TextArea({
  value,
  onChange,
  placeholder,
  rows,
}: {
  value: string | undefined;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows ?? 3}
      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground transition focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
    />
  );
}

/* ─── Step 1: Academic Context ─── */

function Step1AcademicContext({
  data,
  onChange,
}: {
  data: Record<string, any>;
  onChange: (field: string, value: unknown) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <FieldLabel optional>Course Name</FieldLabel>
        <TextInput
          value={data.courseName}
          onChange={(v) => onChange("courseName", v)}
          placeholder="e.g. BSc Computer Science"
        />
      </div>
      <div>
        <FieldLabel optional>Subjects</FieldLabel>
        <MultiSelectChips
          selected={data.subjects ?? []}
          onChange={(v) => onChange("subjects", v)}
          options={SUBJECTS}
        />
      </div>
      <div>
        <FieldLabel optional>Educational Stage</FieldLabel>
        <SelectField
          value={data.educationalStage}
          onChange={(v) => onChange("educationalStage", v)}
          options={EDUCATIONAL_STAGES}
          placeholder="Select your level..."
        />
      </div>
      <div>
        <FieldLabel optional>Academic Year</FieldLabel>
        <TextInput
          value={data.academicYear}
          onChange={(v) => onChange("academicYear", v)}
          placeholder="e.g. Year 2, Second Year"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <FieldLabel optional>Town / City</FieldLabel>
          <TextInput
            value={data.townCity}
            onChange={(v) => onChange("townCity", v)}
            placeholder="e.g. Manchester"
          />
        </div>
        <div>
          <FieldLabel optional>Region</FieldLabel>
          <SelectField
            value={data.region}
            onChange={(v) => onChange("region", v)}
            options={UK_REGIONS}
            placeholder="Select region..."
          />
        </div>
      </div>
    </div>
  );
}

/* ─── Step 2: Support Needs ─── */

function Step2SupportNeeds({
  data,
  onChange,
}: {
  data: Record<string, any>;
  onChange: (field: string, value: unknown) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <FieldLabel optional>Learning Needs</FieldLabel>
        <p className="mb-2 text-xs text-muted-foreground">
          Select any that apply. This helps us adapt content presentation.
        </p>
        <MultiSelectChips
          selected={data.learningNeeds ?? []}
          onChange={(v) => onChange("learningNeeds", v)}
          options={LEARNING_NEEDS}
        />
      </div>
      <div>
        <FieldLabel optional>Learning Support Tools</FieldLabel>
        <p className="mb-2 text-xs text-muted-foreground">
          Tools you currently use or would benefit from.
        </p>
        <MultiSelectChips
          selected={data.learningSupportTools ?? []}
          onChange={(v) => onChange("learningSupportTools", v)}
          options={LEARNING_SUPPORT_TOOLS}
        />
      </div>
    </div>
  );
}

/* ─── Step 3: Learning Style ─── */

function Step3LearningStyle({
  data,
  onChange,
}: {
  data: Record<string, any>;
  onChange: (field: string, value: unknown) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <FieldLabel optional>Preferred Learning Style</FieldLabel>
        <SelectField
          value={data.learningStyle}
          onChange={(v) => onChange("learningStyle", v)}
          options={LEARNING_STYLES}
          placeholder="How do you learn best?"
        />
      </div>
      <div>
        <FieldLabel optional>Learning Goals</FieldLabel>
        <TextArea
          value={data.learningGoals}
          onChange={(v) => onChange("learningGoals", v)}
          placeholder="What are you hoping to achieve? e.g. Improve essay writing, understand calculus better..."
        />
      </div>
      <div>
        <FieldLabel optional>Challenging Topics</FieldLabel>
        <TextInput
          value={
            Array.isArray(data.challengingTopics)
              ? data.challengingTopics.join(", ")
              : data.challengingTopics ?? ""
          }
          onChange={(v) =>
            onChange(
              "challengingTopics",
              v
                .split(",")
                .map((s: string) => s.trim())
                .filter(Boolean)
            )
          }
          placeholder="Comma-separated, e.g. Statistics, Organic Chemistry"
        />
      </div>
      <div>
        <FieldLabel optional>Study Frequency</FieldLabel>
        <SelectField
          value={data.studyFrequency}
          onChange={(v) => onChange("studyFrequency", v)}
          options={STUDY_FREQUENCIES}
          placeholder="How often do you study?"
        />
      </div>
    </div>
  );
}

/* ─── Step 4: Device & Access ─── */

function Step4DeviceAccess({
  data,
  onChange,
}: {
  data: Record<string, any>;
  onChange: (field: string, value: unknown) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <FieldLabel optional>Primary Device</FieldLabel>
        <SelectField
          value={data.primaryDevice}
          onChange={(v) => onChange("primaryDevice", v)}
          options={PRIMARY_DEVICES}
          placeholder="What do you mainly use?"
        />
      </div>
      <div>
        <FieldLabel optional>Internet Access</FieldLabel>
        <SelectField
          value={data.internetAccess}
          onChange={(v) => onChange("internetAccess", v)}
          options={INTERNET_ACCESS_LEVELS}
          placeholder="How reliable is your connection?"
        />
      </div>
    </div>
  );
}

/* ─── Step 5: Privacy & Consent ─── */

function Step5PrivacyConsent({
  data,
  onChange,
}: {
  data: Record<string, any>;
  onChange: (field: string, value: unknown) => void;
}) {
  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-muted/50 p-4">
        <h3 className="mb-2 text-sm font-semibold text-foreground">
          Data Policy
        </h3>
        <p className="mb-3 text-xs text-muted-foreground leading-relaxed">
          StudentlyAI processes your inputs to provide AI-powered academic
          assistance. Your onboarding data is used solely to personalise your
          experience — improving the relevance and quality of AI responses. We do
          not sell your data. You can update or delete your profile at any time
          in Settings.
        </p>
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={data.dataPolicyAccepted ?? false}
            onChange={(e) => onChange("dataPolicyAccepted", e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary"
          />
          <span className="text-sm text-foreground">
            I accept the data policy and understand how my data is used.{" "}
            <span className="text-xs text-muted-foreground">(Required)</span>
          </span>
        </label>
      </div>

      <div className="rounded-lg border border-border bg-muted/50 p-4">
        <h3 className="mb-2 text-sm font-semibold text-foreground">
          Help Improve StudentlyAI
        </h3>
        <p className="mb-3 text-xs text-muted-foreground leading-relaxed">
          Optionally allow anonymised interaction data to help improve our AI
          models. This is entirely voluntary and does not affect your experience.
        </p>
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={data.modelImprovementConsent ?? false}
            onChange={(e) =>
              onChange("modelImprovementConsent", e.target.checked)
            }
            className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary"
          />
          <span className="text-sm text-foreground">
            I consent to anonymised data being used to improve AI models.{" "}
            <span className="text-xs text-muted-foreground">(Optional)</span>
          </span>
        </label>
      </div>
    </div>
  );
}
