import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signIn } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const email = formData.get("email") as string | null;
    const password = formData.get("password") as string | null;

    if (!email || !password) {
      return NextResponse.redirect(
        new URL(
          `/login?error=${encodeURIComponent(
            "Email and password are required"
          )}`,
          request.url
        )
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.password) {
      return NextResponse.redirect(
        new URL(
          `/login?error=${encodeURIComponent("Invalid email or password")}`,
          request.url
        )
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.password!);

    if (!isPasswordValid) {
      return NextResponse.redirect(
        new URL(
          `/login?error=${encodeURIComponent("Invalid email or password")}`,
          request.url
        )
      );
    }

    try {
      await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("NEXT_REDIRECT")) {
        throw error;
      }

      return NextResponse.redirect(
        new URL(
          `/login?error=${encodeURIComponent(
            "Sign in failed. Please try again."
          )}`,
          request.url
        )
      );
    }

    return NextResponse.redirect(new URL("/chat", request.url));
  } catch (error) {
    console.error("/api/login error", error);
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent(
          "Unexpected error. Please try again."
        )}`,
        request.url
      )
    );
  }
}
