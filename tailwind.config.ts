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
        paper: "#FAFAF7",
        sheet: "#FFFFFF",
        inset: "#F3F2EE",
        rule: "#E5E2DC",
        ink: {
          primary: "#111110",
          secondary: "#57534E",
          muted: "#78716C",
        },
        vermilion: {
          DEFAULT: "#C2410C",
          hover: "#9A3412",
          soft: "#FFF7ED",
        },
        forest: {
          DEFAULT: "#166534",
          soft: "#F0FDF4",
        },
        amberdesk: {
          DEFAULT: "#B45309",
          soft: "#FFFBEB",
        },
        crimson: {
          DEFAULT: "#B91C1C",
          soft: "#FEF2F2",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
