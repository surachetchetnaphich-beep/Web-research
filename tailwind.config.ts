import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-noto-sans-thai)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
      colors: {
        academic: {
          50: "#f0f4ff",
          100: "#e0e9ff",
          200: "#c7d7fe",
          500: "#4f46e5",
          600: "#4338ca",
          700: "#3730a3",
          800: "#1e1b4b",
          900: "#0f172a",
        },
      },
    },
  },
  plugins: [],
};

export default config;
