import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

export default defineSchema({
  ...authTables,
  users: defineTable({
    email: v.string(),
    role: v.union(v.literal("USER"), v.literal("ADMIN"), v.literal("SUPERADMIN")),
  }).index("by_email", ["email"]),
});
