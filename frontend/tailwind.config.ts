import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Entity type colors
        project: "#3b82f6",      // blue-500
        action: "#22c55e",       // green-500
        waiting: "#f59e0b",      // amber-500
        note: "#a855f7",         // purple-500
        someday: "#6b7280",      // gray-500
        inbox: "#ef4444",        // red-500
        // Gray scale remapped to CSS variables so light/dark mode
        // works without touching any individual page/component files.
        gray: {
          100: "var(--gray-100)",
          200: "var(--gray-200)",
          300: "var(--gray-300)",
          400: "var(--gray-400)",
          500: "var(--gray-500)",
          600: "var(--gray-600)",
          700: "var(--gray-700)",
          800: "var(--gray-800)",
          900: "var(--gray-900)",
          950: "var(--gray-950)",
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
