import { describe, expect, it } from "vitest";
import { pendingCompanyIds, shouldAutoGrantCompanyPermission, signInKindError } from "./account";

describe("sign-in tab must match the account type", () => {
  it("blocks a homeowner account signing in as a company", () => {
    expect(signInKindError("company", ["customer"])).toBe("err_not_company");
  });
  it("blocks a company account signing in as a homeowner", () => {
    expect(signInKindError("customer", ["company"])).toBe("err_not_customer");
  });
  it("lets matching accounts and admins through", () => {
    expect(signInKindError("company", ["company"])).toBeNull();
    expect(signInKindError("customer", ["customer"])).toBeNull();
    expect(signInKindError("company", ["admin"])).toBeNull();
  });
});

describe("company auto-permission & bulk approval filters", () => {
  it("grants auto-permission only to unverified, non-rejected companies once", () => {
    expect(shouldAutoGrantCompanyPermission({ verified: false, verification_status: "none" }, false)).toBe(true);
    expect(shouldAutoGrantCompanyPermission({ verified: false, verification_status: "pending" }, false)).toBe(true);
    expect(shouldAutoGrantCompanyPermission({ verified: false, verification_status: "rejected" }, false)).toBe(false);
    expect(shouldAutoGrantCompanyPermission({ verified: true, verification_status: "approved" }, false)).toBe(false);
    expect(shouldAutoGrantCompanyPermission({ verified: false, verification_status: "pending" }, true)).toBe(false);
    expect(shouldAutoGrantCompanyPermission(null, false)).toBe(false);
  });

  it("collects only unverified, non-rejected company IDs for bulk approval", () => {
    const ids = pendingCompanyIds([
      { id: "c1", verified: false, verification_status: "none" },
      { id: "c2", verified: false, verification_status: "pending" },
      { id: "c3", verified: true, verification_status: "approved" },
      { id: "c4", verified: false, verification_status: "rejected" },
    ]);
    expect(ids).toEqual(["c1", "c2"]);
  });
});

