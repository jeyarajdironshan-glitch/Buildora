import { createMiddleware } from "@tanstack/react-start";
import { ensureAuthReady, getAuthBearerToken } from "@/lib/client-auth";

export const attachFirebaseAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  if (typeof window === "undefined") {
    return next();
  }
  await ensureAuthReady();
  const token = await getAuthBearerToken();
  return next({
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
});
