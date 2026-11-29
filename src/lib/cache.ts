// Bring in the LRUCache tool that remembers recent answers and drops the oldest ones when full.
import { LRUCache } from "lru-cache";

// Describe what each saved item in our memory box looks like.
export interface CacheEntry {
  // The actual data we saved from an earlier request.
  value: unknown;
  // The exact time (in milliseconds) when this answer was saved.
  cachedAt: number;
}

// Describe the summary numbers we show on the dashboard about how well the cache is working.
export interface CacheStats {
  // How many times we found the answer already saved (fast!).
  hits: number;
  // How many times we had to fetch a fresh answer (slower).
  misses: number;
  // How many items are currently stored in memory.
  size: number;
  // The maximum number of items the memory box can hold.
  maxSize: number;
  // How long (in seconds) an item stays fresh before expiring.
  ttlSeconds: number;
  // The percentage of requests that were fast cache hits.
  hitRate: number;
  // The list of keys currently stored so users can inspect them.
  keys: string[];
}

// Set the default freshness time to 30 seconds (30,000 milliseconds).
const DEFAULT_TTL_MS = 30_000;
// Set the maximum number of saved answers to 50 items.
const MAX_CACHE_ITEMS = 50;

// Create the shared memory box that keeps up to 50 answers for 30 seconds each.
const gatewayCache = new LRUCache<string, CacheEntry>({
  // Stop growing once we reach 50 saved items.
  max: MAX_CACHE_ITEMS,
  // Automatically throw away an item after 30 seconds.
  ttl: DEFAULT_TTL_MS,
});

// Keep a counter of how many fast cache hits happened since the server started.
let hitCount = 0;
// Keep a counter of how many cache misses happened since the server started.
let missCount = 0;

// Look up an item by its label; returns the saved data or null if it is missing or expired.
export function getCachedValue<T>(key: string): { hit: boolean; data: T | null; cachedAt: number | null } {
  // Check the memory box for this label.
  const entry = gatewayCache.get(key);
  // If we found a fresh entry, count it as a hit and hand it back right away.
  if (entry) {
    // Increase our fast-hit counter by one.
    hitCount += 1;
    // Return the saved data along with when it was stored.
    return { hit: true, data: entry.value as T, cachedAt: entry.cachedAt };
  }
  // If nothing was found, count it as a miss.
  missCount += 1;
  // Tell the caller there was no saved answer.
  return { hit: false, data: null, cachedAt: null };
}

// Save a new answer into the memory box under a specific label.
export function setCachedValue(key: string, value: unknown, ttlMs = DEFAULT_TTL_MS): void {
  // Store the answer together with the current clock time.
  gatewayCache.set(key, { value, cachedAt: Date.now() }, { ttl: ttlMs });
}

// Empty the entire memory box and reset the hit/miss counters when requested.
export function clearGatewayCache(): { clearedKeys: number } {
  // Count how many items were in the box before clearing.
  const clearedKeys = gatewayCache.size;
  // Wipe all saved entries out of memory.
  gatewayCache.clear();
  // Reset both counters back to zero.
  hitCount = 0;
  // Reset the miss counter back to zero.
  missCount = 0;
  // Report how many items were removed.
  return { clearedKeys };
}

// Gather all cache numbers so the dashboard can display live cache performance.
export function getCacheStats(): CacheStats {
  // Add hits and misses together to get the total number of lookups.
  const total = hitCount + missCount;
  // Calculate the hit percentage, or 0 if no requests have happened yet.
  const hitRate = total === 0 ? 0 : Math.round((hitCount / total) * 100);
  // Return a clean summary object for the UI and API responses.
  return {
    hits: hitCount,
    misses: missCount,
    size: gatewayCache.size,
    maxSize: MAX_CACHE_ITEMS,
    ttlSeconds: DEFAULT_TTL_MS / 1000,
    hitRate,
    keys: Array.from(gatewayCache.keys()),
  };
}
