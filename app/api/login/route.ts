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

    // Normalize email to lowercase for case-insensitive lookup
    const normalizedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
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

    // Use signIn with the normalized email
    // The signIn function may throw a NEXT_REDIRECT which is expected
    try {
      await signIn("credentials", {
        email: normalizedEmail,
        password,
        redirect: false,
      });
    } catch (error: unknown) {
      // NEXT_REDIRECT is expected behavior from NextAuth when redirect: false
      // but authentication was successful. We can safely ignore this.
      const message = error instanceof Error ? error.message : String(error);
      if (!message.includes("NEXT_REDIRECT")) {
        // Only log and redirect for actual errors
        console.error("signIn error:", error);
        return NextResponse.redirect(
          new URL(
            `/login?error=${encodeURIComponent(
              "Sign in failed. Please try again."
            )}`,
            request.url
          )
        );
      }
      // NEXT_REDIRECT means auth was successful, continue to redirect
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
