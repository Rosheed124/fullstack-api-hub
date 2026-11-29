// Tell Next.js this component runs in the browser so buttons, timers, and streams work.
"use client";

// Bring in React hooks to store state, run side effects, and keep references.
import React, { useCallback, useEffect, useRef, useState } from "react";
// Bring in crisp icons from lucide-react for every control and metric card.
import {
  Activity,
  Cloud,
  Database,
  Download,
  FileText,
  KeyRound,
  Newspaper,
  Pause,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
  Trash2,
  TrendingUp,
  Zap,
} from "lucide-react";
// Bring in our dual PDF and Markdown audit export helpers.
import { downloadAuditMarkdown, downloadAuditPdf } from "@/lib/exportAudit";
// Bring in TypeScript types so all our data is strictly checked.
import type { CacheStats } from "@/lib/cache";
import type { UserRole } from "@/lib/auth";
import type { FinanceItem, NewsItem, WeatherItem } from "@/lib/upstreamApis";

// Describe one live event arriving from our Server-Sent Events stream.
interface StreamEvent {
  // Unique identifier for React list rendering.
  id: string;
  // Readable clock time when the tick arrived.
  timestamp: string;
  // Market ticker symbol that moved.
  symbol: string;
  // Percentage price change for that tick.
  delta: number;
  // Simulated edge gateway response speed in milliseconds.
  edgeLatencyMs: number;
  // Active requests per second across the hub.
  throughputRps: number;
  // Health status badge ("OPTIMAL" or "ELEVATED").
  status: string;
}

// Describe the telemetry metadata returned by /api/graphql on every call.
interface GatewayMeta {
  cacheHit: boolean;
  latencyMs: number;
  role: string;
  rateLimit: {
    allowed: boolean;
    limit: number;
    remaining: number;
    resetAt: number;
    tier: "standard" | "pro";
  };
  cacheStats: CacheStats;
}

// Ready-to-run GraphQL query presets so users can test different upstream feeds with one click.
const QUERY_PRESETS: { label: string; query: string }[] = [
  {
    label: "All Feeds (Unified)",
    query: `query UnifiedHub {
  weather { city tempC condition humidity windKph }
  finance { symbol name priceUsd change24h volume assetType }
  news { id title category source summary publishedAgo }
}`,
  },
  {
    label: "Lagos Weather + Crypto",
    query: `query LagosAndCrypto {
  weather(city: "Lagos") { city tempC condition humidity }
  finance(symbol: "Crypto") { symbol priceUsd change24h }
}`,
  },
  {
    label: "Fintech & AI News",
    query: `query FilteredNews {
  news(category: "Fintech") { id title source summary publishedAgo }
  cacheStats { hits misses hitRate size }
}`,
  },
];

// Default empty cache stats before the first GraphQL call finishes.
const INITIAL_CACHE_STATS: CacheStats = {
  hits: 0,
  misses: 0,
  size: 0,
  maxSize: 50,
  ttlSeconds: 30,
  hitRate: 0,
  keys: [],
};

// Build the main interactive API Gateway Hub dashboard component.
export default function ApiHubDashboard() {
  // Store the active navigation tab ("feeds", "graphql", or "security").
  const [activeTab, setActiveTab] = useState<"feeds" | "graphql" | "security">("feeds");
  // Store weather items fetched from the GraphQL gateway.
  const [weather, setWeather] = useState<WeatherItem[]>([]);
  // Store finance tickers fetched from the GraphQL gateway.
  const [finance, setFinance] = useState<FinanceItem[]>([]);
  // Store news headlines fetched from the GraphQL gateway.
  const [news, setNews] = useState<NewsItem[]>([]);
  // Store selected city filter for weather cards.
  const [cityFilter, setCityFilter] = useState<string>("all");
  // Store selected news category filter.
  const [newsFilter, setNewsFilter] = useState<string>("all");

  // Store the signed JWT string when the user signs in.
  const [jwtToken, setJwtToken] = useState<string>("");
  // Store the user's chosen username for token minting.
  const [username, setUsername] = useState<string>("rosheed-dev");
  // Store the chosen role ("guest", "developer", or "admin").
  const [selectedRole, setSelectedRole] = useState<UserRole>("developer");
  // Store a friendly status message for auth actions.
  const [authStatus, setAuthStatus] = useState<string>("Anonymous (Standard 20 req/min)");

  // Store the editable GraphQL query inside the playground tab.
  const [graphqlQuery, setGraphqlQuery] = useState<string>(QUERY_PRESETS[0].query);
  // Store the raw JSON response shown in the GraphQL playground.
  const [graphqlOutput, setGraphqlOutput] = useState<string>("");
  // Track whether a GraphQL network request is currently running.
  const [isLoading, setIsLoading] = useState<boolean>(false);
  // Store any API or rate-limit error message to show clearly in a banner.
  const [errorBanner, setErrorBanner] = useState<string>("");

  // Store the latest gateway telemetry (latency, cache hit, rate-limit quota).
  const [meta, setMeta] = useState<GatewayMeta>({
    cacheHit: false,
    latencyMs: 0,
    role: "anonymous",
    rateLimit: {
      allowed: true,
      limit: 20,
      remaining: 20,
      resetAt: Date.now() + 60_000,
      tier: "standard",
    },
    cacheStats: INITIAL_CACHE_STATS,
  });

  // Store live events coming from the Server-Sent Events stream.
  const [streamEvents, setStreamEvents] = useState<StreamEvent[]>([]);
  // Track whether the live stream is currently active or paused.
  const [streamActive, setStreamActive] = useState<boolean>(true);
  // Keep a reference to the active EventSource so we can close or reopen it cleanly.
  const eventSourceRef = useRef<EventSource | null>(null);

  // Send any GraphQL query to /api/graphql with our JWT (if signed in) and update dashboard state.
  const runGraphQLQuery = useCallback(
    async (queryToRun: string, tokenOverride?: string) => {
      // Turn on the loading spinner and clear older error banners.
      setIsLoading(true);
      setErrorBanner("");
      // Pick whichever token is active right now.
      const activeToken = tokenOverride !== undefined ? tokenOverride : jwtToken;

      try {
        // Build HTTP headers, attaching Bearer JWT if the user is signed in.
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          "x-client-id": username || "rosheed-dev",
        };
        if (activeToken) {
          headers.Authorization = `Bearer ${activeToken}`;
        }

        // Send the POST request to our GraphQL gateway route.
        const response = await fetch("/api/graphql", {
          method: "POST",
          headers,
          body: JSON.stringify({ query: queryToRun }),
        });

        // Parse the JSON answer from the server.
        const json = await response.json();

        // If the server returned an error (like 429 rate limit or 401 unauthorized), display it.
        if (!response.ok) {
          setErrorBanner(json.error || `Gateway returned status ${response.status}`);
          if (json.meta?.rateLimit) {
            setMeta((prev) => ({ ...prev, rateLimit: json.meta.rateLimit }));
          }
          setGraphqlOutput(JSON.stringify(json, null, 2));
          return;
        }

        // Update the structured feed cards whenever those fields came back.
        if (json.data?.weather) setWeather(json.data.weather);
        if (json.data?.finance) setFinance(json.data.finance);
        if (json.data?.news) setNews(json.data.news);
        // Update live telemetry metadata (latency, cache hit/miss, rate-limit remaining).
        if (json.meta) setMeta(json.meta);
        // Format the full JSON response inside the GraphQL playground viewer.
        setGraphqlOutput(JSON.stringify(json, null, 2));
      } catch (err) {
        // Show a readable network error if the request could not reach the server.
        setErrorBanner(err instanceof Error ? err.message : "Network request failed");
      } finally {
        // Turn off the loading spinner once finished.
        setIsLoading(false);
      }
    },
    [jwtToken, username]
  );

  // Automatically load the unified feeds once when the page first opens.
  useEffect(() => {
    runGraphQLQuery(QUERY_PRESETS[0].query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Open or close the live Server-Sent Events stream whenever streamActive changes.
  useEffect(() => {
    // If paused, close any open stream and stop here.
    if (!streamActive) {
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
      return;
    }

    // Open a live EventSource connection to /api/stream.
    const source = new EventSource("/api/stream");
    eventSourceRef.current = source;

    // Listen for incoming telemetry messages and keep the newest 8 events.
    source.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as StreamEvent;
        setStreamEvents((prev) => [parsed, ...prev].slice(0, 8));
      } catch {
        // Ignore malformed chunks safely.
      }
    };

    // Clean up the stream connection if the component leaves the screen.
    return () => {
      source.close();
      eventSourceRef.current = null;
    };
  }, [streamActive]);

  // Mint a real signed JWT token for the chosen username and role.
  const handleMintToken = async () => {
    setErrorBanner("");
    const res = await fetch("/api/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, role: selectedRole }),
    });
    const data = await res.json();
    if (res.ok && data.token) {
      setJwtToken(data.token);
      setAuthStatus(`Signed in as ${data.payload.sub} (${data.payload.role} • ${data.payload.tier})`);
      // Immediately re-query the gateway with the new token so rate-limit tier updates live.
      await runGraphQLQuery(QUERY_PRESETS[0].query, data.token);
    } else {
      setErrorBanner(data.error || "Failed to generate JWT token");
    }
  };

  // Verify the current JWT against /api/auth/token GET endpoint.
  const handleVerifyToken = async () => {
    setErrorBanner("");
    const res = await fetch("/api/auth/token", {
      method: "GET",
      headers: jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {},
    });
    const data = await res.json();
    if (res.ok && data.valid) {
      setAuthStatus(`Token Verified ✓ (${data.payload.sub} • role: ${data.payload.role})`);
    } else {
      setErrorBanner(data.error || "Token verification failed");
    }
  };

  // Sign out by clearing the stored JWT and reverting to anonymous mode.
  const handleClearToken = async () => {
    setJwtToken("");
    setAuthStatus("Anonymous (Standard 20 req/min)");
    await runGraphQLQuery(QUERY_PRESETS[0].query, "");
  };

  // Clear the server-side LRU cache using the GraphQL clearCache mutation.
  const handleClearCache = async () => {
    await runGraphQLQuery(`mutation ClearGatewayCache { clearCache { clearedKeys message } }`);
    // Fetch fresh data right after clearing so cache misses and updated stats are visible.
    await runGraphQLQuery(QUERY_PRESETS[0].query);
  };

  // Send a quick burst of 5 GraphQL requests to demonstrate cache speed-up and rate-limit tracking.
  const handleBurstTest = async () => {
    for (let i = 0; i < 5; i += 1) {
      await runGraphQLQuery(QUERY_PRESETS[0].query);
    }
  };

  // Filter weather cards in the UI based on the selected city pill.
  const visibleWeather =
    cityFilter === "all" ? weather : weather.filter((w) => w.city === cityFilter);

  // Filter news cards in the UI based on the selected category pill.
  const visibleNews =
    newsFilter === "all" ? news : news.filter((n) => n.category === newsFilter);

  // Package the current gateway snapshot for PDF or Markdown audit export.
  const buildSnapshot = () => ({
    role: meta.role,
    tier: meta.rateLimit.tier,
    remainingQuota: meta.rateLimit.remaining,
    quotaLimit: meta.rateLimit.limit,
    lastLatencyMs: meta.latencyMs,
    lastCacheHit: meta.cacheHit,
    cacheStats: meta.cacheStats,
    streamEventsCount: streamEvents.length,
  });

  // Render the complete NexusGateway dashboard UI.
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Header Bar with Brand, Status Badges, and Dual Export Buttons */}
      <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                NexusGateway — Full-Stack API Hub
              </h1>
              <p className="text-xs text-slate-400 sm:text-sm">
                Unified GraphQL Gateway • HS256 JWT Auth • Sliding-Window Rate Limiter • LRU Cache • Live SSE Stream
              </p>
            </div>
          </div>
        </div>

        {/* Action buttons for refreshing data and exporting PDF/Markdown audit reports */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runGraphQLQuery(QUERY_PRESETS[0].query)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            {isLoading ? "Querying..." : "Refresh Gateway"}
          </button>

          <button
            type="button"
            onClick={handleClearCache}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <Trash2 className="h-3.5 w-3.5 text-amber-400" />
            Flush LRU Cache
          </button>

          <button
            type="button"
            onClick={() => downloadAuditMarkdown(buildSnapshot())}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <FileText className="h-3.5 w-3.5 text-emerald-400" />
            Export MD
          </button>

          <button
            type="button"
            onClick={() => downloadAuditPdf(buildSnapshot())}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5 text-violet-400" />
            Export PDF
          </button>
        </div>
      </header>

      {/* Error or Rate-Limit Warning Banner */}
      {errorBanner && (
        <div
          role="alert"
          className="mb-6 flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200"
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner("")}
            className="rounded px-2 py-0.5 text-xs font-semibold text-rose-300 hover:bg-rose-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top 4 Live System Telemetry KPI Cards */}
      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Gateway Latency</span>
            <Activity className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">{meta.latencyMs} ms</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                meta.cacheHit
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {meta.cacheHit ? "CACHE HIT" : "UPSTREAM"}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>LRU Cache Hit Rate</span>
            <Database className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">{meta.cacheStats.hitRate}%</span>
            <span className="text-xs text-slate-400">
              {meta.cacheStats.hits} hits / {meta.cacheStats.misses} misses ({meta.cacheStats.size} keys)
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Rate-Limit Quota</span>
            <ShieldCheck className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">
              {meta.rateLimit.remaining}/{meta.rateLimit.limit}
            </span>
            <span className="rounded bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium uppercase text-violet-300">
              {meta.rateLimit.tier}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>JWT Identity</span>
            <KeyRound className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 truncate text-sm font-semibold text-white">{authStatus}</div>
        </div>
      </section>

      {/* Primary Workspace Navigation Tabs */}
      <nav aria-label="Workspace Sections" className="mb-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("feeds")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            activeTab === "feeds"
              ? "bg-cyan-600 text-white"
              : "bg-slate-900 text-slate-300 hover:bg-slate-800"
          }`}
        >
          Unified API Feeds & Live Stream
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("graphql")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            activeTab === "graphql"
              ? "bg-cyan-600 text-white"
              : "bg-slate-900 text-slate-300 hover:bg-slate-800"
          }`}
        >
          GraphQL Explorer
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("security")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            activeTab === "security"
              ? "bg-cyan-600 text-white"
              : "bg-slate-900 text-slate-300 hover:bg-slate-800"
          }`}
        >
          JWT Auth & Rate-Limit Lab
        </button>
      </nav>

      {/* TAB 1: Unified Weather, Finance, News Feeds + Real-Time SSE Stream */}
      {activeTab === "feeds" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left 2 Columns: Aggregated Upstream Feeds */}
          <div className="space-y-6 lg:col-span-2">
            {/* Weather Feed Section */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cloud className="h-5 w-5 text-sky-400" />
                  <h2 className="text-base font-semibold text-white">Global Weather Feed</h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["all", "Lagos", "London", "New York", "Tokyo"].map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => setCityFilter(city)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                        cityFilter === city
                          ? "bg-sky-600 text-white"
                          : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      {city === "all" ? "All Cities" : city}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                {visibleWeather.map((item) => (
                  <div
                    key={item.city}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{item.city}</span>
                      <span className="text-lg font-bold text-sky-400">{item.tempC}°C</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">{item.condition}</p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      Humidity {item.humidity}% • Wind {item.windKph} km/h
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Finance Feed Section */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="mb-4 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-emerald-400" />
                <h2 className="text-base font-semibold text-white">Live Market Tickers</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs text-slate-400">
                      <th className="pb-2">Symbol</th>
                      <th className="pb-2">Asset</th>
                      <th className="pb-2">Price (USD)</th>
                      <th className="pb-2">24h Change</th>
                      <th className="pb-2">Volume</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {finance.map((item) => (
                      <tr key={item.symbol} className="hover:bg-slate-800/40">
                        <td className="py-2.5 font-bold text-white">{item.symbol}</td>
                        <td className="py-2.5 text-slate-300">{item.name}</td>
                        <td className="py-2.5 font-mono text-slate-100">
                          ${item.priceUsd.toLocaleString()}
                        </td>
                        <td
                          className={`py-2.5 font-semibold ${
                            item.change24h >= 0 ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {item.change24h >= 0 ? "+" : ""}
                          {item.change24h}%
                        </td>
                        <td className="py-2.5 text-slate-400">{item.volume}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* News Feed Section */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Newspaper className="h-5 w-5 text-amber-400" />
                  <h2 className="text-base font-semibold text-white">Engineering & Fintech News</h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["all", "Cloud", "Fintech", "AI", "Engineering"].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setNewsFilter(cat)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                        newsFilter === cat
                          ? "bg-amber-600 text-white"
                          : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      {cat === "all" ? "All Topics" : cat}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                {visibleNews.map((story) => (
                  <article
                    key={story.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-4"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 font-medium text-amber-300">
                        {story.category}
                      </span>
                      <span>
                        {story.source} • {story.publishedAgo}
                      </span>
                    </div>
                    <h3 className="mt-2 font-semibold text-white">{story.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{story.summary}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Real-Time SSE Telemetry Stream */}
          <aside className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    streamActive ? "animate-pulse bg-emerald-400" : "bg-slate-500"
                  }`}
                />
                <h2 className="text-base font-semibold text-white">Live Telemetry Stream</h2>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setStreamActive((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  {streamActive ? (
                    <>
                      <Pause className="h-3 w-3" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3" /> Resume
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setStreamEvents([])}
                  className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-700"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {streamEvents.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                  Waiting for live SSE events...
                </p>
              ) : (
                streamEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">{ev.symbol}</span>
                      <span
                        className={
                          ev.delta >= 0 ? "font-semibold text-emerald-400" : "font-semibold text-rose-400"
                        }
                      >
                        {ev.delta >= 0 ? "+" : ""}
                        {ev.delta}%
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Edge: {ev.edgeLatencyMs}ms</span>
                      <span>{ev.throughputRps} req/s</span>
                      <span>{ev.timestamp}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: Interactive GraphQL Explorer */}
      {activeTab === "graphql" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="h-5 w-5 text-cyan-400" />
                <h2 className="text-base font-semibold text-white">GraphQL Query Editor</h2>
              </div>
              <button
                type="button"
                onClick={() => runGraphQLQuery(graphqlQuery)}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Execute Query
              </button>
            </div>

            <div className="mb-3 flex flex-wrap gap-2">
              {QUERY_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setGraphqlQuery(preset.query);
                    runGraphQLQuery(preset.query);
                  }}
                  className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <textarea
              aria-label="GraphQL Query Input"
              value={graphqlQuery}
              onChange={(e) => setGraphqlQuery(e.target.value)}
              rows={12}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <h2 className="mb-3 text-base font-semibold text-white">Gateway JSON Response</h2>
            <pre className="max-h-[360px] overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-emerald-300">
              {graphqlOutput || "// Run a GraphQL query to inspect the response and cache telemetry."}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 3: JWT Authentication & Rate-Limit Lab */}
      {activeTab === "security" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-4 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-amber-400" />
              <h2 className="text-base font-semibold text-white">JWT Token Minting & Verification</h2>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="username-input" className="mb-1 block text-xs text-slate-400">
                  Client Username
                </label>
                <input
                  id="username-input"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-1 block text-xs text-slate-400">Access Role & Tier</span>
                <div className="flex flex-wrap gap-2">
                  {(["guest", "developer", "admin"] as UserRole[]).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setSelectedRole(role)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                        selectedRole === role
                          ? "bg-amber-600 text-white"
                          : "border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      {role} ({role === "guest" ? "20 req/m" : "60 req/m"})
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleMintToken}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
                >
                  Issue Signed JWT
                </button>
                <button
                  type="button"
                  onClick={handleVerifyToken}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  Verify Token
                </button>
                <button
                  type="button"
                  onClick={handleClearToken}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-slate-700"
                >
                  Sign Out
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <span className="block text-[11px] font-semibold uppercase text-slate-400">
                  Active Bearer JWT
                </span>
                <p className="mt-1 break-all font-mono text-xs text-amber-300">
                  {jwtToken || "No JWT issued yet — running in anonymous standard tier."}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-4 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-violet-400" />
              <h2 className="text-base font-semibold text-white">Rate-Limiter & Cache Stress Test</h2>
            </div>

            <p className="text-xs leading-relaxed text-slate-300">
              Send a rapid burst of 5 GraphQL queries to watch the sliding-window rate-limiter
              decrement your quota and see how the LRU cache drops latency from ~70ms to ~1ms.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleBurstTest}
                disabled={isLoading}
                className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
              >
                Run 5x Burst Test
              </button>
              <button
                type="button"
                onClick={handleClearCache}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Reset Cache Counters
              </button>
            </div>

            <div className="mt-5 space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Current Tier:</span>
                <span className="font-semibold uppercase text-violet-300">{meta.rateLimit.tier}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Remaining Quota:</span>
                <span className="font-semibold text-white">
                  {meta.rateLimit.remaining} / {meta.rateLimit.limit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Stored Cache Keys:</span>
                <span className="font-mono text-emerald-300">
                  {meta.cacheStats.keys.length > 0 ? meta.cacheStats.keys.join(", ") : "None"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
