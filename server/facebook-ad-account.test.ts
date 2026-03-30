import { describe, expect, it } from "vitest";
import { ENV } from "./_core/env";

describe("Facebook Ad Account ID Validation", () => {
  it("should have FACEBOOK_AD_ACCOUNT_ID configured", () => {
    expect(ENV.facebookAdAccountId).toBeDefined();
    expect(ENV.facebookAdAccountId).toBeTruthy();
  });

  it("should have a valid Ad Account ID format (numeric string)", () => {
    const adAccountId = ENV.facebookAdAccountId;
    const numericRegex = /^\d+$/;
    expect(numericRegex.test(adAccountId)).toBe(true);
  });

  it("should have correct Ad Account ID length (at least 10 digits)", () => {
    const adAccountId = ENV.facebookAdAccountId;
    expect(adAccountId.length).toBeGreaterThanOrEqual(10);
  });

  it("should match the expected Ad Account ID", () => {
    const adAccountId = ENV.facebookAdAccountId;
    expect(adAccountId).toBe("365095627366047");
  });

  it("should have FACEBOOK_CLIENT_TOKEN configured", () => {
    expect(ENV.facebookClientToken).toBeDefined();
    expect(ENV.facebookClientToken).toBeTruthy();
  });
});
