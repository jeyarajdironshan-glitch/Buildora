import { createFileRoute } from "@tanstack/react-router";
import { sql } from "drizzle-orm";
import { db } from "../../db/index.ts";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const hasDbEnv = Boolean(
          process.env.SUPABASE_DB_URL?.trim() ||
            process.env.DATABASE_URL?.trim() ||
            process.env.POSTGRES_URL?.trim() ||
            process.env.POSTGRES_PRISMA_URL?.trim() ||
            process.env.POSTGRES_URL_NON_POOLING?.trim() ||
            process.env.POSTGRES_HOST?.trim() ||
            process.env.SQL_HOST?.trim() ||
            Object.entries(process.env).some(
              ([k, v]) =>
                Boolean(v) &&
                (k.endsWith("_DATABASE_URL") || k.endsWith("_POSTGRES_URL")) &&
                /^postgres(ql)?:\/\//i.test(v!.trim()),
            ),
        );

        try {
          await db.execute(sql`SELECT 1`);
          return new Response(JSON.stringify({ ok: true, database: "connected" }), {
            status: 200,
            headers: { "content-type": "application/json", "cache-control": "no-store" },
          });
        } catch (err) {
          const code = typeof err === "object" && err !== null && "code" in err ? String((err as { code: unknown }).code) : undefined;
          console.error("Database health check failed:", err);
          return new Response(
            JSON.stringify({
              ok: false,
              database: hasDbEnv ? "unreachable" : "not_configured",
              ...(code ? { code } : {}),
            }),
            {
              status: 503,
              headers: { "content-type": "application/json", "cache-control": "no-store" },
            },
          );
        }
      },
    },
  },
});
