/**
 * Feature Flag System
 * 
 * DB-backed feature flags for safe deployment and instant feature toggling.
 * Supports global flags, per-plan flags, and per-environment flags.
 */

import { prisma } from "@/lib/prisma";

export type Environment = "development" | "staging" | "production";

/**
 * Check if a global feature flag is enabled
 */
export async function isFeatureEnabled(
  featureSlug: string,
  options?: {
    environment?: Environment;
    userId?: string;
    planId?: string;
  }
): Promise<boolean> {
  const environment = options?.environment || process.env.NODE_ENV || "production";

  // Check global feature flag first
  const globalFlag = await prisma.featureFlag.findFirst({
    where: {
      slug: featureSlug,
      environment,
    },
  });

  // If global flag is disabled, feature is disabled
  if (globalFlag && !globalFlag.enabled) {
    return false;
  }

  // If no plan specified, return global flag status (or true if no flag exists)
  if (!options?.planId) {
    return globalFlag?.enabled ?? true;
  }

  // Check plan-specific feature flag
  const planFeature = await prisma.planFeature.findFirst({
    where: {
      planId: options.planId,
      featureSlug,
    },
  });

  // Plan-specific flag overrides global flag
  if (planFeature) {
    return planFeature.enabled;
  }

  // Default to global flag status (or true if no flags exist)
  return globalFlag?.enabled ?? true;
}

/**
 * Check multiple features at once (batch operation)
 */
export async function areFeaturesEnabled(
  featureSlugs: string[],
  options?: {
    environment?: Environment;
    userId?: string;
    planId?: string;
  }
): Promise<Record<string, boolean>> {
  const results: Record<string, boolean> = {};

  await Promise.all(
    featureSlugs.map(async (slug) => {
      results[slug] = await isFeatureEnabled(slug, options);
    })
  );

  return results;
}

/**
 * Enable a global feature flag
 * ADMIN ONLY - should be called from admin endpoints
 */
export async function enableGlobalFeature(
  featureSlug: string,
  environment: Environment = "production",
  metadata?: Record<string, unknown>
): Promise<void> {
  await prisma.featureFlag.upsert({
    where: { slug: featureSlug },
    update: {
      enabled: true,
      environment,
      metadata: metadata as never,
      updatedAt: new Date(),
    },
    create: {
      slug: featureSlug,
      name: featureSlug.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
      enabled: true,
      environment,
      metadata: metadata as never,
    },
  });
}

/**
 * Disable a global feature flag
 * ADMIN ONLY - should be called from admin endpoints
 */
export async function disableGlobalFeature(
  featureSlug: string
): Promise<void> {
  await prisma.featureFlag.updateMany({
    where: { slug: featureSlug },
    data: {
      enabled: false,
      updatedAt: new Date(),
    },
  });
}

/**
 * Enable a feature for a specific plan
 * ADMIN ONLY
 */
export async function enablePlanFeature(
  planId: string,
  featureSlug: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  await prisma.planFeature.upsert({
    where: {
      planId_featureSlug: {
        planId,
        featureSlug,
      },
    },
    update: {
      enabled: true,
      metadata: metadata as never,
      updatedAt: new Date(),
    },
    create: {
      planId,
      featureSlug,
      enabled: true,
      metadata: metadata as never,
    },
  });
}

/**
 * Disable a feature for a specific plan
 * ADMIN ONLY
 */
export async function disablePlanFeature(
  planId: string,
  featureSlug: string
): Promise<void> {
  await prisma.planFeature.updateMany({
    where: {
      planId,
      featureSlug,
    },
    data: {
      enabled: false,
      updatedAt: new Date(),
    },
  });
}

/**
 * Get all feature flags (for admin dashboard)
 */
export async function getAllFeatureFlags(
  environment?: Environment
): Promise<Array<{
  slug: string;
  name: string;
  enabled: boolean;
  environment: string;
  description?: string | null;
}>> {
  const flags = await prisma.featureFlag.findMany({
    where: environment ? { environment } : undefined,
    orderBy: { slug: "asc" },
  });

  return flags.map((flag) => ({
    slug: flag.slug,
    name: flag.name,
    enabled: flag.enabled,
    environment: flag.environment,
    description: flag.description,
  }));
}

/**
 * Get all plan features for a specific plan (for admin dashboard)
 */
export async function getPlanFeatures(planId: string): Promise<Array<{
  featureSlug: string;
  enabled: boolean;
  metadata?: unknown;
}>> {
  const features = await prisma.planFeature.findMany({
    where: { planId },
    orderBy: { featureSlug: "asc" },
  });

  return features.map((feature) => ({
    featureSlug: feature.featureSlug,
    enabled: feature.enabled,
    metadata: feature.metadata,
  }));
}
