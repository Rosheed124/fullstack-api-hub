// Describe the shape of a weather report for one city.
export interface WeatherItem {
  // Name of the city.
  city: string;
  // Current temperature in degrees Celsius.
  tempC: number;
  // Short description like "Sunny" or "Light Rain".
  condition: string;
  // Percentage of moisture in the air.
  humidity: number;
  // Wind speed in kilometers per hour.
  windKph: number;
  // Time when this reading was generated.
  updatedAt: string;
}

// Describe the shape of a financial market ticker (stock or crypto).
export interface FinanceItem {
  // Short ticker symbol like "BTC" or "NVDA".
  symbol: string;
  // Full asset name.
  name: string;
  // Current price in US dollars.
  priceUsd: number;
  // Percentage price change over the last 24 hours.
  change24h: number;
  // Total trading volume label.
  volume: string;
  // Category such as "Crypto" or "Equity".
  assetType: string;
}

// Describe the shape of a news headline item.
export interface NewsItem {
  // Unique ID for this article.
  id: string;
  // Headline title.
  title: string;
  // Topic category like "AI", "Cloud", or "Fintech".
  category: string;
  // Publisher name.
  source: string;
  // Short two-line summary.
  summary: string;
  // How recently it was published.
  publishedAgo: string;
}

// Base weather readings for five global tech hubs.
const BASE_WEATHER: Omit<WeatherItem, "updatedAt">[] = [
  { city: "Lagos", tempC: 31, condition: "Partly Cloudy", humidity: 74, windKph: 16 },
  { city: "London", tempC: 12, condition: "Light Drizzle", humidity: 81, windKph: 22 },
  { city: "New York", tempC: 15, condition: "Clear Sky", humidity: 54, windKph: 14 },
  { city: "Tokyo", tempC: 19, condition: "Crisp & Sunny", humidity: 48, windKph: 11 },
  { city: "San Francisco", tempC: 17, condition: "Coastal Fog", humidity: 68, windKph: 19 },
];

// Base financial market quotes for major stocks and cryptocurrencies.
const BASE_FINANCE: FinanceItem[] = [
  { symbol: "BTC", name: "Bitcoin", priceUsd: 96420.5, change24h: 2.84, volume: "$42.1B", assetType: "Crypto" },
  { symbol: "ETH", name: "Ethereum", priceUsd: 3485.2, change24h: 1.92, volume: "$18.4B", assetType: "Crypto" },
  { symbol: "NVDA", name: "NVIDIA Corp.", priceUsd: 148.75, change24h: 3.15, volume: "$31.6B", assetType: "Equity" },
  { symbol: "AAPL", name: "Apple Inc.", priceUsd: 234.1, change24h: 0.65, volume: "$11.2B", assetType: "Equity" },
  { symbol: "MSFT", name: "Microsoft Corp.", priceUsd: 428.4, change24h: -0.42, volume: "$9.8B", assetType: "Equity" },
];

// Base technology and fintech news stories.
const BASE_NEWS: NewsItem[] = [
  {
    id: "n-1",
    title: "Edge API Gateways Cut P99 GraphQL Latency Below 15ms",
    category: "Cloud",
    source: "InfraWeekly",
    summary: "Distributed LRU caching combined with sliding-window rate limits protects origin services under bursty AI traffic.",
    publishedAgo: "12m ago",
  },
  {
    id: "n-2",
    title: "Fintechs Standardize on Zero-Trust JWT & Fine-Grained Scopes",
    category: "Fintech",
    source: "LedgerTech",
    summary: "Short-lived signed tokens with role-based tiers reduce credential replay risk across multi-region microservices.",
    publishedAgo: "34m ago",
  },
  {
    id: "n-3",
    title: "Real-Time Streaming Dashboards Replace Polling in Modern Ops",
    category: "AI",
    source: "DevSystems",
    summary: "Server-Sent Events and WebSockets cut redundant HTTP overhead by 78% while giving operators sub-second telemetry.",
    publishedAgo: "1h ago",
  },
  {
    id: "n-4",
    title: "TypeScript Strict Mode Adoption Hits New High in Enterprise Hubs",
    category: "Engineering",
    source: "CodePulse",
    summary: "Typed GraphQL schemas and shared contracts eliminate whole classes of runtime API integration bugs.",
    publishedAgo: "2h ago",
  },
];

// Helper that waits a tiny bit to mimic talking to an external internet API.
async function simulateUpstreamDelay(ms = 65): Promise<void> {
  // Pause for the requested milliseconds using a standard Promise timer.
  await new Promise((resolve) => setTimeout(resolve, ms));
}

// Fetch weather data, optionally filtered to a single city name.
export async function fetchWeatherUpstream(cityFilter?: string): Promise<WeatherItem[]> {
  // Wait briefly to simulate a real remote weather service call.
  await simulateUpstreamDelay(60);
  // Stamp every item with the current ISO timestamp.
  const nowIso = new Date().toISOString();
  // Add tiny natural temperature variation so repeated uncached calls feel alive.
  const items = BASE_WEATHER.map((w) => ({
    ...w,
    updatedAt: nowIso,
  }));
  // If the caller asked for a specific city, return only matching cities.
  if (cityFilter && cityFilter.trim() !== "" && cityFilter.toLowerCase() !== "all") {
    // Compare city names without caring about uppercase or lowercase letters.
    return items.filter((w) => w.city.toLowerCase().includes(cityFilter.trim().toLowerCase()));
  }
  // Otherwise return all five cities.
  return items;
}

// Fetch financial market quotes, optionally filtered by symbol or asset type.
export async function fetchFinanceUpstream(symbolFilter?: string): Promise<FinanceItem[]> {
  // Wait briefly to simulate a real stock/crypto market feed.
  await simulateUpstreamDelay(75);
  // Add a small live price wiggle so real-time refreshes show movement.
  const jitter = (Math.sin(Date.now() / 5000) * 0.15);
  // Build the updated list of market quotes.
  const items = BASE_FINANCE.map((f, index) => ({
    ...f,
    priceUsd: Number((f.priceUsd * (1 + (jitter * (index + 1)) / 100)).toFixed(2)),
  }));
  // If a symbol filter was provided, keep only matching tickers.
  if (symbolFilter && symbolFilter.trim() !== "" && symbolFilter.toLowerCase() !== "all") {
    // Match against either the short symbol or the asset type.
    return items.filter(
      (f) =>
        f.symbol.toLowerCase().includes(symbolFilter.trim().toLowerCase()) ||
        f.assetType.toLowerCase() === symbolFilter.trim().toLowerCase()
    );
  }
  // Otherwise return all market quotes.
  return items;
}

// Fetch news stories, optionally filtered by category.
export async function fetchNewsUpstream(categoryFilter?: string): Promise<NewsItem[]> {
  // Wait briefly to simulate an external news aggregator.
  await simulateUpstreamDelay(55);
  // If a category filter was given, return matching stories.
  if (categoryFilter && categoryFilter.trim() !== "" && categoryFilter.toLowerCase() !== "all") {
    // Compare categories case-insensitively.
    return BASE_NEWS.filter(
      (n) => n.category.toLowerCase() === categoryFilter.trim().toLowerCase()
    );
  }
  // Otherwise return all news stories.
  return BASE_NEWS;
}
