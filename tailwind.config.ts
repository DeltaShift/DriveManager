import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./popup.html", "./options.html", "./dashboard.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          50: "#f7f9fc",
          100: "#eef2f7",
          200: "#dde6f0",
          300: "#c0cedf",
          400: "#95aac4",
          500: "#6d84a1",
          600: "#546b88",
          700: "#43536d",
          800: "#303b4e",
          900: "#1d2531"
        },
        accent: {
          50: "#ecfdf5",
          100: "#d1fae5",
          200: "#a7f3d0",
          300: "#6ee7b7",
          400: "#34d399",
          500: "#10b981",
          600: "#059669",
          700: "#047857",
          800: "#065f46",
          900: "#064e3b"
        },
        gold: {
          400: "#f6c75b",
          500: "#edb73a",
          600: "#d79c18"
        }
      },
      boxShadow: {
        glow: "0 18px 45px rgba(17, 24, 39, 0.12)",
        card: "0 8px 24px rgba(15, 23, 42, 0.08)"
      },
      borderRadius: {
        "2xl": "1.25rem",
        "3xl": "1.75rem"
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "sans-serif"]
      },
      backgroundImage: {
        "hero-soft":
          "radial-gradient(circle at top left, rgba(16,185,129,0.22), transparent 34%), radial-gradient(circle at top right, rgba(237,183,58,0.18), transparent 28%), linear-gradient(180deg, #ffffff 0%, #f7f9fc 100%)"
      }
    }
  },
  plugins: []
};

export default config;
