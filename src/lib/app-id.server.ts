import { eq, sql } from "drizzle-orm";
import { db } from "../db/index.ts";
import { profiles } from "../db/schema.ts";
import { generateCandidateAppId } from "./session-token.server";

export async function generateUniqueAppId(): Promise<string> {
  for (let attempt = 0; attempt < 16; attempt++) {
    const candidate = generateCandidateAppId();
    const existing = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(sql`upper(${profiles.app_id}) = ${candidate}`)
      .limit(1);
    if (existing.length === 0) {
      return candidate;
    }
  }
  throw new Error("Could not allocate a unique App ID.");
}

export async function ensureProfileAppId(userId: string, currentAppId?: string | null): Promise<string> {
  if (currentAppId && currentAppId.trim()) {
    return currentAppId.trim().toUpperCase();
  }
  const newAppId = await generateUniqueAppId();
  await db
    .update(profiles)
    .set({ app_id: newAppId })
    .where(eq(profiles.id, userId));
  return newAppId;
}
