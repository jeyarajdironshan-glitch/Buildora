import { createServerFn } from "@tanstack/react-start";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/index.ts";
import {
  contactMessages,
  documents,
  profiles,
  projects,
  quotations,
  userRoles,
  type Json,
  type JsonObject,
} from "../db/schema.ts";
import { signInKindError } from "@/lib/account";
import { ensureProfileAppId, generateUniqueAppId } from "@/lib/app-id.server";
import { requireFirebaseAuth } from "@/lib/auth-middleware";

async function getCallerRoles(userId: string) {
  const rows = await db
    .select({ role: userRoles.role })
    .from(userRoles)
    .where(eq(userRoles.user_id, userId));
  return rows.map((r) => r.role);
}

function serializeProject(row: typeof projects.$inferSelect) {
  return {
    ...row,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

function serializeProfile(row: typeof profiles.$inferSelect) {
  const { password_hash: _omitPasswordHash, ...safe } = row;
  void _omitPasswordHash;
  return {
    ...safe,
    created_at: row.created_at.toISOString(),
  };
}

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    try {
      let [roles, [profile]] = await Promise.all([
        getCallerRoles(context.userId),
        db.select().from(profiles).where(eq(profiles.id, context.userId)).limit(1),
      ]);

      if (!profile) {
        const appId = await generateUniqueAppId();
        await db
          .insert(profiles)
          .values({
            id: context.userId,
            app_id: appId,
            email: context.email || null,
            full_name: context.name || null,
            language: "English",
            verified: false,
            verification_status: "none",
          })
          .onConflictDoNothing({ target: profiles.id });

        [profile] = await db.select().from(profiles).where(eq(profiles.id, context.userId)).limit(1);
      } else if (!profile.app_id) {
        const assigned = await ensureProfileAppId(profile.id, profile.app_id);
        profile = { ...profile, app_id: assigned };
      }

      if (roles.length === 0 && profile) {
        await db
          .insert(userRoles)
          .values({ user_id: context.userId, role: "customer" })
          .onConflictDoNothing();
        roles = await getCallerRoles(context.userId);
      }

      const role = roles.includes("admin")
        ? ("admin" as const)
        : roles.includes("company")
          ? ("company" as const)
          : ("customer" as const);

      return {
        roles,
        profile: profile ? serializeProfile(profile) : null,
        role,
      };
    } catch (error) {
      console.error("getMyAccount failed:", error);
      throw new Error("Failed to load account.", { cause: error });
    }
  });

const SyncAccountSchema = z.object({
  kind: z.enum(["customer", "company"]),
  mode: z.enum(["signin", "signup"]).optional(),
  language: z.string().max(40).optional(),
  district: z.string().max(300).optional(),
  full_name: z.string().max(150).optional(),
  phone: z.string().max(40).optional(),
  company_name: z.string().max(200).optional(),
  registration_number: z.string().max(80).optional(),
  service_districts: z.array(z.string().max(60)).optional(),
});

export const syncAccountProfile = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: z.infer<typeof SyncAccountSchema>) => SyncAccountSchema.parse(d))
  .handler(async ({ context, data }) => {
    try {
      if (data.kind === "company") {
        return { ok: false as const, errorKey: "err_company_must_register_details" as const };
      }
      const existingRoles = await getCallerRoles(context.userId);
      if (existingRoles.length > 0) {
        const wrong = signInKindError(data.kind, existingRoles);
        if (wrong) {
          return { ok: false as const, errorKey: wrong };
        }

        const [existingProfile] = await db
          .select()
          .from(profiles)
          .where(eq(profiles.id, context.userId))
          .limit(1);

        const patch: Partial<typeof profiles.$inferInsert> = {};
        if (existingProfile && !existingProfile.app_id) {
          patch.app_id = await generateUniqueAppId();
        }
        if (data.language && !existingProfile?.language) patch.language = data.language;
        if (data.district && !existingProfile?.district) patch.district = data.district;
        if (data.full_name && !existingProfile?.full_name) patch.full_name = data.full_name;
        if (data.phone && !existingProfile?.phone) patch.phone = data.phone;
        const finalAppId = patch.app_id ?? existingProfile?.app_id ?? null;
        if (Object.keys(patch).length > 0) {
          await db.update(profiles).set(patch).where(eq(profiles.id, context.userId));
        }
        return { ok: true as const, isNew: false, appId: finalAppId };
      }

      const displayName = data.full_name || context.name || context.email.split("@")[0] || "Buildora User";
      const appId = await generateUniqueAppId();

      await db
        .insert(profiles)
        .values({
          id: context.userId,
          app_id: appId,
          email: context.email || null,
          full_name: displayName,
          phone: data.phone || null,
          company_name: null,
          registration_number: null,
          district: data.district || null,
          service_districts: null,
          language: data.language || "English",
          verified: false,
          verification_status: "none",
        })
        .onConflictDoNothing({ target: profiles.id });

      await db
        .insert(userRoles)
        .values({
          user_id: context.userId,
          role: "customer",
        })
        .onConflictDoNothing();

      return { ok: true as const, isNew: true, appId };
    } catch (error) {
      console.error("syncAccountProfile failed:", error);
      throw new Error("Failed to save account profile.", { cause: error });
    }
  });

export const updateMyProfileLanguageDistrict = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { language?: string; district?: string }) =>
    z
      .object({
        language: z.string().max(40).optional(),
        district: z.string().max(300).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    try {
      const patch: Partial<typeof profiles.$inferInsert> = {};
      if (data.language) patch.language = data.language;
      if (data.district) patch.district = data.district;
      if (Object.keys(patch).length > 0) {
        await db.update(profiles).set(patch).where(eq(profiles.id, context.userId));
      }
      return { ok: true as const };
    } catch (error) {
      console.error("updateMyProfileLanguageDistrict failed:", error);
      throw new Error("Failed to update profile preferences.", { cause: error });
    }
  });

export const updateCompanyProfileDetails = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: {
    company_name: string;
    registration_number?: string;
    phone?: string;
    district?: string;
    service_districts?: string[];
  }) =>
    z
      .object({
        company_name: z.string().trim().min(2).max(150),
        registration_number: z.string().trim().max(50).optional(),
        phone: z.string().trim().max(40).optional(),
        district: z.string().trim().max(300).optional(),
        service_districts: z.array(z.string().max(60)).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    try {
      await db
        .update(profiles)
        .set({
          company_name: data.company_name,
          registration_number: data.registration_number ?? null,
          phone: data.phone ?? null,
          district: data.district ?? null,
          service_districts: data.service_districts ?? null,
        })
        .where(eq(profiles.id, context.userId));
      return { ok: true as const };
    } catch (error) {
      console.error("updateCompanyProfileDetails failed:", error);
      throw new Error("Failed to update company details.", { cause: error });
    }
  });

export const saveMyVerificationDoc = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { path: string }) => z.object({ path: z.string().min(1).max(500) }).parse(d))
  .handler(async ({ context, data }) => {
    try {
      await db
        .update(profiles)
        .set({ verification_doc: data.path })
        .where(eq(profiles.id, context.userId));
      return { ok: true as const };
    } catch (error) {
      console.error("saveMyVerificationDoc failed:", error);
      throw new Error("Failed to link verification document.", { cause: error });
    }
  });

export const listMyProjects = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    try {
      const rows = await db
        .select({
          id: projects.id,
          name: projects.name,
          status: projects.status,
          estimate: projects.estimate,
          updated_at: projects.updated_at,
          land: projects.land,
        })
        .from(projects)
        .where(eq(projects.owner_id, context.userId))
        .orderBy(desc(projects.updated_at));

      return rows.map((r) => ({
        ...r,
        updated_at: r.updated_at.toISOString(),
      }));
    } catch (error) {
      console.error("listMyProjects failed:", error);
      throw new Error("Failed to load projects.", { cause: error });
    }
  });

export const createProject = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: {
    name: string;
    land: JsonObject;
    requirements: JsonObject;
    finishes: JsonObject;
  }) =>
    z
      .object({
        name: z.string().trim().min(1).max(200),
        land: z.record(z.string(), z.unknown()),
        requirements: z.record(z.string(), z.unknown()),
        finishes: z.record(z.string(), z.unknown()),
      })
      .parse(d) as {
      name: string;
      land: JsonObject;
      requirements: JsonObject;
      finishes: JsonObject;
    },
  )
  .handler(async ({ context, data }) => {
    try {
      const [created] = await db
        .insert(projects)
        .values({
          owner_id: context.userId,
          name: data.name,
          land: data.land,
          requirements: data.requirements,
          finishes: data.finishes,
        })
        .returning({ id: projects.id });

      return created;
    } catch (error) {
      console.error("createProject failed:", error);
      throw new Error("Failed to create project.", { cause: error });
    }
  });

export const getProjectById = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    try {
      const [project] = await db.select().from(projects).where(eq(projects.id, data.id)).limit(1);
      if (!project) {
        throw new Error("Project not found");
      }

      if (project.owner_id !== context.userId) {
        const roles = await getCallerRoles(context.userId);
        const canView =
          roles.includes("admin") || (project.status === "published" && roles.includes("company"));
        if (!canView) {
          throw new Error("Forbidden");
        }
      }

      return serializeProject(project);
    } catch (error) {
      console.error("getProjectById failed:", error);
      throw new Error(error instanceof Error ? error.message : "Failed to load project.", { cause: error });
    }
  });

export const updateProject = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: {
    id: string;
    name?: string;
    status?: "draft" | "published";
    land?: JsonObject;
    requirements?: JsonObject;
    finishes?: JsonObject;
    plans?: Json[];
    selected_plan?: number | null;
    estimate?: JsonObject | null;
    files?: string[];
  }) =>
    z
      .object({
        id: z.string().uuid(),
        name: z.string().trim().min(1).max(200).optional(),
        status: z.enum(["draft", "published"]).optional(),
        land: z.record(z.string(), z.unknown()).optional(),
        requirements: z.record(z.string(), z.unknown()).optional(),
        finishes: z.record(z.string(), z.unknown()).optional(),
        plans: z.array(z.unknown()).optional(),
        selected_plan: z.number().int().nullable().optional(),
        estimate: z.record(z.string(), z.unknown()).nullable().optional(),
        files: z.array(z.string()).optional(),
      })
      .parse(d) as {
      id: string;
      name?: string;
      status?: "draft" | "published";
      land?: JsonObject;
      requirements?: JsonObject;
      finishes?: JsonObject;
      plans?: Json[];
      selected_plan?: number | null;
      estimate?: JsonObject | null;
      files?: string[];
    },
  )
  .handler(async ({ context, data }) => {
    try {
      const [existing] = await db
        .select({ owner_id: projects.owner_id })
        .from(projects)
        .where(eq(projects.id, data.id))
        .limit(1);

      if (!existing) throw new Error("Project not found");
      if (existing.owner_id !== context.userId) {
        const roles = await getCallerRoles(context.userId);
        if (!roles.includes("admin")) throw new Error("Forbidden");
      }

      const patch: Partial<typeof projects.$inferInsert> = {
        updated_at: new Date(),
      };
      if (data.name !== undefined) patch.name = data.name;
      if (data.status !== undefined) patch.status = data.status;
      if (data.land !== undefined) patch.land = data.land;
      if (data.requirements !== undefined) patch.requirements = data.requirements;
      if (data.finishes !== undefined) patch.finishes = data.finishes;
      if (data.plans !== undefined) patch.plans = data.plans;
      if (data.selected_plan !== undefined) patch.selected_plan = data.selected_plan;
      if (data.estimate !== undefined) patch.estimate = data.estimate;
      if (data.files !== undefined) patch.files = data.files;

      await db.update(projects).set(patch).where(eq(projects.id, data.id));
      return { ok: true as const };
    } catch (error) {
      console.error("updateProject failed:", error);
      throw new Error("Failed to save project.", { cause: error });
    }
  });

export const deleteProject = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    try {
      const [existing] = await db
        .select({ owner_id: projects.owner_id })
        .from(projects)
        .where(eq(projects.id, data.id))
        .limit(1);

      if (!existing) throw new Error("Project not found");
      if (existing.owner_id !== context.userId) {
        const roles = await getCallerRoles(context.userId);
        if (!roles.includes("admin")) throw new Error("Forbidden");
      }

      await db.delete(projects).where(eq(projects.id, data.id));
      return { ok: true as const };
    } catch (error) {
      console.error("deleteProject failed:", error);
      throw new Error("Failed to delete project.", { cause: error });
    }
  });

export const listProjectQuotations = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { projectId: string }) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    try {
      const [project] = await db
        .select({ owner_id: projects.owner_id })
        .from(projects)
        .where(eq(projects.id, data.projectId))
        .limit(1);

      if (!project) throw new Error("Project not found");
      if (project.owner_id !== context.userId) {
        const roles = await getCallerRoles(context.userId);
        if (!roles.includes("admin")) throw new Error("Forbidden");
      }

      const quoteRows = await db
        .select()
        .from(quotations)
        .where(eq(quotations.project_id, data.projectId))
        .orderBy(asc(quotations.amount));

      const companyIds = [...new Set(quoteRows.map((q) => q.company_id))];
      const companyProfiles = companyIds.length
        ? await db
            .select({
              id: profiles.id,
              company_name: profiles.company_name,
              phone: profiles.phone,
              verified: profiles.verified,
            })
            .from(profiles)
            .where(inArray(profiles.id, companyIds))
        : [];

      return quoteRows.map((q) => ({
        ...q,
        created_at: q.created_at.toISOString(),
        company: companyProfiles.find((c) => c.id === q.company_id),
      }));
    } catch (error) {
      console.error("listProjectQuotations failed:", error);
      throw new Error("Failed to load quotations.", { cause: error });
    }
  });

export const acceptProjectQuotation = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { quotationId: string }) => z.object({ quotationId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    try {
      const [quote] = await db
        .select({ id: quotations.id, project_id: quotations.project_id })
        .from(quotations)
        .where(eq(quotations.id, data.quotationId))
        .limit(1);

      if (!quote) throw new Error("Quotation not found");

      const [project] = await db
        .select({ owner_id: projects.owner_id })
        .from(projects)
        .where(eq(projects.id, quote.project_id))
        .limit(1);

      if (!project || project.owner_id !== context.userId) {
        throw new Error("Forbidden");
      }

      await db.update(quotations).set({ status: "accepted" }).where(eq(quotations.id, data.quotationId));
      return { ok: true as const };
    } catch (error) {
      console.error("acceptProjectQuotation failed:", error);
      throw new Error("Failed to accept quotation.", { cause: error });
    }
  });

export const listMarketProjects = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    try {
      const roles = await getCallerRoles(context.userId);
      if (!roles.includes("company") && !roles.includes("admin")) {
        throw new Error("Forbidden");
      }

      const rows = await db
        .select({
          id: projects.id,
          name: projects.name,
          land: projects.land,
          requirements: projects.requirements,
          plans: projects.plans,
          selected_plan: projects.selected_plan,
          estimate: projects.estimate,
          updated_at: projects.updated_at,
        })
        .from(projects)
        .where(eq(projects.status, "published"))
        .orderBy(desc(projects.updated_at));

      return rows.map((r) => ({
        ...r,
        updated_at: r.updated_at.toISOString(),
      }));
    } catch (error) {
      console.error("listMarketProjects failed:", error);
      throw new Error("Failed to load published projects.", { cause: error });
    }
  });

export const listMyCompanyQuotations = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    try {
      const rows = await db
        .select()
        .from(quotations)
        .where(eq(quotations.company_id, context.userId));

      return rows.map((r) => ({
        ...r,
        created_at: r.created_at.toISOString(),
      }));
    } catch (error) {
      console.error("listMyCompanyQuotations failed:", error);
      throw new Error("Failed to load company quotations.", { cause: error });
    }
  });

export const upsertCompanyQuotation = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: {
    projectId: string;
    amount: number;
    durationMonths: number | null;
    notes: string;
  }) =>
    z
      .object({
        projectId: z.string().uuid(),
        amount: z.number().positive(),
        durationMonths: z.number().int().positive().nullable(),
        notes: z.string().max(20000),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    try {
      const [roles, [profile], [project]] = await Promise.all([
        getCallerRoles(context.userId),
        db
          .select({ verified: profiles.verified, verification_status: profiles.verification_status })
          .from(profiles)
          .where(eq(profiles.id, context.userId))
          .limit(1),
        db
          .select({ id: projects.id, status: projects.status })
          .from(projects)
          .where(eq(projects.id, data.projectId))
          .limit(1),
      ]);

      if (!roles.includes("company")) {
        return { ok: false as const, errorKey: "err_not_company" as const };
      }
      if (!profile || !profile.verified || profile.verification_status === "rejected") {
        return { ok: false as const, errorKey: "quote_only_verified" as const };
      }
      if (!project || project.status !== "published") {
        return { ok: false as const, errorKey: "project_not_found" as const };
      }

      const [existing] = await db
        .select({ id: quotations.id })
        .from(quotations)
        .where(and(eq(quotations.project_id, data.projectId), eq(quotations.company_id, context.userId)))
        .limit(1);

      if (existing) {
        await db
          .update(quotations)
          .set({
            amount: data.amount,
            duration_months: data.durationMonths,
            notes: data.notes,
          })
          .where(eq(quotations.id, existing.id));
        return { ok: true as const, updated: true };
      }

      await db.insert(quotations).values({
        project_id: data.projectId,
        company_id: context.userId,
        amount: data.amount,
        duration_months: data.durationMonths,
        notes: data.notes,
      });

      return { ok: true as const, updated: false };
    } catch (error) {
      console.error("upsertCompanyQuotation failed:", error);
      throw new Error("Failed to submit quotation.", { cause: error });
    }
  });

const UploadDocSchema = z.object({
  path: z.string().min(3).max(500),
  fileName: z.string().min(1).max(255),
  contentType: z.string().min(1).max(120),
  sizeBytes: z.number().int().positive().max(20 * 1024 * 1024),
  dataBase64: z.string().min(1).max(28 * 1024 * 1024),
});

export const uploadDocument = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: z.infer<typeof UploadDocSchema>) => UploadDocSchema.parse(d))
  .handler(async ({ context, data }) => {
    if (!data.path.startsWith(`${context.userId}/`)) {
      throw new Error("Invalid document path");
    }
    try {
      await db
        .insert(documents)
        .values({
          path: data.path,
          owner_id: context.userId,
          file_name: data.fileName,
          content_type: data.contentType,
          size_bytes: data.sizeBytes,
          data_base64: data.dataBase64,
        })
        .onConflictDoUpdate({
          target: documents.path,
          set: {
            file_name: data.fileName,
            content_type: data.contentType,
            size_bytes: data.sizeBytes,
            data_base64: data.dataBase64,
          },
        });
      return { path: data.path };
    } catch (error) {
      console.error("uploadDocument failed:", error);
      throw new Error("Failed to upload document.", { cause: error });
    }
  });

export const getAdminDashboardData = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    try {
      const roles = await getCallerRoles(context.userId);
      if (!roles.includes("admin")) {
        throw new Error("Forbidden");
      }

      const [roleRows, profileRows, projectRows, quoteRows, msgRows] = await Promise.all([
        db.select({ user_id: userRoles.user_id, role: userRoles.role }).from(userRoles),
        db.select().from(profiles),
        db.select({ id: projects.id, name: projects.name, status: projects.status }).from(projects),
        db.select({ id: quotations.id, amount: quotations.amount, status: quotations.status }).from(quotations),
        db.select().from(contactMessages).orderBy(desc(contactMessages.created_at)).limit(20),
      ]);

      return {
        roles: roleRows,
        profiles: profileRows.map(serializeProfile),
        projects: projectRows,
        quotes: quoteRows,
        msgs: msgRows.map((m) => ({ ...m, created_at: m.created_at.toISOString() })),
      };
    } catch (error) {
      console.error("getAdminDashboardData failed:", error);
      throw new Error("Failed to load admin overview.", { cause: error });
    }
  });

export const setCompanyVerification = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { companyId: string; approved: boolean }) =>
    z.object({ companyId: z.string().min(1), approved: z.boolean() }).parse(d),
  )
  .handler(async ({ context, data }) => {
    try {
      const roles = await getCallerRoles(context.userId);
      if (!roles.includes("admin")) {
        throw new Error("Forbidden");
      }

      await db
        .update(profiles)
        .set({
          verified: data.approved,
          verification_status: data.approved ? "approved" : "rejected",
        })
        .where(eq(profiles.id, data.companyId));

      return { ok: true as const };
    } catch (error) {
      console.error("setCompanyVerification failed:", error);
      throw new Error("Failed to update company verification.", { cause: error });
    }
  });

export const submitContactMessage = createServerFn({ method: "POST" })
  .inputValidator((d: { name: string; email: string; message: string }) =>
    z
      .object({
        name: z.string().trim().min(1).max(100),
        email: z.string().trim().email().max(255),
        message: z.string().trim().min(1).max(2000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    try {
      await db.insert(contactMessages).values(data);
      return { ok: true as const };
    } catch (error) {
      console.error("submitContactMessage failed:", error);
      throw new Error("Failed to send message.", { cause: error });
    }
  });

export const listDirectoryCompanies = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const companyRoleRows = await db
      .select({ userId: userRoles.user_id })
      .from(userRoles)
      .where(eq(userRoles.role, "company"));

    const ids = [...new Set(companyRoleRows.map((r) => r.userId))];
    if (ids.length === 0) return [];

    const rows = await db
      .select({
        id: profiles.id,
        company_name: profiles.company_name,
        full_name: profiles.full_name,
        registration_number: profiles.registration_number,
        district: profiles.district,
        service_districts: profiles.service_districts,
        bio: profiles.bio,
        verified: profiles.verified,
        phone: profiles.phone,
      })
      .from(profiles)
      .where(inArray(profiles.id, ids));

    return rows.filter((r) => Boolean(r.company_name?.trim()));
  } catch (error) {
    console.error("listDirectoryCompanies failed:", error);
    return [];
  }
});
