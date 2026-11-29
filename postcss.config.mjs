// Set up PostCSS so it runs Tailwind CSS and adds browser prefixes automatically.
const config = {
  // List the tools that process our CSS stylesheets.
  plugins: {
    // Turn Tailwind class names into real CSS rules.
    tailwindcss: {},
    // Add vendor prefixes so styles work across Chrome, Safari, Firefox, and Edge.
    autoprefixer: {},
  },
};

// Share this PostCSS configuration with Next.js.
export default config;
