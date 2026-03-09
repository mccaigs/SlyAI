"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";

/**
 * UserBootstrap — ensures a Convex user record exists for the signed-in Clerk user.
 *
 * Instead of calling the Convex mutation directly (which requires the client-side
 * ConvexProviderWithClerk JWT auth to be working), this component calls a Next.js
 * API route that verifies Clerk auth server-side and then calls a Convex
 * internalMutation via an httpAction with a shared secret.
 *
 * This bypasses the JWT-template mismatch where the Clerk "convex" JWT template
 * is missing or misconfigured, causing useConvexAuth().isAuthenticated to be false
 * or ctx.auth.getUserIdentity() to return null.
 *
 * After bootstrap, also records the browser fingerprint and IP address for the
 * referral anti-cheat system (non-blocking, best-effort).
 */
export function UserBootstrap() {
  const { user, isLoaded: clerkLoaded } = useUser();
  const hasRun = useRef(false);

  useEffect(() => {
    console.log("[UserBootstrap] state:", { clerkLoaded, hasUser: !!user, hasRun: hasRun.current });
    if (!clerkLoaded || !user) return;
    if (hasRun.current) return;
    hasRun.current = true;

    console.log("[UserBootstrap] calling /api/user/bootstrap for:", user.id);

    fetch("/api/user/bootstrap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.text();
          throw new Error(`Bootstrap API ${res.status}: ${body}`);
        }
        return res.json();
      })
      .then((data) => {
        console.log("[UserBootstrap] bootstrap succeeded:", data);
        // After bootstrap, record referral anti-cheat signals (best-effort, non-blocking)
        recordReferralSignals().catch((err) => {
          console.warn("[UserBootstrap] referral signal recording failed (non-fatal):", err);
        });
      })
      .catch((err) => {
        console.error("[UserBootstrap] bootstrap FAILED:", err);
        hasRun.current = false;
      });
  }, [clerkLoaded, user]);

  return null;
}

/**
 * Generate a browser fingerprint hash and record it along with the IP address
 * for the referral anti-cheat system.
 *
 * Reads the referral code from the URL search params (?ref=CODE) if present.
 * All signals are sent to /api/referral/record-signup which captures the real
 * server-side IP and schedules the Convex anti-cheat checks.
 */
async function recordReferralSignals(): Promise<void> {
  const fingerprintHash = await generateBrowserFingerprint();

  // Read referral code from URL query param (?ref=CODE)
  const referralCode = typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("ref") ?? undefined
    : undefined;

  await fetch("/api/referral/record-signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fingerprintHash,
      userAgent: navigator.userAgent,
      referralCode,
    }),
  });
}

/**
 * Generate a stable browser fingerprint hash from available browser signals.
 * Combines: canvas fingerprint, screen resolution, timezone, language, platform,
 * color depth, hardware concurrency, and WebGL renderer.
 *
 * Returns a hex SHA-256 hash of the combined signal string.
 */
async function generateBrowserFingerprint(): Promise<string> {
  const signals: string[] = [];

  // Screen resolution + color depth
  signals.push(`screen:${screen.width}x${screen.height}x${screen.colorDepth}`);

  // Timezone
  signals.push(`tz:${Intl.DateTimeFormat().resolvedOptions().timeZone}`);

  // Language
  signals.push(`lang:${navigator.language}`);

  // Platform
  signals.push(`platform:${navigator.platform}`);

  // Hardware concurrency (CPU cores)
  signals.push(`cores:${navigator.hardwareConcurrency ?? 0}`);

  // Canvas fingerprint
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 200;
    canvas.height = 50;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.textBaseline = "top";
      ctx.font = "14px Arial";
      ctx.fillStyle = "#f60";
      ctx.fillRect(125, 1, 62, 20);
      ctx.fillStyle = "#069";
      ctx.fillText("StudentlyAI🎓", 2, 15);
      ctx.fillStyle = "rgba(102, 204, 0, 0.7)";
      ctx.fillText("StudentlyAI🎓", 4, 17);
      signals.push(`canvas:${canvas.toDataURL()}`);
    }
  } catch {
    signals.push("canvas:unavailable");
  }

  // WebGL renderer
  try {
    const glCanvas = document.createElement("canvas");
    const gl = glCanvas.getContext("webgl") as WebGLRenderingContext | null;
    if (gl) {
      const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
      if (debugInfo) {
        const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
        signals.push(`webgl:${renderer}`);
      }
    }
  } catch {
    signals.push("webgl:unavailable");
  }

  const combined = signals.join("|");

  // SHA-256 hash via Web Crypto API
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(combined);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    // Fallback: simple hash if crypto.subtle is unavailable
    let hash = 0;
    for (let i = 0; i < combined.length; i++) {
      const char = combined.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16).padStart(8, "0");
  }
}
