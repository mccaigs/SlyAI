/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as adminAuditLog from "../adminAuditLog.js";
import type * as adminModels from "../adminModels.js";
import type * as adminMutations_modelManagement from "../adminMutations/modelManagement.js";
import type * as adminMutations_planConfiguration from "../adminMutations/planConfiguration.js";
import type * as adminMutations_planLimits from "../adminMutations/planLimits.js";
import type * as adminMutations_planMatrix from "../adminMutations/planMatrix.js";
import type * as adminMutations_seedCreditTopupProducts from "../adminMutations/seedCreditTopupProducts.js";
import type * as adminMutations_seedCuratedModels from "../adminMutations/seedCuratedModels.js";
import type * as adminMutations_seedModelGovernance from "../adminMutations/seedModelGovernance.js";
import type * as adminMutations_seedPlanPrices from "../adminMutations/seedPlanPrices.js";
import type * as adminMutations_userManagement from "../adminMutations/userManagement.js";
import type * as adminMutations_userRoles from "../adminMutations/userRoles.js";
import type * as adminPlans from "../adminPlans.js";
import type * as adminUsers from "../adminUsers.js";
import type * as agents from "../agents.js";
import type * as assignments from "../assignments.js";
import type * as chat from "../chat.js";
import type * as chatAction from "../chatAction.js";
import type * as consent from "../consent.js";
import type * as creditTopups from "../creditTopups.js";
import type * as crons from "../crons.js";
import type * as featureFlags from "../featureFlags.js";
import type * as files from "../files.js";
import type * as http from "../http.js";
import type * as importPrisma from "../importPrisma.js";
import type * as importPrismaHelpers from "../importPrismaHelpers.js";
import type * as interactionMeta from "../interactionMeta.js";
import type * as notes from "../notes.js";
import type * as onboarding from "../onboarding.js";
import type * as presentations from "../presentations.js";
import type * as publicPlans from "../publicPlans.js";
import type * as referral_admin from "../referral/admin.js";
import type * as referral_checks from "../referral/checks.js";
import type * as referral_convexRepository from "../referral/convexRepository.js";
import type * as referral_credits from "../referral/credits.js";
import type * as referral_crons from "../referral/crons.js";
import type * as referral_events from "../referral/events.js";
import type * as referral_flags from "../referral/flags.js";
import type * as referral_schemaTypes from "../referral/schemaTypes.js";
import type * as referral_signals from "../referral/signals.js";
import type * as spreadsheets from "../spreadsheets.js";
import type * as styleProfiles from "../styleProfiles.js";
import type * as subscriptions from "../subscriptions.js";
import type * as usageEnforcement from "../usageEnforcement.js";
import type * as users from "../users.js";
import type * as workspaces from "../workspaces.js";
import type * as writerDocuments from "../writerDocuments.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  adminAuditLog: typeof adminAuditLog;
  adminModels: typeof adminModels;
  "adminMutations/modelManagement": typeof adminMutations_modelManagement;
  "adminMutations/planConfiguration": typeof adminMutations_planConfiguration;
  "adminMutations/planLimits": typeof adminMutations_planLimits;
  "adminMutations/planMatrix": typeof adminMutations_planMatrix;
  "adminMutations/seedCreditTopupProducts": typeof adminMutations_seedCreditTopupProducts;
  "adminMutations/seedCuratedModels": typeof adminMutations_seedCuratedModels;
  "adminMutations/seedModelGovernance": typeof adminMutations_seedModelGovernance;
  "adminMutations/seedPlanPrices": typeof adminMutations_seedPlanPrices;
  "adminMutations/userManagement": typeof adminMutations_userManagement;
  "adminMutations/userRoles": typeof adminMutations_userRoles;
  adminPlans: typeof adminPlans;
  adminUsers: typeof adminUsers;
  agents: typeof agents;
  assignments: typeof assignments;
  chat: typeof chat;
  chatAction: typeof chatAction;
  consent: typeof consent;
  creditTopups: typeof creditTopups;
  crons: typeof crons;
  featureFlags: typeof featureFlags;
  files: typeof files;
  http: typeof http;
  importPrisma: typeof importPrisma;
  importPrismaHelpers: typeof importPrismaHelpers;
  interactionMeta: typeof interactionMeta;
  notes: typeof notes;
  onboarding: typeof onboarding;
  presentations: typeof presentations;
  publicPlans: typeof publicPlans;
  "referral/admin": typeof referral_admin;
  "referral/checks": typeof referral_checks;
  "referral/convexRepository": typeof referral_convexRepository;
  "referral/credits": typeof referral_credits;
  "referral/crons": typeof referral_crons;
  "referral/events": typeof referral_events;
  "referral/flags": typeof referral_flags;
  "referral/schemaTypes": typeof referral_schemaTypes;
  "referral/signals": typeof referral_signals;
  spreadsheets: typeof spreadsheets;
  styleProfiles: typeof styleProfiles;
  subscriptions: typeof subscriptions;
  usageEnforcement: typeof usageEnforcement;
  users: typeof users;
  workspaces: typeof workspaces;
  writerDocuments: typeof writerDocuments;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
