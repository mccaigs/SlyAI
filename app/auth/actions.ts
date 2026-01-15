"use server";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { signIn } from "@/lib/auth";
import { redirect } from "next/navigation";
import { generateId } from "@/lib/id-utils";

type ActionResult = { error?: string; success?: boolean };

const ADMIN_DOMAINS = ["mccaigs.com", "mccaigs.ai", "studentlyai.com"];

function extractDomain(email: string): string | null {
  const atIndex = email.lastIndexOf("@");
  if (atIndex === -1) return null;
  return email.slice(atIndex + 1).toLowerCase();
}

function isAdminDomain(domain: string): boolean {
  return ADMIN_DOMAINS.includes(domain.toLowerCase());
}

function isEducationalDomain(domain: string): boolean {
  const d = domain.toLowerCase();

  if (d.endsWith(".edu")) return true;
  if (d.includes(".edu.")) return true;
  if (d.includes(".ac.")) return true;
  if (d.includes(".uni.")) return true;
  if (d.includes(".college.")) return true;
  if (d.includes(".school.")) return true;

  return false;
}

export async function registerAction(
  _prevState: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "Email and password are required" };
  }

  const domain = extractDomain(email);

  if (!domain) {
    return { error: "Invalid email address" };
  }

  const adminDomain = isAdminDomain(domain);

  let institution = await prisma.institutionDomain.findUnique({
    where: { domain },
  });

  if (!institution) {
    const allowed = adminDomain || isEducationalDomain(domain);

    institution = await prisma.institutionDomain.create({
      data: {
        domain,
        label: domain,
        allowed,
      },
    });
  }

  if (!institution.allowed && !adminDomain) {
    return {
      error:
        "StudentlyAI is currently limited to educational email addresses. Please use your college or university email.",
    };
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    return { error: "An account with this email already exists" };
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      id: generateId(),
      email,
      password: hashedPassword,
    },
  });

  await prisma.profile.create({
    data: {
      id: generateId(),
      userId: user.id,
      updatedAt: new Date(),
    },
  });

  try {
    await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
  } catch {}

  redirect("/chat" as any);
}

export async function loginAction(formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    redirect(
      `/login?error=${encodeURIComponent("Email and password are required")}`
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user || !user.password) {
    redirect(
      `/login?error=${encodeURIComponent("Invalid email or password")}`
    );
  }

  const isPasswordValid = await bcrypt.compare(password, user.password!);

  if (!isPasswordValid) {
    redirect(
      `/login?error=${encodeURIComponent("Invalid email or password")}`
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

    redirect(
      `/login?error=${encodeURIComponent("Sign in failed. Please try again.")}`
    );
  }

  redirect("/chat" as any);
}
