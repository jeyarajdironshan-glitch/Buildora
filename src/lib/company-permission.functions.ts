import { createServerFn } from "@tanstack/react-start";
import { eq, inArray } from "drizzle-orm";
import { db } from "../db/index.ts";
import { profiles, userRoles } from "../db/schema.ts";
import { pendingCompanyIds } from "@/lib/account";
import { requireFirebaseAuth } from "@/lib/auth-middleware";

export const approveOwnCompanyPermission = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    try {
      const [roles, [profile]] = await Promise.all([
        db.select({ role: userRoles.role }).from(userRoles).where(eq(userRoles.user_id, context.userId)),
        db
          .select({
            id: profiles.id,
            verified: profiles.verified,
            verification_status: profiles.verification_status,
          })
          .from(profiles)
          .where(eq(profiles.id, context.userId))
          .limit(1),
      ]);

      if (!profile) {
        return { ok: false as const, verified: false, reason: "profile_not_found" as const };
      }

      const roleList = roles.map((r) => r.role);
      if (!roleList.includes("company") && !roleList.includes("admin")) {
        return { ok: false as const, verified: false, reason: "not_company" as const };
      }

      if (profile.verified) {
        return { ok: true as const, verified: true, reason: "already_verified" as const };
      }

      if (profile.verification_status === "rejected") {
        return { ok: false as const, verified: false, reason: "rejected" as const };
      }

      await db
        .update(profiles)
        .set({ verified: true, verification_status: "approved" })
        .where(eq(profiles.id, context.userId));

      return { ok: true as const, verified: true, reason: "approved" as const };
    } catch (error) {
      console.error("Failed to approve own company permission:", error);
      return { ok: false as const, verified: false, reason: "update_failed" as const };
    }
  });

export const approveAllRegisteredCompanies = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    try {
      const callerRoles = await db
        .select({ role: userRoles.role })
        .from(userRoles)
        .where(eq(userRoles.user_id, context.userId));

      if (!callerRoles.some((r) => r.role === "admin")) {
        return { ok: false as const, count: 0, reason: "forbidden" as const };
      }

      const companyRoles = await db
        .select({ user_id: userRoles.user_id })
        .from(userRoles)
        .where(eq(userRoles.role, "company"));

      const companyIds = [...new Set(companyRoles.map((r) => r.user_id))];
      if (!companyIds.length) {
        return { ok: true as const, count: 0 };
      }

      const companyProfiles = await db
        .select({
          id: profiles.id,
          verified: profiles.verified,
          verification_status: profiles.verification_status,
        })
        .from(profiles)
        .where(inArray(profiles.id, companyIds));

      const idsToApprove = pendingCompanyIds(companyProfiles);
      if (!idsToApprove.length) {
        return { ok: true as const, count: 0 };
      }

      await db
        .update(profiles)
        .set({ verified: true, verification_status: "approved" })
        .where(inArray(profiles.id, idsToApprove));

      return { ok: true as const, count: idsToApprove.length };
    } catch (error) {
      console.error("Failed to approve all companies:", error);
      return { ok: false as const, count: 0, reason: "update_failed" as const };
    }
  });
