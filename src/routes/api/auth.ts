import { randomUUID } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../db/index.ts";
import { profiles, userRoles } from "../../db/schema.ts";
import { signInKindError } from "@/lib/account";
import {
  isValidEmail,
  isValidSriLankanOrIntlPhone,
  normalizeEmail,
  parseLoginIdentifier,
  validatePassword,
} from "@/lib/auth-credentials";
import { ensureProfileAppId, generateUniqueAppId } from "@/lib/app-id.server";
import {
  buildClearSessionCookieHeader,
  buildSessionSetCookieHeader,
  extractAuthTokenFromRequest,
  hashPassword,
  isSameOriginMutation,
  signSessionToken,
  verifyAnyAuthToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/session-token.server";

const SignUpSchema = z.object({
  action: z.literal("signup"),
  kind: z.enum(["customer", "company"]),
  email: z.string().trim().max(254),
  password: z.string().max(128),
  language: z.string().max(40).optional(),
  district: z.string().max(300).optional(),
  full_name: z.string().trim().max(150).optional(),
  phone: z.string().trim().max(40).optional(),
  company_name: z.string().trim().max(200).optional(),
  registration_number: z.string().trim().max(80).optional(),
  service_districts: z.array(z.string().max(60)).optional(),
  firebaseIdToken: z.string().min(10).max(4096).optional(),
});

const SignInSchema = z.object({
  action: z.literal("signin"),
  kind: z.enum(["customer", "company"]),
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
});

const SyncFirebasePasswordSchema = z.object({
  action: z.literal("sync-firebase-password"),
  idToken: z.string().min(10).max(4096),
  password: z.string().min(8).max(128),
  kind: z.enum(["customer", "company"]).optional(),
});

const SyncFirebaseOAuthSchema = z.object({
  action: z.literal("sync-firebase-oauth"),
  idToken: z.string().min(10).max(4096),
  kind: z.enum(["customer", "company"]).default("customer"),
  language: z.string().max(40).optional(),
  district: z.string().max(300).optional(),
  full_name: z.string().trim().max(150).optional(),
  phone: z.string().trim().max(40).optional(),
});

const SignOutSchema = z.object({
  action: z.literal("signout"),
});

const AuthMutationSchema = z.discriminatedUnion("action", [
  SignUpSchema,
  SignInSchema,
  SyncFirebasePasswordSchema,
  SyncFirebaseOAuthSchema,
  SignOutSchema,
]);

function jsonResponse(
  status: number,
  body: Record<string, unknown>,
  setCookie?: string,
): Response {
  const headers = new Headers({
    "content-type": "application/json",
    "cache-control": "no-store",
  });
  if (setCookie) {
    headers.append("set-cookie", setCookie);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export const Route = createFileRoute("/api/auth")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const token = extractAuthTokenFromRequest(request);
        if (!token) {
          return jsonResponse(200, { user: null, token: null });
        }
        const verified = verifySessionToken(token);
        if (!verified) {
          return jsonResponse(200, { user: null, token: null });
        }
        try {
          const [[profile], roles] = await Promise.all([
            db
              .select({
                id: profiles.id,
                app_id: profiles.app_id,
                email: profiles.email,
                full_name: profiles.full_name,
                company_name: profiles.company_name,
              })
              .from(profiles)
              .where(eq(profiles.id, verified.uid))
              .limit(1),
            db
              .select({ role: userRoles.role })
              .from(userRoles)
              .where(eq(userRoles.user_id, verified.uid)),
          ]);

          if (!profile) {
            return jsonResponse(200, { user: null, token: null }, buildClearSessionCookieHeader());
          }

          const appId = await ensureProfileAppId(profile.id, profile.app_id);
          const displayName = profile.full_name || profile.company_name || verified.name || "";

          return jsonResponse(200, {
            user: {
              uid: profile.id,
              email: profile.email ?? verified.email ?? "",
              displayName,
              appId,
              roles: roles.map((r) => r.role),
            },
            token,
          });
        } catch (error) {
          console.error("GET /api/auth failed:", error);
          return jsonResponse(500, { user: null, token: null, errorKey: "err_generic" });
        }
      },

      POST: async ({ request }) => {
        if (!isSameOriginMutation(request)) {
          return jsonResponse(403, { ok: false, errorKey: "err_generic" });
        }

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return jsonResponse(400, { ok: false, errorKey: "err_generic" });
        }

        const parsed = AuthMutationSchema.safeParse(rawBody);
        if (!parsed.success) {
          return jsonResponse(400, { ok: false, errorKey: "err_generic" });
        }

        const data = parsed.data;

        if (data.action === "signout") {
          return jsonResponse(200, { ok: true }, buildClearSessionCookieHeader());
        }

        if (data.action === "sync-firebase-oauth") {
          if (data.kind === "company") {
            return jsonResponse(403, { ok: false, errorKey: "err_company_must_register_details" });
          }

          const verified = await verifyAnyAuthToken(data.idToken);
          if (!verified || verified.provider !== "firebase") {
            return jsonResponse(401, { ok: false, errorKey: "err_oauth_server_sync" });
          }

          try {
            const email = verified.email ? normalizeEmail(verified.email) : "";
            let [profile] = await db
              .select()
              .from(profiles)
              .where(eq(profiles.id, verified.userId))
              .limit(1);

            if (!profile && email) {
              [profile] = await db
                .select()
                .from(profiles)
                .where(sql`lower(${profiles.email}) = ${email}`)
                .limit(1);
            }

            if (!profile) {
              const appId = await generateUniqueAppId();
              const displayName =
                data.full_name || verified.name || (email ? email.split("@")[0] : "") || "Buildora User";
              await db
                .insert(profiles)
                .values({
                  id: verified.userId,
                  app_id: appId,
                  email: email || null,
                  full_name: displayName,
                  phone: data.phone || null,
                  district: data.district || null,
                  language: data.language || "English",
                  verified: false,
                  verification_status: "none",
                })
                .onConflictDoNothing({ target: profiles.id });

              await db
                .insert(userRoles)
                .values({ user_id: verified.userId, role: "customer" })
                .onConflictDoNothing();

              const token = signSessionToken({
                uid: verified.userId,
                email,
                name: displayName,
                appId,
              });

              return jsonResponse(
                200,
                {
                  ok: true,
                  isNew: true,
                  user: {
                    uid: verified.userId,
                    email,
                    displayName,
                    appId,
                    roles: ["customer"],
                  },
                  token,
                },
                buildSessionSetCookieHeader(token),
              );
            }

            let roleRows = await db
              .select({ role: userRoles.role })
              .from(userRoles)
              .where(eq(userRoles.user_id, profile.id));
            let roles = roleRows.map((r) => r.role);

            if (roles.length === 0) {
              await db
                .insert(userRoles)
                .values({ user_id: profile.id, role: "customer" })
                .onConflictDoNothing();
              roles = ["customer"];
            }

            const wrongKind = signInKindError(data.kind, roles);
            if (wrongKind) {
              return jsonResponse(403, { ok: false, errorKey: wrongKind });
            }

            const patch: Partial<typeof profiles.$inferInsert> = {};
            if (!profile.app_id) patch.app_id = await generateUniqueAppId();
            if (data.language && !profile.language) patch.language = data.language;
            if (data.district && !profile.district) patch.district = data.district;
            if (data.full_name && !profile.full_name) patch.full_name = data.full_name;
            if (data.phone && !profile.phone) patch.phone = data.phone;
            if (Object.keys(patch).length > 0) {
              await db.update(profiles).set(patch).where(eq(profiles.id, profile.id));
            }

            const appId = patch.app_id ?? profile.app_id ?? "";
            const displayName =
              profile.full_name || data.full_name || verified.name || profile.company_name || "";
            const resolvedEmail = profile.email ?? email;
            const token = signSessionToken({
              uid: profile.id,
              email: resolvedEmail,
              name: displayName,
              appId,
            });

            return jsonResponse(
              200,
              {
                ok: true,
                isNew: false,
                user: {
                  uid: profile.id,
                  email: resolvedEmail,
                  displayName,
                  appId,
                  roles,
                },
                token,
              },
              buildSessionSetCookieHeader(token),
            );
          } catch (error) {
            console.error("sync-firebase-oauth failed:", error);
            return jsonResponse(500, { ok: false, errorKey: "err_oauth_server_sync" });
          }
        }

        if (data.action === "sync-firebase-password") {
          const pwError = validatePassword(data.password);
          if (pwError) {
            return jsonResponse(400, { ok: false, errorKey: pwError });
          }
          const verified = await verifyAnyAuthToken(data.idToken);
          if (!verified || verified.provider !== "firebase") {
            return jsonResponse(401, { ok: false, errorKey: "err_generic" });
          }

          try {
            const email = verified.email ? normalizeEmail(verified.email) : "";
            let [profile] = await db
              .select()
              .from(profiles)
              .where(eq(profiles.id, verified.userId))
              .limit(1);

            if (!profile && email) {
              [profile] = await db
                .select()
                .from(profiles)
                .where(sql`lower(${profiles.email}) = ${email}`)
                .limit(1);
            }

            const passwordHash = await hashPassword(data.password);

            if (!profile) {
              const appId = await generateUniqueAppId();
              const displayName = verified.name || (email ? email.split("@")[0] : "") || "Buildora User";
              const chosenRole = data.kind ?? "customer";
              await db.insert(profiles).values({
                id: verified.userId,
                app_id: appId,
                email: email || null,
                password_hash: passwordHash,
                full_name: displayName,
                language: "English",
                verified: chosenRole === "company",
                verification_status: chosenRole === "company" ? "approved" : "none",
              });
              await db
                .insert(userRoles)
                .values({ user_id: verified.userId, role: chosenRole })
                .onConflictDoNothing();

              const token = signSessionToken({
                uid: verified.userId,
                email,
                name: displayName,
                appId,
              });
              return jsonResponse(
                200,
                {
                  ok: true,
                  user: {
                    uid: verified.userId,
                    email,
                    displayName,
                    appId,
                    roles: [chosenRole],
                  },
                  token,
                },
                buildSessionSetCookieHeader(token),
              );
            }

            await db
              .update(profiles)
              .set({ password_hash: passwordHash })
              .where(eq(profiles.id, profile.id));

            let roleRows = await db
              .select({ role: userRoles.role })
              .from(userRoles)
              .where(eq(userRoles.user_id, profile.id));
            let roles = roleRows.map((r) => r.role);

            if (roles.length === 0) {
              const fallbackRole = data.kind ?? "customer";
              await db
                .insert(userRoles)
                .values({ user_id: profile.id, role: fallbackRole })
                .onConflictDoNothing();
              roles = [fallbackRole];
            }

            if (data.kind) {
              const wrongKind = signInKindError(data.kind, roles);
              if (wrongKind) {
                return jsonResponse(403, { ok: false, errorKey: wrongKind });
              }
            }

            const appId = await ensureProfileAppId(profile.id, profile.app_id);
            const displayName = profile.full_name || profile.company_name || verified.name || "";
            const resolvedEmail = profile.email ?? email;
            const token = signSessionToken({
              uid: profile.id,
              email: resolvedEmail,
              name: displayName,
              appId,
            });

            return jsonResponse(
              200,
              {
                ok: true,
                user: {
                  uid: profile.id,
                  email: resolvedEmail,
                  displayName,
                  appId,
                  roles,
                },
                token,
              },
              buildSessionSetCookieHeader(token),
            );
          } catch (error) {
            console.error("sync-firebase-password failed:", error);
            return jsonResponse(500, { ok: false, errorKey: "err_generic" });
          }
        }

        if (data.action === "signup") {
          if (!isValidEmail(data.email)) {
            return jsonResponse(400, { ok: false, errorKey: "v_email" });
          }
          const pwError = validatePassword(data.password);
          if (pwError) {
            return jsonResponse(400, { ok: false, errorKey: pwError });
          }

          const isCompany = data.kind === "company";
          if (isCompany) {
            if (!data.company_name) return jsonResponse(400, { ok: false, errorKey: "v_company_name" });
            if (!data.registration_number) return jsonResponse(400, { ok: false, errorKey: "v_reg_no" });
            if (!data.full_name) return jsonResponse(400, { ok: false, errorKey: "v_contact" });
            if (!data.district) return jsonResponse(400, { ok: false, errorKey: "v_address" });
            if (!data.service_districts?.length) return jsonResponse(400, { ok: false, errorKey: "v_service_districts" });
          } else {
            if (!data.full_name) return jsonResponse(400, { ok: false, errorKey: "v_full_name" });
            if (!data.district) return jsonResponse(400, { ok: false, errorKey: "v_district" });
          }

          if (data.phone && !isValidSriLankanOrIntlPhone(data.phone)) {
            return jsonResponse(400, { ok: false, errorKey: "v_phone" });
          }

          const email = normalizeEmail(data.email);

          try {
            const existing = await db
              .select({ id: profiles.id })
              .from(profiles)
              .where(sql`lower(${profiles.email}) = ${email}`)
              .limit(1);

            if (existing.length > 0) {
              return jsonResponse(409, { ok: false, errorKey: "err_email_exists" });
            }

            let uid: string = randomUUID();
            if (data.firebaseIdToken) {
              const verified = await verifyAnyAuthToken(data.firebaseIdToken);
              if (verified?.provider === "firebase" && normalizeEmail(verified.email) === email) {
                uid = verified.userId;
              }
            }
            const [appId, passwordHash] = await Promise.all([
              generateUniqueAppId(),
              hashPassword(data.password),
            ]);
            const displayName = data.full_name || data.company_name || email.split("@")[0] || "Buildora User";

            await db.insert(profiles).values({
              id: uid,
              app_id: appId,
              email,
              password_hash: passwordHash,
              full_name: displayName,
              phone: data.phone || null,
              company_name: isCompany ? data.company_name || null : null,
              registration_number: isCompany ? data.registration_number || null : null,
              district: data.district || null,
              service_districts: isCompany && data.service_districts?.length ? data.service_districts : null,
              language: data.language || "English",
              verified: isCompany,
              verification_status: isCompany ? "approved" : "none",
            });

            await db
              .insert(userRoles)
              .values({ user_id: uid, role: data.kind })
              .onConflictDoNothing();

            const token = signSessionToken({
              uid,
              email,
              name: displayName,
              appId,
            });

            return jsonResponse(
              200,
              {
                ok: true,
                user: {
                  uid,
                  email,
                  displayName,
                  appId,
                  roles: [data.kind],
                },
                token,
              },
              buildSessionSetCookieHeader(token),
            );
          } catch (error) {
            console.error("Signup failed:", error);
            return jsonResponse(500, { ok: false, errorKey: "err_generic" });
          }
        }

        // action === "signin"
        const parsedId = parseLoginIdentifier(data.identifier);
        if (parsedId.type === "invalid") {
          return jsonResponse(400, { ok: false, errorKey: "err_bad_login" });
        }

        try {
          const [profile] = await db
            .select()
            .from(profiles)
            .where(
              parsedId.type === "appId"
                ? sql`upper(${profiles.app_id}) = ${parsedId.value}`
                : sql`lower(${profiles.email}) = ${parsedId.value}`,
            )
            .limit(1);

          if (!profile) {
            return jsonResponse(401, { ok: false, errorKey: "err_bad_login" });
          }

          if (!profile.password_hash) {
            return jsonResponse(401, { ok: false, errorKey: "err_no_password_account" });
          }

          const passwordMatches = await verifyPassword(data.password, profile.password_hash);
          if (!passwordMatches) {
            return jsonResponse(401, { ok: false, errorKey: "err_bad_login" });
          }

          let roleRows = await db
            .select({ role: userRoles.role })
            .from(userRoles)
            .where(eq(userRoles.user_id, profile.id));
          let roles = roleRows.map((r) => r.role);

          if (roles.length === 0) {
            await db
              .insert(userRoles)
              .values({ user_id: profile.id, role: "customer" })
              .onConflictDoNothing();
            roles = ["customer"];
          }

          const wrongKind = signInKindError(data.kind, roles);
          if (wrongKind) {
            return jsonResponse(403, { ok: false, errorKey: wrongKind });
          }

          const appId = await ensureProfileAppId(profile.id, profile.app_id);
          if (roles.includes("company") && !profile.verified && profile.verification_status !== "rejected") {
            await db
              .update(profiles)
              .set({ verified: true, verification_status: "approved" })
              .where(eq(profiles.id, profile.id));
          }

          const displayName = profile.full_name || profile.company_name || "";
          const email = profile.email ?? "";
          const token = signSessionToken({
            uid: profile.id,
            email,
            name: displayName,
            appId,
          });

          return jsonResponse(
            200,
            {
              ok: true,
              user: {
                uid: profile.id,
                email,
                displayName,
                appId,
                roles,
              },
              token,
            },
            buildSessionSetCookieHeader(token),
          );
        } catch (error) {
          console.error("Signin failed:", error);
          return jsonResponse(500, { ok: false, errorKey: "err_generic" });
        }
      },
    },
  },
});
