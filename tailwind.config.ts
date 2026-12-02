import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#060A18",
        panel: "#0C1226",
        sapphire: {
          950: "#060A18",
          900: "#080E20",
          850: "#0C1226",
          800: "#111A36",
          700: "#1E2B4D",
          600: "#2A3B66",
        },
        gold: {
          400: "#FBBF24",
          500: "#F59E0B",
          600: "#D97706",
        },
        signal: {
          400: "#38BDF8",
          500: "#0EA5E9",
        },
        debate: {
          400: "#A78BFA",
          500: "#8B5CF6",
        },
        threat: {
          400: "#FB7185",
          500: "#F43F5E",
        },
      },
      fontFamily: {
        display: [
          "var(--font-jakarta)",
          "var(--font-inter)",
          "system-ui",
          "sans-serif",
        ],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: [
          "var(--font-jetbrains-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "monospace",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
