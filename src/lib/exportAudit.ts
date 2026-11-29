// Bring in our cache statistics type so the audit report can include real numbers.
import type { CacheStats } from "./cache";

// Describe the snapshot of gateway metrics we include in the exported report.
export interface GatewayAuditSnapshot {
  // Currently active user role (e.g. "developer", "admin", "anonymous").
  role: string;
  // Current rate-limit plan ("standard" or "pro").
  tier: string;
  // How many requests remain in the current 60-second window.
  remainingQuota: number;
  // Maximum requests allowed per minute.
  quotaLimit: number;
  // Most recent GraphQL response time in milliseconds.
  lastLatencyMs: number;
  // Whether the last GraphQL call was a fast cache hit.
  lastCacheHit: boolean;
  // Live cache statistics from the LRU memory box.
  cacheStats: CacheStats;
  // Number of real-time stream events received so far.
  streamEventsCount: number;
}

// Build a clean Markdown string summarizing the gateway architecture and live telemetry.
export function buildGatewayAuditMarkdown(snapshot: GatewayAuditSnapshot): string {
  // Grab the current date and time in a readable format.
  const timestamp = new Date().toISOString();
  // Return a structured Markdown report with all live numbers.
  return [
    "# NexusGateway — Full-Stack API Hub Audit Report",
    "",
    `- **Generated At:** ${timestamp}`,
    `- **Active Identity / Role:** ${snapshot.role} (${snapshot.tier} tier)`,
    `- **Rate-Limit Quota:** ${snapshot.remainingQuota} / ${snapshot.quotaLimit} req/min remaining`,
    `- **Last GraphQL Latency:** ${snapshot.lastLatencyMs} ms (${snapshot.lastCacheHit ? "CACHE HIT" : "UPSTREAM MISS"})`,
    `- **Live Stream Telemetry Events:** ${snapshot.streamEventsCount} received`,
    "",
    "## LRU Cache Telemetry",
    `- **Cache Hits:** ${snapshot.cacheStats.hits}`,
    `- **Cache Misses:** ${snapshot.cacheStats.misses}`,
    `- **Hit Rate:** ${snapshot.cacheStats.hitRate}%`,
    `- **Active Keys:** ${snapshot.cacheStats.size} / ${snapshot.cacheStats.maxSize} (TTL: ${snapshot.cacheStats.ttlSeconds}s)`,
    `- **Stored Keys:** ${snapshot.cacheStats.keys.length > 0 ? snapshot.cacheStats.keys.join(", ") : "None"}`,
    "",
    "## Architecture Summary",
    "1. **Unified GraphQL Gateway (`/api/graphql`)**: Aggregates Weather, Finance, and News upstream feeds.",
    "2. **JWT Auth (`/api/auth/token`)**: HS256 signed tokens assigning `standard` (20 req/min) or `pro` (60 req/min) tiers.",
    "3. **Sliding-Window Rate Limiter**: Protects upstream APIs and returns `X-RateLimit-*` headers + HTTP 429 on overflow.",
    "4. **LRU Caching Layer**: 30-second TTL memory store cutting repeat query latency from ~70ms to ~1ms.",
    "5. **Real-Time SSE Stream (`/api/stream`)**: Pushes live market deltas, edge latency, and throughput ticks.",
  ].join("\n");
}

// Trigger a browser file download for the Markdown audit report.
export function downloadAuditMarkdown(snapshot: GatewayAuditSnapshot): void {
  // Generate the Markdown text from our snapshot.
  const markdown = buildGatewayAuditMarkdown(snapshot);
  // Wrap the text in a downloadable file blob.
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  // Create a temporary browser URL pointing to that blob.
  const url = URL.createObjectURL(blob);
  // Create an invisible link element to trigger the download.
  const link = document.createElement("a");
  link.href = url;
  link.download = "nexus-gateway-audit.md";
  // Click the link programmatically and then clean up.
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Generate and download a clean vector PDF audit report using dynamic jsPDF import.
export async function downloadAuditPdf(snapshot: GatewayAuditSnapshot): Promise<void> {
  // Load jsPDF only in the browser when the user clicks Export PDF (safe for SSR).
  const { jsPDF } = await import("jspdf");
  // Create a new A4 portrait PDF document.
  const doc = new jsPDF();

  // Draw the dark header banner at the top of the PDF.
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text("NexusGateway - Full-Stack API Hub Audit", 14, 16);
  doc.setFontSize(10);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 24);

  // Switch back to dark slate text for the body metrics.
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(13);
  doc.text("1. Gateway Identity & Rate-Limiting", 14, 46);
  doc.setFontSize(10);
  doc.text(`Active Role: ${snapshot.role} (${snapshot.tier} tier)`, 14, 54);
  doc.text(`Rate Limit Remaining: ${snapshot.remainingQuota} / ${snapshot.quotaLimit} req/min`, 14, 61);
  doc.text(`Last GraphQL Latency: ${snapshot.lastLatencyMs} ms (${snapshot.lastCacheHit ? "CACHE HIT" : "UPSTREAM"})`, 14, 68);
  doc.text(`Live Stream Events Received: ${snapshot.streamEventsCount}`, 14, 75);

  // Add the LRU Cache section.
  doc.setFontSize(13);
  doc.text("2. LRU Cache Performance", 14, 90);
  doc.setFontSize(10);
  doc.text(`Cache Hits: ${snapshot.cacheStats.hits} | Misses: ${snapshot.cacheStats.misses} | Hit Rate: ${snapshot.cacheStats.hitRate}%`, 14, 98);
  doc.text(`Stored Entries: ${snapshot.cacheStats.size} / ${snapshot.cacheStats.maxSize} (TTL: ${snapshot.cacheStats.ttlSeconds}s)`, 14, 105);
  doc.text(`Keys: ${snapshot.cacheStats.keys.length > 0 ? snapshot.cacheStats.keys.join(", ") : "None"}`, 14, 112);

  // Add the Architecture Overview section.
  doc.setFontSize(13);
  doc.text("3. System Architecture Layers", 14, 128);
  doc.setFontSize(10);
  doc.text("- Unified GraphQL Gateway (/api/graphql) aggregating Weather, Finance & News.", 14, 136);
  doc.text("- HS256 JWT Authentication (/api/auth/token) with role-based rate tiers.", 14, 143);
  doc.text("- Sliding-Window Rate Limiter enforcing 20/60 req/min with HTTP 429 protection.", 14, 150);
  doc.text("- Real-Time SSE Telemetry Stream (/api/stream) for sub-second live updates.", 14, 157);

  // Save the PDF file to the user's Downloads folder.
  doc.save("nexus-gateway-audit.pdf");
}
