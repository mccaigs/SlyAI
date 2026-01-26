import { redirect } from "next/navigation";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { OnboardingWizard } from "./components/onboarding-wizard";
import type { OnboardingState, WritingSampleData } from "@/lib/onboarding/types";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const session = await auth();

  if (!session?.user?.email) {
    redirect("/login");
  }

  // Get or create user profile with current onboarding state
  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: {
      id: true,
      onboardingCompleted: true,
      userProfile: {
        select: {
          onboardingStep: true,
          onboardingData: true,
          country: true,
          primaryLanguage: true,
          educationalStage: true,
          subjects: true,
          courseName: true,
          institution: true,
          referencingStyle: true,
          writingSamples: {
            select: {
              id: true,
              fileName: true,
              fileType: true,
              fileSize: true,
              wordCount: true,
              uploadedAt: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    redirect("/login");
  }

  if (user.onboardingCompleted) {
    redirect("/chat");
  }

  // Build current state from database
  const profile = user.userProfile;
  const currentStep = profile?.onboardingStep ?? 1;

  const initialState: OnboardingState = {
    step: currentStep as 1 | 2 | 3 | 4 | 5,
    basics: profile?.country
      ? {
        country: profile.country,
        primaryLanguage: profile.primaryLanguage ?? "en",
        educationLevel: (profile.educationalStage ?? "undergraduate") as "gcse" | "a-level" | "undergraduate" | "postgraduate" | "doctoral" | "professional",
      }
      : undefined,
    academics:
      profile?.subjects && profile.subjects.length > 0
        ? {
          subjects: profile.subjects,
          courseName: profile.courseName ?? "",
          institution: profile.institution ?? "",
          referencingStyle: (profile.referencingStyle ?? "harvard") as "harvard" | "apa" | "mla" | "chicago" | "oscola" | "ieee" | "vancouver" | "other",
        }
        : undefined,
    writingSamples: profile?.writingSamples?.map((s: { id: string; fileName: string; fileType: string; fileSize: number; wordCount: number; uploadedAt: Date }) => ({
      id: s.id,
      fileName: s.fileName,
      fileType: s.fileType,
      fileSize: s.fileSize,
      wordCount: s.wordCount,
      uploadedAt: s.uploadedAt,
    })) as WritingSampleData[] | undefined,
  };

  return <OnboardingWizard userId={user.id} initialState={initialState} />;
}
