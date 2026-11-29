// Bring in the Next.js settings type so our editor checks for typos.
import type { NextConfig } from "next";

// Create the main settings object for our Next.js app.
const nextConfig: NextConfig = {
  // Turn on extra React safety checks while we are building and testing.
  reactStrictMode: true,
};

// Share these settings so Next.js can read them when starting up.
export default nextConfig;
