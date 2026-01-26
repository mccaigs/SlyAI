import { NextResponse } from "next/server";
import { auth } from "@/lib/convex-auth-server";
import { prisma } from "@/lib/prisma";
import { locales } from "@/i18n";
import { generateId } from "@/lib/id-utils";

export async function PATCH(request: Request) {
  try {
    const session = await auth();

    if (!session?.user?.email) {
      // Not authenticated - just return success (cookie will handle it)
      return NextResponse.json({ success: true, saved: false });
    }

    const data = await request.json();
    const { locale } = data;

    // Validate locale
    if (!locale || !locales.includes(locale)) {
      return NextResponse.json(
        { error: "Invalid locale" },
        { status: 400 }
      );
    }

    // Find the user
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Update or create user profile with locale
    await prisma.userProfile.upsert({
      where: { userId: user.id },
      update: { locale },
      create: {
        id: generateId(),
        userId: user.id,
        locale,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({ success: true, saved: true });
  } catch (error) {
    console.error("Locale update error:", error);
    return NextResponse.json(
      { error: "Failed to update locale" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.email) {
      return NextResponse.json({ locale: null });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { userProfile: true },
    });

    return NextResponse.json({
      locale: user?.userProfile?.locale || "en-GB",
    });
  } catch (error) {
    console.error("Locale fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch locale" },
      { status: 500 }
    );
  }
}
