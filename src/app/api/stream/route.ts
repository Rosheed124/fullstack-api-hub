// Force Next.js to treat this route as live and never freeze it as a static file.
export const dynamic = "force-dynamic";

// Handle GET requests to /api/stream using Server-Sent Events for live updates.
export async function GET() {
  // Create a text encoder to turn JSON strings into raw bytes for the stream.
  const encoder = new TextEncoder();
  // Keep a handle to the repeating timer so we can clean it up when the client disconnects.
  let intervalId: ReturnType<typeof setInterval> | null = null;

  // Build a readable web stream that pushes live gateway ticks every 2 seconds.
  const stream = new ReadableStream({
    // Run when a browser opens the live stream connection.
    start(controller) {
      // Helper to format and push one Server-Sent Event message.
      const pushTick = () => {
        // Pick a random ticker symbol to show live market movement.
        const symbols = ["BTC", "ETH", "NVDA", "AAPL", "MSFT"] as const;
        const symbol = symbols[Math.floor(Math.random() * symbols.length)];
        // Generate a small realistic price delta percentage.
        const delta = Number(((Math.random() - 0.48) * 0.85).toFixed(2));
        // Generate a realistic edge gateway latency reading in milliseconds.
        const edgeLatencyMs = Math.floor(4 + Math.random() * 14);
        // Generate simulated active requests per second across the hub.
        const throughputRps = Math.floor(140 + Math.random() * 85);

        // Package the live event payload as JSON.
        const eventPayload = JSON.stringify({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toLocaleTimeString(),
          symbol,
          delta,
          edgeLatencyMs,
          throughputRps,
          status: edgeLatencyMs < 15 ? "OPTIMAL" : "ELEVATED",
        });

        // Write the event in standard SSE format ("data: ...\n\n").
        controller.enqueue(encoder.encode(`data: ${eventPayload}\n\n`));
      };

      // Push an initial event right away so the user sees data immediately.
      pushTick();
      // Keep pushing fresh events every 2 seconds while the stream is open.
      intervalId = setInterval(pushTick, 2000);
    },
    // Run automatically when the user closes the tab or clicks Pause.
    cancel() {
      // Stop the background timer so no memory is leaked.
      if (intervalId) {
        clearInterval(intervalId);
      }
    },
  });

  // Return the live stream with the required Server-Sent Events headers.
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
