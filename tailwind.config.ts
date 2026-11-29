// Bring in the Tailwind settings type so our editor helps us write it right.
import type { Config } from "tailwindcss";

// Build the Tailwind CSS settings for our whole project.
const config: Config = {
  // Tell Tailwind to look inside the app and components folders for style names.
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  // Let us switch between light and dark mode by adding a "dark" class to the page.
  darkMode: "class",
  // Customize colors, fonts, and other visual pieces here.
  theme: {
    // Keep all default Tailwind styles and add our own extras inside extend.
    extend: {},
  },
  // No extra Tailwind add-on plugins are needed right now.
  plugins: [],
};

// Share this Tailwind setup so the build tool can use it.
export default config;
