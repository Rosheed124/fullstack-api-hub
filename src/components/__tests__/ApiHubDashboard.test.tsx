// Bring in React Testing Library helpers to render and click buttons in our dashboard.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
// Bring in jest-dom matchers like toBeInTheDocument.
import "@testing-library/jest-dom";
// Bring in Vitest mocking and test structure helpers.
import { beforeEach, describe, expect, it, vi } from "vitest";
// Bring in the dashboard component we want to test.
import ApiHubDashboard from "../ApiHubDashboard";

// Group UI interaction tests for the API Hub dashboard.
describe("ApiHubDashboard UI", () => {
  // Mock browser fetch and EventSource so UI tests run cleanly without a live server.
  beforeEach(() => {
    // Provide a pretend EventSource class for the SSE live stream.
    globalThis.EventSource = vi.fn(() => ({
      onmessage: null,
      close: vi.fn(),
    })) as unknown as typeof EventSource;

    // Provide a pretend fetch function returning sample GraphQL gateway data.
    globalThis.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            data: {
              weather: [
                { city: "Lagos", tempC: 31, condition: "Sunny", humidity: 70, windKph: 12, updatedAt: "" },
              ],
              finance: [
                { symbol: "BTC", name: "Bitcoin", priceUsd: 96000, change24h: 2.5, volume: "$40B", assetType: "Crypto" },
              ],
              news: [
                { id: "1", title: "Edge Gateway Live", category: "Cloud", source: "Infra", summary: "Fast.", publishedAgo: "5m ago" },
              ],
            },
            meta: {
              cacheHit: false,
              latencyMs: 12,
              role: "anonymous",
              rateLimit: { allowed: true, limit: 20, remaining: 19, resetAt: Date.now() + 60000, tier: "standard" },
              cacheStats: { hits: 0, misses: 3, size: 3, maxSize: 50, ttlSeconds: 30, hitRate: 0, keys: [] },
            },
          }),
      })
    ) as unknown as typeof fetch;
  });

  // Check that the main heading, action buttons, and workspace tabs render and switch cleanly.
  it("renders dashboard controls and switches between workspace tabs", async () => {
    render(<ApiHubDashboard />);

    expect(screen.getByText(/NexusGateway — Full-Stack API Hub/i)).toBeInTheDocument();
    // Wait for the initial GraphQL fetch to finish so the Refresh Gateway button is ready.
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Refresh Gateway/i })).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Export PDF/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export MD/i })).toBeInTheDocument();

    // Switch to the GraphQL Explorer tab and verify the editor appears.
    fireEvent.click(screen.getByRole("button", { name: /GraphQL Explorer/i }));
    expect(screen.getByText(/GraphQL Query Editor/i)).toBeInTheDocument();

    // Switch to the JWT Auth & Rate-Limit Lab tab and verify token controls appear.
    fireEvent.click(screen.getByRole("button", { name: /JWT Auth & Rate-Limit Lab/i }));
    expect(screen.getByRole("button", { name: /Issue Signed JWT/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Run 5x Burst Test/i })).toBeInTheDocument();
  });
});
