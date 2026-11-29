// Bring in GraphQL's schema builder and execution engine.
import { buildSchema, graphql } from "graphql";
// Bring in our memory cache helpers so queries can return fast saved answers.
import { clearGatewayCache, getCacheStats, getCachedValue, setCachedValue } from "./cache";
// Bring in our three upstream API data fetchers (Weather, Finance, News).
import {
  fetchFinanceUpstream,
  fetchNewsUpstream,
  fetchWeatherUpstream,
  FinanceItem,
  NewsItem,
  WeatherItem,
} from "./upstreamApis";

// Define the GraphQL schema language describing every data type and query we support.
export const gatewaySchema = buildSchema(`
  type WeatherItem {
    city: String!
    tempC: Float!
    condition: String!
    humidity: Int!
    windKph: Int!
    updatedAt: String!
  }

  type FinanceItem {
    symbol: String!
    name: String!
    priceUsd: Float!
    change24h: Float!
    volume: String!
    assetType: String!
  }

  type NewsItem {
    id: String!
    title: String!
    category: String!
    source: String!
    summary: String!
    publishedAgo: String!
  }

  type CacheSummary {
    hits: Int!
    misses: Int!
    size: Int!
    maxSize: Int!
    ttlSeconds: Int!
    hitRate: Int!
    keys: [String!]!
  }

  type ClearCacheResult {
    clearedKeys: Int!
    message: String!
  }

  type Query {
    weather(city: String): [WeatherItem!]!
    finance(symbol: String): [FinanceItem!]!
    news(category: String): [NewsItem!]!
    cacheStats: CacheSummary!
  }

  type Mutation {
    clearCache: ClearCacheResult!
  }
`);

// Helper to run an upstream fetch through our LRU cache and track whether it was a hit.
async function resolveWithCache<T>(
  cacheKey: string,
  fetcher: () => Promise<T>,
  tracker: { anyHit: boolean; allHit: boolean }
): Promise<T> {
  // First check if we already have a fresh copy saved in our memory box.
  const cached = getCachedValue<T>(cacheKey);
  // If we found it, mark that a cache hit occurred and return it immediately.
  if (cached.hit && cached.data !== null) {
    tracker.anyHit = true;
    return cached.data;
  }
  // Otherwise mark that at least one part had to fetch fresh data.
  tracker.allHit = false;
  // Call the slower upstream API to get fresh data.
  const freshData = await fetcher();
  // Save the fresh answer in our memory box for the next 30 seconds.
  setCachedValue(cacheKey, freshData);
  // Return the fresh data to the GraphQL caller.
  return freshData;
}

// Execute a GraphQL query or mutation string and return data plus cache telemetry.
export async function executeGatewayGraphQL(
  query: string,
  variables?: Record<string, unknown>
): Promise<{
  data: Record<string, unknown> | null | undefined;
  errors?: readonly { message: string }[];
  cacheHit: boolean;
}> {
  // Track whether this GraphQL execution was served from cache.
  const tracker = { anyHit: false, allHit: true };

  // Define the functions that answer each field in our GraphQL schema.
  const rootValue = {
    // Answer the "weather" query, optionally filtered by city.
    weather: async ({ city }: { city?: string }): Promise<WeatherItem[]> => {
      const normalized = city?.trim().toLowerCase() || "all";
      return resolveWithCache(`weather:${normalized}`, () => fetchWeatherUpstream(city), tracker);
    },
    // Answer the "finance" query, optionally filtered by symbol.
    finance: async ({ symbol }: { symbol?: string }): Promise<FinanceItem[]> => {
      const normalized = symbol?.trim().toLowerCase() || "all";
      return resolveWithCache(`finance:${normalized}`, () => fetchFinanceUpstream(symbol), tracker);
    },
    // Answer the "news" query, optionally filtered by category.
    news: async ({ category }: { category?: string }): Promise<NewsItem[]> => {
      const normalized = category?.trim().toLowerCase() || "all";
      return resolveWithCache(`news:${normalized}`, () => fetchNewsUpstream(category), tracker);
    },
    // Return live cache hit/miss statistics (never cached itself).
    cacheStats: () => {
      tracker.allHit = false;
      return getCacheStats();
    },
    // Clear the gateway cache when the user runs the clearCache mutation.
    clearCache: () => {
      tracker.allHit = false;
      const { clearedKeys } = clearGatewayCache();
      return {
        clearedKeys,
        message: `Cleared ${clearedKeys} cached entries from gateway memory.`,
      };
    },
  };

  // Run the GraphQL engine against our schema, query text, and resolver functions.
  const result = await graphql({
    schema: gatewaySchema,
    source: query,
    rootValue,
    variableValues: variables,
  });

  // Hand back the GraphQL data, any errors, and whether the response used the cache.
  return {
    data: result.data as Record<string, unknown> | null | undefined,
    errors: result.errors?.map((e) => ({ message: e.message })),
    cacheHit: tracker.anyHit && tracker.allHit,
  };
}
