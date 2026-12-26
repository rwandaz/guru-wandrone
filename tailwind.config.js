/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        wan: {
          ink: "#0F172A",
          slate: "#475569",
          line: "#E2E8F0",
          mist: "#F8FAFC",
          teal: "#0E3F82",
          tealDeep: "#0E3F82",
          tealHover: "#1D4ED8",
          tealDown: "#0A2F66",
          tutwuri: "#0E3F82",
          tutwuriDeep: "#0A2F66",
          tutwuriLight: "#EFF6FF",
          inkDark: "#F8FAFC",
          mutedDark: "#BFDBFE",
        },
        km: {
          blue: "#0E3F82",
          royal: "#0F4593",
          navy: "#0A2F66",
          bright: "#1D4ED8",
          amber: "#F59E0B",
          emerald: "#059669",
        },
      },
      fontFamily: {
        display: [
          '"Plus Jakarta Sans"',
          '"Inter"',
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        sans: [
          '"Inter"',
          '"Plus Jakarta Sans"',
          "system-ui",
          "-apple-system",
          '"Segoe UI"',
          "Roboto",
          "sans-serif",
        ],
        mono: [
          '"JetBrains Mono"',
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
    },
  },
  plugins: [],
};
