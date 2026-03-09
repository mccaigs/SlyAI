import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

/**
 * POST /api/bootstrap-user
 *
 * Server-to-server endpoint called by the Next.js /api/user/bootstrap route.
 * Verifies a shared secret (BOOTSTRAP_SECRET env var on both sides), then
 * delegates to the internalMutation that upserts the user without requiring
 * Convex JWT auth.  This bypasses the client-side JWT-template mismatch that
 * prevents ConvexProviderWithClerk from establishing auth.
 */
http.route({
  path: "/api/bootstrap-user",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const secret = request.headers.get("x-bootstrap-secret");
    const expected = process.env.BOOTSTRAP_SECRET;

    if (!expected || !secret || secret !== expected) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    try {
      const body = await request.json();
      const { subject, email, name, imageUrl, appKey } = body as {
        subject: string;
        email?: string;
        name?: string;
        imageUrl?: string;
        appKey?: string;
      };

      if (!subject) {
        return new Response(
          JSON.stringify({ error: "Missing required field: subject" }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }

      const userId = await ctx.runMutation(
        internal.users.upsertUserFromAuthInternal,
        { subject, email, name, imageUrl, appKey }
      );

      return new Response(JSON.stringify({ ok: true, userId }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Internal error";
      return new Response(JSON.stringify({ error: message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  }),
});

export default http;
