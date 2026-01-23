import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signIn } from "@/lib/auth";

export async function POST(request: NextRequest) {
  let callbackUrl: string | null = null;
  try {
    const formData = await request.formData();
    const email = formData.get("email") as string | null;
    const password = formData.get("password") as string | null;
    callbackUrl = formData.get("callbackUrl") as string | null;

    const resolveCallbackUrl = () => {
      if (!callbackUrl || typeof callbackUrl !== "string") return "/chat";
      if (!callbackUrl.startsWith("/")) return "/chat";
      if (callbackUrl.startsWith("//")) return "/chat";
      if (callbackUrl.startsWith("/login")) return "/chat";
      return callbackUrl;
    };

    if (!email || !password) {
      const loginUrl = new URL(
        `/login?error=${encodeURIComponent(
          "Email and password are required"
        )}`,
        request.url
      );
      if (callbackUrl) {
        loginUrl.searchParams.set("callbackUrl", callbackUrl);
      }
      return NextResponse.redirect(loginUrl);
    }

    // Normalize email to lowercase for case-insensitive lookup
    const normalizedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || !user.password) {
      const loginUrl = new URL(
        `/login?error=${encodeURIComponent("Invalid email or password")}`,
        request.url
      );
      if (callbackUrl) {
        loginUrl.searchParams.set("callbackUrl", callbackUrl);
      }
      return NextResponse.redirect(loginUrl);
    }

    const isPasswordValid = await bcrypt.compare(password, user.password!);

    if (!isPasswordValid) {
      const loginUrl = new URL(
        `/login?error=${encodeURIComponent("Invalid email or password")}`,
        request.url
      );
      if (callbackUrl) {
        loginUrl.searchParams.set("callbackUrl", callbackUrl);
      }
      return NextResponse.redirect(loginUrl);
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
        const loginUrl = new URL(
          `/login?error=${encodeURIComponent(
            "Sign in failed. Please try again."
          )}`,
          request.url
        );
        if (callbackUrl) {
          loginUrl.searchParams.set("callbackUrl", callbackUrl);
        }
        return NextResponse.redirect(loginUrl);
      }
      // NEXT_REDIRECT means auth was successful, continue to redirect
    }

    return NextResponse.redirect(new URL(resolveCallbackUrl(), request.url));
  } catch (error) {
    console.error("/api/login error", error);
    const fallbackUrl = new URL(
      `/login?error=${encodeURIComponent(
        "Unexpected error. Please try again."
      )}`,
      request.url
    );
    if (callbackUrl) {
      fallbackUrl.searchParams.set("callbackUrl", callbackUrl);
    }
    return NextResponse.redirect(fallbackUrl);
  }
}
