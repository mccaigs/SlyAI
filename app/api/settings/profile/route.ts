import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request) {
  try {
    const session = await auth();
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const data = await request.json();

    // Find the user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Handle display name update (stored on User model)
    if (typeof data.displayName === "string") {
      await prisma.user.update({
        where: { id: user.id },
        data: { name: data.displayName },
      });
    }

    // Handle profile fields (stored on UserProfile model)
    const profileFields = [
      "primarySubject",
      "educationalStage",
      "academicYear",
      "townCity",
      "region",
      "learningStyle",
      "learningGoals",
      "challengingTopics",
    ];

    const profileUpdateData: Record<string, string | null> = {};
    for (const field of profileFields) {
      if (typeof data[field] === "string") {
        profileUpdateData[field] = data[field] || null;
      }
    }

    if (Object.keys(profileUpdateData).length > 0) {
      await prisma.userProfile.update({
        where: { userId: user.id },
        data: profileUpdateData,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const session = await auth();
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { userProfile: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      displayName: user.name || "",
      email: user.email,
      primarySubject: user.userProfile?.primarySubject ?? null,
      educationalStage: user.userProfile?.educationalStage ?? null,
      academicYear: user.userProfile?.academicYear ?? null,
      townCity: user.userProfile?.townCity ?? null,
      region: user.userProfile?.region ?? null,
      learningStyle: user.userProfile?.learningStyle ?? null,
      learningGoals: user.userProfile?.learningGoals ?? null,
      challengingTopics: user.userProfile?.challengingTopics ?? null,
    });
  } catch (error) {
    console.error("Profile fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch profile" },
      { status: 500 }
    );
  }
}
