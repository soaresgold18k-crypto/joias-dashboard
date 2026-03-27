import { describe, expect, it } from "vitest";
import { ENV } from "./_core/env";

describe("Facebook Ads Token Validation", () => {
  it("should have FACEBOOK_CLIENT_TOKEN configured", () => {
    expect(ENV.facebookClientToken).toBeDefined();
    expect(ENV.facebookClientToken).toBeTruthy();
  });

  it("should have a valid token format (64 hex characters)", () => {
    const token = ENV.facebookClientToken;
    const hexRegex = /^[a-f0-9]{64}$/i;
    expect(hexRegex.test(token)).toBe(true);
  });

  it("should have correct token length", () => {
    const token = ENV.facebookClientToken;
    expect(token.length).toBe(64);
  });
});
