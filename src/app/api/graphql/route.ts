// Bring in Next.js request and response types for building an API route.
import { NextRequest, NextResponse } from "next/server";
// Bring in our JWT verifier to check who is calling the gateway.
import { verifyJwtToken } from "@/lib/auth";
// Bring in our cache stats helper so every response includes live cache metrics.
import { getCacheStats } from "@/lib/cache";
// Bring in our GraphQL execution function.
import { executeGatewayGraphQL } from "@/lib/graphqlSchema";
// Bring in our sliding-window rate limiter to protect against traffic spikes.
import { checkRateLimit } from "@/lib/rateLimiter";

// Handle POST requests to /api/graphql as our unified API gateway endpoint.
export async function POST(request: NextRequest) {
  // Start a high-precision timer to measure total gateway response time.
  const startTime = performance.now();

  // Check if the caller included a JWT in the Authorization header.
  const authHeader = request.headers.get("authorization") ?? "";
  // Extract the raw token after "Bearer ".
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  // Default to an unauthenticated guest client on the standard rate-limit tier.
  let clientId = request.headers.get("x-client-id") || "anonymous-client";
  // Default rate-limit tier is "standard" (20 req/min).
  let tier: "standard" | "pro" = "standard";
  // Track the caller's role for visibility in response metadata.
  let role = "anonymous";

  // If a token was sent, verify it before running the query.
  if (token) {
    const verified = verifyJwtToken(token);
    // Reject tampered or expired tokens with a 401 Unauthorized error.
    if (!verified.valid || !verified.payload) {
      return NextResponse.json(
        { error: verified.error ?? "Unauthorized: invalid or expired JWT" },
        { status: 401 }
      );
    }
    // Use the verified user's name and speed tier from the token.
    clientId = `${verified.payload.sub}:${verified.payload.role}`;
    tier = verified.payload.tier;
    role = verified.payload.role;
  }

  // Run the sliding-window rate limiter for this client and tier.
  const rateLimit = checkRateLimit(clientId, tier);
  // If they exceeded their per-minute limit, return HTTP 429 Too Many Requests.
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit exceeded for ${tier} tier (${rateLimit.limit} req/min). Please wait before retrying.`,
        meta: { rateLimit },
      },
      {
        status: 429,
        headers: {
          "X-RateLimit-Limit": String(rateLimit.limit),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(rateLimit.resetAt),
        },
      }
    );
  }

  try {
    // Parse the GraphQL query and optional variables from the request body.
    const body = (await request.json()) as {
      query?: string;
      variables?: Record<string, unknown>;
    };

    // Make sure a non-empty GraphQL query string was actually provided.
    if (!body.query || typeof body.query !== "string") {
      return NextResponse.json({ error: "Missing GraphQL query string" }, { status: 400 });
    }

    // Execute the GraphQL query against our cached upstream resolvers.
    const result = await executeGatewayGraphQL(body.query, body.variables);
    // Measure how many milliseconds the whole operation took.
    const latencyMs = Math.max(1, Math.round(performance.now() - startTime));
    // Read the latest cache hit/miss stats to send back to the dashboard.
    const cacheStats = getCacheStats();

    // Send back the GraphQL data together with gateway telemetry metadata.
    return NextResponse.json(
      {
        data: result.data,
        errors: result.errors,
        meta: {
          cacheHit: result.cacheHit,
          latencyMs,
          role,
          rateLimit,
          cacheStats,
        },
      },
      {
        status: 200,
        headers: {
          "X-RateLimit-Limit": String(rateLimit.limit),
          "X-RateLimit-Remaining": String(rateLimit.remaining),
          "X-Cache": result.cacheHit ? "HIT" : "MISS",
        },
      }
    );
  } catch {
    // Handle malformed JSON or unexpected execution errors gracefully.
    return NextResponse.json({ error: "Failed to process GraphQL request" }, { status: 400 });
  }
}
