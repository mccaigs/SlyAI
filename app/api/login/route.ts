import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signIn } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const email = formData.get("email") as string | null;
  const password = formData.get("password") as string | null;
  const callbackUrl = formData.get("callbackUrl") as string | null;

  // Resolve safe callback URL (pass through to Auth.js)
  const safeCallbackUrl = (() => {
    if (!callbackUrl || typeof callbackUrl !== "string") return "/chat";
    if (!callbackUrl.startsWith("/")) return "/chat";
    if (callbackUrl.startsWith("//")) return "/chat";
    if (callbackUrl.startsWith("/login")) return "/chat";
    return callbackUrl;
  })();

  const buildLoginUrl = (error: string) => {
    const url = new URL(`/login?error=${encodeURIComponent(error)}`, request.url);
    if (callbackUrl) url.searchParams.set("callbackUrl", callbackUrl);
    return url;
  };

  if (!email || !password) {
    return NextResponse.redirect(buildLoginUrl("Email and password are required"));
  }

  const normalizedEmail = email.toLowerCase().trim();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user || !user.password) {
    return NextResponse.redirect(buildLoginUrl("Invalid email or password"));
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    return NextResponse.redirect(buildLoginUrl("Invalid email or password"));
  }

  // Let Auth.js handle the sign-in and redirect
  // Auth.js will redirect to safeCallbackUrl after successful authentication
  await signIn("credentials", {
    email: normalizedEmail,
    password,
    redirectTo: safeCallbackUrl,
  });
}
