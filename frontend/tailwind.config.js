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
      colors: {
        buddy: {
          bg: "#090d16",
          surface: "#111827",
          card: "#161f31",
          border: "#23304a",
          accent: "#38bdf8",
          accentHover: "#0ea5e9",
          indigo: "#6366f1",
        },
      },
    },
  },
  plugins: [],
};
