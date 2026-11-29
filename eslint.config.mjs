// Bring in Node's path helper so we can locate the project folder.
import { dirname } from "path";
// Bring in URL helper to turn this file's address into a normal folder path.
import { fileURLToPath } from "url";
// Bring in FlatCompat to use classic Next.js lint rules with modern ESLint.
import { FlatCompat } from "@eslint/eslintrc";

// Find the exact file path of this settings file.
const __filename = fileURLToPath(import.meta.url);
// Find the folder where this settings file lives.
const __dirname = dirname(__filename);

// Create a bridge so Next.js's built-in rules work cleanly.
const compat = new FlatCompat({
  // Tell the bridge where the project root folder is.
  baseDirectory: __dirname,
});

// Turn on Next.js Core Web Vitals and TypeScript code quality checks.
const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
];

// Share these lint rules with ESLint.
export default eslintConfig;
