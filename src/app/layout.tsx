// Bring in Next.js metadata type for page title and description.
import type { Metadata } from "next";
// Bring in our global Tailwind CSS styles.
import "./globals.css";

// Describe the page title and summary shown in browser tabs and search results.
export const metadata: Metadata = {
  title: "NexusGateway | Full-Stack API Hub",
  description:
    "Unified GraphQL API Gateway with JWT Auth, Sliding-Window Rate Limiting, LRU Caching, and Real-Time SSE Telemetry.",
};

// Wrap every page in our app with standard HTML and body tags.
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Render the outer HTML shell with dark-mode support and clean typography.
  return (
    <html lang="en" className="dark">
      {/* Apply background color, text color, and crisp font smoothing to the body. */}
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        {/* Render whichever page is currently active inside the layout. */}
        {children}
      </body>
    </html>
  );
}
