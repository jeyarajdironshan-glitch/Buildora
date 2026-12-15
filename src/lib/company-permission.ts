export type OwnCompanyPermissionResult =
  | { verified: true }
  | { verified: false; blockedReason: "rejected" | "rls_or_admin_required"; message?: string };

export type ServerApproveOwnFn = () => Promise<{
  ok: boolean;
  verified: boolean;
  reason?: string;
}>;

export async function requestOwnCompanyPermission(
  _userId: string,
  serverApprove?: ServerApproveOwnFn,
  saveVerificationDoc?: (path: string) => Promise<void>,
  verificationDocPath?: string,
): Promise<OwnCompanyPermissionResult> {
  if (verificationDocPath && saveVerificationDoc) {
    await saveVerificationDoc(verificationDocPath);
  }

  if (serverApprove) {
    try {
      const serverRes = await serverApprove();
      if (serverRes.verified) {
        return { verified: true };
      }
      if (serverRes.reason === "rejected") {
        return { verified: false, blockedReason: "rejected" };
      }
    } catch (err) {
      return {
        verified: false,
        blockedReason: "rls_or_admin_required",
        message: err instanceof Error ? err.message : undefined,
      };
    }
  }

  return {
    verified: false,
    blockedReason: "rls_or_admin_required",
  };
}
