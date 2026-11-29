// Bring in Vitest test helpers so we can group and check each backend feature.
import { beforeEach, describe, expect, it } from "vitest";
// Bring in our JWT creation and verification helpers.
import { issueJwtToken, verifyJwtToken } from "../auth";
// Bring in our LRU cache clear and stats helpers.
import { clearGatewayCache, getCacheStats } from "../cache";
// Bring in our GraphQL gateway execution engine.
import { executeGatewayGraphQL } from "../graphqlSchema";
// Bring in our sliding-window rate limiter helpers.
import { checkRateLimit, resetRateLimits } from "../rateLimiter";

// Group all backend gateway tests together.
describe("NexusGateway Backend Architecture", () => {
  // Reset cache and rate-limit logs before every test so each check starts clean.
  beforeEach(() => {
    clearGatewayCache();
    resetRateLimits();
  });

  // Verify that issuing a JWT creates a valid token and tampered tokens are rejected.
  it("issues and verifies HS256 JWTs with role-based tiers", () => {
    const devAuth = issueJwtToken("rosheed", "developer");
    expect(devAuth.payload.tier).toBe("pro");

    const verified = verifyJwtToken(devAuth.token);
    expect(verified.valid).toBe(true);
    expect(verified.payload?.sub).toBe("rosheed");
    expect(verified.payload?.role).toBe("developer");

    const guestAuth = issueJwtToken("visitor", "guest");
    expect(guestAuth.payload.tier).toBe("standard");

    const tampered = verifyJwtToken(`${devAuth.token}tampered`);
    expect(tampered.valid).toBe(false);
  });

  // Verify that the sliding-window rate limiter enforces the 20 req/min standard cap.
  it("enforces sliding-window rate limits per tier", () => {
    for (let i = 0; i < 20; i += 1) {
      const attempt = checkRateLimit("client-1", "standard");
      expect(attempt.allowed).toBe(true);
    }
    const blocked = checkRateLimit("client-1", "standard");
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);

    const proClient = checkRateLimit("client-pro", "pro");
    expect(proClient.allowed).toBe(true);
    expect(proClient.limit).toBe(60);
  });

  // Verify that GraphQL queries aggregate feeds, hit LRU cache on repeat calls, and clear cleanly.
  it("executes GraphQL queries and caches repeat responses in LRU memory", async () => {
    const query = `{ weather(city: "Lagos") { city tempC } finance(symbol: "BTC") { symbol priceUsd } }`;

    const firstRun = await executeGatewayGraphQL(query);
    expect(firstRun.errors).toBeUndefined();
    expect(firstRun.cacheHit).toBe(false);
    expect((firstRun.data?.weather as { city: string }[])[0].city).toBe("Lagos");

    const secondRun = await executeGatewayGraphQL(query);
    expect(secondRun.cacheHit).toBe(true);

    const stats = getCacheStats();
    expect(stats.hits).toBeGreaterThanOrEqual(2);
    expect(stats.size).toBe(2);

    const cleared = await executeGatewayGraphQL(`mutation { clearCache { clearedKeys } }`);
    expect((cleared.data?.clearCache as { clearedKeys: number }).clearedKeys).toBe(2);
  });
});
