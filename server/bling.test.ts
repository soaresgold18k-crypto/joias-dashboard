import { describe, expect, it } from "vitest";
import { ENV } from "./_core/env";

/**
 * Test to validate Bling API connection and credentials
 */
describe("Bling API Integration", () => {
  it("should have BLING_API_KEY configured", () => {
    expect(ENV.blingApiKey).toBeDefined();
    expect(ENV.blingApiKey.length).toBeGreaterThan(0);
  });

  it("should be able to fetch products from Bling API", async () => {
    if (!ENV.blingApiKey) {
      throw new Error("BLING_API_KEY not configured");
    }

    const apiKey = ENV.blingApiKey;
    const url = `https://bling.com.br/Api/v2/produtos/json/&apikey=${apiKey}&limite=1`;

    try {
      const response = await fetch(url);
      
      const data = await response.json();
      expect(data).toBeDefined();
      expect(data.retorno).toBeDefined();

      console.log("✓ Bling API connection successful");
      console.log(`✓ API Key length: ${apiKey.length}`);
      console.log("✓ Response structure valid");
    } catch (error) {
      throw new Error(`Failed to connect to Bling API: ${error}`);
    }
  });
});
