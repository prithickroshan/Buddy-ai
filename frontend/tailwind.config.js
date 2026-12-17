/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
    "./hooks/**/*.{js,jsx}",
    "./services/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Plus Jakarta Sans",
          "Inter",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      colors: {
        buddy: {
          bg: "rgb(var(--buddy-bg-rgb) / <alpha-value>)",
          surface: "rgb(var(--buddy-surface-rgb) / <alpha-value>)",
          card: "rgb(var(--buddy-card-rgb) / <alpha-value>)",
          hover: "rgb(var(--buddy-hover-rgb) / <alpha-value>)",
          border: "rgb(var(--buddy-border-rgb) / <alpha-value>)",
          text: "rgb(var(--buddy-text-rgb) / <alpha-value>)",
          muted: "rgb(var(--buddy-muted-rgb) / <alpha-value>)",
          subtle: "rgb(var(--buddy-subtle-rgb) / <alpha-value>)",
          accent: "rgb(var(--buddy-accent-rgb) / <alpha-value>)",
          accentHover: "rgb(var(--buddy-accent-hover-rgb) / <alpha-value>)",
          warm: "rgb(var(--buddy-warm-rgb) / <alpha-value>)",
        },
      },
      boxShadow: {
        "buddy-sm": "0 1px 2px 0 rgba(0, 0, 0, 0.08)",
        "buddy-md": "0 4px 16px -2px rgba(0, 0, 0, 0.16)",
        "buddy-lg": "0 12px 32px -4px rgba(0, 0, 0, 0.24)",
      },
    },
  },
  plugins: [],
};
