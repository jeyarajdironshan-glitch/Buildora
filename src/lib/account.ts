// Which sign-in tab an account belongs to. Admins may sign in from either tab.
export type AccountKind = "customer" | "company";

export interface CompanyVerificationSnapshot {
  id: string;
  verified?: boolean | null;
  verification_status?: string | null;
}

export function signInKindError(kind: AccountKind, roles: readonly string[]): "err_not_company" | "err_not_customer" | null {
  if (roles.includes("admin")) return null;
  const isCompany = roles.includes("company");
  if (kind === "company" && !isCompany) return "err_not_company";
  if (kind === "customer" && isCompany) return "err_not_customer";
  return null;
}

export function shouldAutoGrantCompanyPermission(
  profile: Pick<CompanyVerificationSnapshot, "verified" | "verification_status"> | null | undefined,
  alreadyAttempted: boolean,
): boolean {
  if (!profile || alreadyAttempted) return false;
  if (profile.verified) return false;
  if (profile.verification_status === "rejected") return false;
  return true;
}

export function pendingCompanyIds<T extends CompanyVerificationSnapshot>(companies: readonly T[]): string[] {
  return companies
    .filter((c) => !c.verified && c.verification_status !== "rejected")
    .map((c) => c.id);
}

