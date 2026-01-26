import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";

const ADMIN_DOMAINS = ["mccaigs.com", "mccaigs.ai", "studentlyai.com"];

function isAdminDomain(email: string): boolean {
  const domain = email.toLowerCase().split("@")[1];
  return domain ? ADMIN_DOMAINS.includes(domain) : false;
}

function isEducationalDomain(email: string): boolean {
  const domain = email.toLowerCase().split("@")[1];
  if (!domain) return false;

  if (domain.endsWith(".edu")) return true;
  if (domain.includes(".edu.")) return true;
  if (domain.includes(".ac.")) return true;
  if (domain.includes(".uni.")) return true;
  if (domain.includes(".college.")) return true;
  if (domain.includes(".school.")) return true;

  return false;
}

function isAllowedEmail(email: string): boolean {
  const normalizedEmail = email.toLowerCase().trim();
  return isAdminDomain(normalizedEmail) || isEducationalDomain(normalizedEmail);
}

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      profile(params) {
        return {
          email: params.email as string,
        };
      },
      validatePasswordRequirements: (password: string) => {
        if (password.length < 8) {
          throw new Error("Password must be at least 8 characters long");
        }
      },
    }),
  ],
  callbacks: {
    async createOrUpdateUser(ctx, args) {
      const email = args.profile?.email as string | undefined;
      
      if (email && args.existingUserId === undefined) {
        if (!isAllowedEmail(email)) {
          throw new Error(
            "StudentlyAI is currently limited to educational email addresses. Please use your college or university email."
          );
        }
      }

      if (args.existingUserId) {
        return args.existingUserId;
      }

      return ctx.db.insert("users", {
        email: email!,
        role: isAdminDomain(email!) ? "ADMIN" : "USER",
      });
    },
  },
});
