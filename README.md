# NexusGateway — Full-Stack API Hub

A production-grade **API Gateway & Real-Time Telemetry Hub** built with **Next.js 15 App Router**, **TypeScript**, **GraphQL**, **HS256 JWT Authentication**, **Sliding-Window Rate Limiting**, **LRU Caching**, and **Server-Sent Events (SSE)** streaming.

## Key Features

- **Unified GraphQL Gateway (`/api/graphql`)**: Aggregates **Global Weather**, **Live Market Tickers (Finance)**, and **Engineering & Fintech News** behind a single typed GraphQL schema (`weather`, `finance`, `news`, `cacheStats`, and `clearCache` mutation).
- **HS256 JWT Auth (`/api/auth/token`)**: Issue and verify signed JWTs for `guest` (`standard` tier: 20 req/min), `developer` (`pro` tier: 60 req/min), and `admin` (`pro` tier: 60 req/min).
- **Sliding-Window Rate Limiter**: Tracks per-client request timestamps over a 60-second sliding window and enforces HTTP `429 Too Many Requests` with `X-RateLimit-*` response headers.
- **LRU Caching Layer**: In-memory 50-key cache with a 30-second TTL that drops repeat GraphQL response latency from ~70ms upstream to ~1ms cache hits.
- **Real-Time SSE Telemetry Stream (`/api/stream`)**: Live Server-Sent Events feed pushing market deltas, edge latency, and requests-per-second telemetry with Pause/Resume and Clear controls.
- **Dual PDF & Markdown Audit Export**: One-click export of live gateway telemetry and system architecture reports in both **Markdown (`.md`)** and **Vector PDF (`.pdf`)** formats.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Quality Checks

```bash
npm test      # Vitest unit & UI tests
npm run lint  # ESLint + Next.js Core Web Vitals
npm run build # Production Next.js build
```
