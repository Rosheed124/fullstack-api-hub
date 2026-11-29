// Bring in the Vitest helper to define our test runner settings.
import { defineConfig } from "vitest/config";
// Bring in the React plugin so Vitest understands JSX components.
import react from "@vitejs/plugin-react";
// Bring in Node's path helper to point "@" to the src folder.
import path from "path";

// Export the Vitest configuration object.
export default defineConfig({
  // Enable React support inside our unit tests.
  plugins: [react()],
  // Configure how tests run.
  test: {
    // Use jsdom so tests have a pretend browser window and document.
    environment: "jsdom",
    // Make describe, it, and expect available without importing them every time.
    globals: true,
  },
  // Set up folder shortcuts for imports.
  resolve: {
    // Map "@" to the "src" directory just like tsconfig.json does.
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
