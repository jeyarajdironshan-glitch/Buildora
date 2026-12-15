import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { extractAuthTokenFromRequest, verifyAnyAuthToken } from "@/lib/session-token.server";

export const requireFirebaseAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const request = getRequest();
  const token = request ? extractAuthTokenFromRequest(request) : null;

  if (!token) {
    throw new Error("Unauthorized: Missing authentication token");
  }

  try {
    const identity = await verifyAnyAuthToken(token);
    if (!identity?.userId) {
      throw new Error("Unauthorized: Invalid authentication token");
    }
    return next({
      context: {
        userId: identity.userId,
        email: identity.email,
        name: identity.name,
      },
    });
  } catch (error) {
    console.error("Session token verification failed:", error);
    throw new Error("Unauthorized: Invalid or expired session");
  }
});
