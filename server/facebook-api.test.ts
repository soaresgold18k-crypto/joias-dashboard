import { describe, expect, it } from "vitest";
import { ENV } from "./_core/env";

describe("Facebook Ads API Token Validation", () => {
  it("should have FACEBOOK_CLIENT_TOKEN configured", () => {
    expect(ENV.facebookClientToken).toBeDefined();
    expect(ENV.facebookClientToken).toBeTruthy();
    expect(ENV.facebookClientToken.length).toBeGreaterThan(100);
  });

  it("should have a valid token format (starts with EAA)", () => {
    const token = ENV.facebookClientToken;
    expect(token.startsWith("EAA")).toBe(true);
  });

  it("should be able to validate token with Facebook API", async () => {
    const token = ENV.facebookClientToken;
    
    try {
      const response = await fetch(
        `https://graph.facebook.com/me?access_token=${token}`
      );
      
      expect(response.status).toBe(200);
      
      const data = await response.json();
      expect(data).toHaveProperty("id");
      expect(data.id).toBeTruthy();
      
      console.log("✓ Facebook token validation successful");
      console.log(`✓ User ID: ${data.id}`);
    } catch (error) {
      throw new Error(
        `Failed to validate Facebook token: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  });
});
