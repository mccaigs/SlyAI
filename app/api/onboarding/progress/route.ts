import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { generateId } from "@/lib/id-utils";
import type { 
  BasicsData, 
  AcademicsData, 
  AIWritingAnalysis,
  OnboardingStep 
} from "@/lib/onboarding/types";

interface ProgressRequest {
  step: OnboardingStep;
  basics?: BasicsData;
  academics?: AcademicsData;
  analysis?: AIWritingAnalysis;
}

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const userProfile = await prisma.userProfile.findUnique({
      where: { userId: user.id },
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
      },
    });

    if (!userProfile) {
      return NextResponse.json({ step: 1 });
    }

    return NextResponse.json({
      step: userProfile.onboardingStep,
      basics: userProfile.country ? {
        country: userProfile.country,
        primaryLanguage: userProfile.primaryLanguage,
        educationLevel: userProfile.educationalStage,
      } : undefined,
      academics: userProfile.subjects?.length ? {
        subjects: userProfile.subjects,
        courseName: userProfile.courseName,
        institution: userProfile.institution,
        referencingStyle: userProfile.referencingStyle,
      } : undefined,
    });
  } catch (error) {
    console.error("Failed to load onboarding progress:", error);
    return NextResponse.json(
      { error: "Failed to load progress" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const data: ProgressRequest = await request.json();

    // Validate step
    if (!data.step || data.step < 1 || data.step > 5) {
      return NextResponse.json({ error: "Invalid step" }, { status: 400 });
    }

    // Build update data based on what's provided
    const updateData: Record<string, unknown> = {
      onboardingStep: data.step,
    };

    // Step 1: Basics
    if (data.basics) {
      updateData.country = data.basics.country;
      updateData.primaryLanguage = data.basics.primaryLanguage;
      updateData.educationalStage = data.basics.educationLevel;
    }

    // Step 2: Academics
    if (data.academics) {
      updateData.subjects = data.academics.subjects;
      updateData.courseName = data.academics.courseName || null;
      updateData.institution = data.academics.institution || null;
      updateData.referencingStyle = data.academics.referencingStyle;
    }

    // Step 4: Analysis result (stored in onboardingData for now)
    if (data.analysis) {
      updateData.aiStyleProfile = data.analysis;
    }

    // Upsert user profile
    await prisma.userProfile.upsert({
      where: { userId: user.id },
      create: {
        id: generateId(),
        userId: user.id,
        updatedAt: new Date(),
        ...updateData,
      },
      update: updateData,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to save onboarding progress:", error);
    return NextResponse.json(
      { error: "Failed to save progress" },
      { status: 500 }
    );
  }
}
