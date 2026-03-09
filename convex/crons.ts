// convex/crons.ts
// Scheduled jobs for StudentlyAI.

import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "review-pending-referral-credits",
  { hours: 1 },
  internal.referral.credits.reviewPendingCredits,
  {}
);

export default crons;
