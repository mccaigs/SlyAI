import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { fetchQuery, fetchMutation } from "convex/nextjs";
import { api } from "@/convex/_generated/api";

export const dynamic = "force-dynamic";

/**
 * Post-login redirect handler (convenience routing only)
 * 
 * This component provides initial routing after login based on user role.
 * 
 * Step 1: Upsert the Clerk user into Convex (links pre-created users,
 *         flips PENDING_INVITE → ACTIVE, preserves SUPERADMIN roles).
 * Step 2: Route based on the resulting Convex role.
 * 
 * Routing logic:
 * - ADMIN/SUPERADMIN role → /admin
 * - Fallback: username === "admin" → /admin (legacy compatibility)
 * - All other users → /chat
 * 
 * IMPORTANT: This is NOT a security boundary. The actual admin access control
 * is enforced by /app/admin/layout.tsx, which validates roles on every request.
 * This page only provides convenient initial routing.
 */
 export default async function PostLoginPage({
   searchParams,
 }: {
   searchParams: Promise<{ callbackUrl?: string }>;
 }) {
  const session = await auth();
  const userId = session.userId;
  const { callbackUrl } = await searchParams;
  
  if (!userId) {
    const { redirectToSignIn } = await auth();
    return redirectToSignIn();
  }

  const user = await currentUser();

  try {
    const token = await session.getToken({ template: "convex" });
    
    if (token) {
      // Step 1: Upsert Clerk identity into Convex users table.
      // Idempotent — safe to call on every login. Links pre-created
      // (PENDING_INVITE) users by email, sets subject, activates status.
      await fetchMutation(
        api.users.upsertUserFromAuth,
        {
          subject: userId,
          email: user?.emailAddresses?.[0]?.emailAddress ?? undefined,
          name: [user?.firstName, user?.lastName].filter(Boolean).join(" ") || undefined,
          imageUrl: user?.imageUrl ?? undefined,
        },
        { token }
      );

      // Step 2: Read back the (now-guaranteed) user record for routing
      const userData = await fetchQuery(
        api.users.getMe,
        {},
        { token }
      );

      // Route admins to admin panel
      if (userData?.role === "ADMIN" || userData?.role === "SUPERADMIN") {
        redirect("/admin");
      }
    }
  } catch {
    // If Convex upsert/lookup fails, fall through to username check
  }

  if (callbackUrl) {
    redirect(callbackUrl as any);
  }

  // Fallback: legacy username-based routing for backwards compatibility
  if (user?.username === "admin") {
    redirect("/admin");
  }

  // Default: regular users go to chat
  redirect("/chat");
}
