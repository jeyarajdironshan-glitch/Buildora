import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.ts";
import { documents, userRoles } from "../../db/schema.ts";
import { extractAuthTokenFromRequest, verifyAnyAuthToken } from "@/lib/session-token.server";

export const Route = createFileRoute("/api/documents")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const docPath = url.searchParams.get("path") ?? "";
        const token =
          extractAuthTokenFromRequest(request) ??
          (url.searchParams.get("token") ?? "").trim();

        if (!token || !docPath) {
          return new Response("Unauthorized", { status: 401 });
        }

        const identity = await verifyAnyAuthToken(token);
        if (!identity?.userId) {
          return new Response("Unauthorized", { status: 401 });
        }
        const userId = identity.userId;

        try {
          const [doc] = await db
            .select()
            .from(documents)
            .where(eq(documents.path, docPath))
            .limit(1);

          if (!doc) {
            return new Response("Not found", { status: 404 });
          }

          if (doc.owner_id !== userId) {
            const roles = await db
              .select({ role: userRoles.role })
              .from(userRoles)
              .where(eq(userRoles.user_id, userId));
            if (!roles.some((r) => r.role === "admin")) {
              return new Response("Forbidden", { status: 403 });
            }
          }

          const buffer = Buffer.from(doc.data_base64, "base64");
          return new Response(buffer, {
            status: 200,
            headers: {
              "content-type": doc.content_type || "application/octet-stream",
              "content-disposition": `inline; filename="${doc.file_name.replace(/"/g, "")}"`,
              "cache-control": "private, max-age=300",
            },
          });
        } catch (error) {
          console.error("Document download failed:", error);
          return new Response("Failed to load document", { status: 500 });
        }
      },
    },
  },
});
