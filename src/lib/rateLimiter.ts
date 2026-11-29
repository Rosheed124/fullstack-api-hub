// Describe the result returned every time we check if a user is sending too many requests.
export interface RateLimitResult {
  // True if the request is allowed to go through; false if they must slow down.
  allowed: boolean;
  // The maximum number of requests allowed inside the time window.
  limit: number;
  // How many requests the user still has left before being blocked.
  remaining: number;
  // The clock time (in milliseconds) when the oldest request will expire.
  resetAt: number;
  // The plan name used to pick the request limit.
  tier: "standard" | "pro";
}

// Keep a memory map that stores a list of recent request timestamps for each user key.
const requestLog = new Map<string, number[]>();

// Define how long our sliding time window lasts: 60 seconds (60,000 milliseconds).
const WINDOW_MS = 60_000;

// Define how many requests each account level can make in one minute.
const TIER_LIMITS: Record<"standard" | "pro", number> = {
  // Regular users get 20 requests per minute.
  standard: 20,
  // Pro users get 60 requests per minute.
  pro: 60,
};

// Check whether a client is allowed to make another request right now.
export function checkRateLimit(
  clientKey: string,
  tier: "standard" | "pro" = "standard"
): RateLimitResult {
  // Grab the current clock time in milliseconds.
  const now = Date.now();
  // Pick the maximum allowed requests for this user's plan.
  const limit = TIER_LIMITS[tier];
  // Calculate the cutoff time: any request older than 60 seconds ago no longer counts.
  const windowStart = now - WINDOW_MS;

  // Fetch this user's previous request timestamps, or start with an empty list.
  const existing = requestLog.get(clientKey) ?? [];
  // Keep only the timestamps that happened within the last 60 seconds.
  const recent = existing.filter((timestamp) => timestamp > windowStart);

  // If the user already hit or passed their limit, block this new request.
  if (recent.length >= limit) {
    // Save the cleaned-up list back into memory.
    requestLog.set(clientKey, recent);
    // Find when the oldest request will fall out of the 60-second window.
    const oldest = recent[0] ?? now;
    // Return a blocked response with zero remaining requests.
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt: oldest + WINDOW_MS,
      tier,
    };
  }

  // Otherwise, record this new request's timestamp in the list.
  recent.push(now);
  // Save the updated list back into memory.
  requestLog.set(clientKey, recent);

  // Calculate how many requests are still available.
  const remaining = Math.max(0, limit - recent.length);
  // Find when the oldest tracked request will expire.
  const oldest = recent[0] ?? now;

  // Return an allowed response with the updated remaining count.
  return {
    allowed: true,
    limit,
    remaining,
    resetAt: oldest + WINDOW_MS,
    tier,
  };
}

// Clear all saved rate-limit logs (useful for unit tests or resetting demos).
export function resetRateLimits(): void {
  // Empty the entire request log map.
  requestLog.clear();
}
