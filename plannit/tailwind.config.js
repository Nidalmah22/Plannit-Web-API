/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Cairo"', "ui-sans-serif", "system-ui", "sans-serif"],
        arabic: ['"Cairo"', '"Plus Jakarta Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        plannit: {
          50: "#faf5ff",
          100: "#f3e8ff",
          200: "#e9d5ff",
          400: "#b066f5",
          500: "#8c3ddd",
          600: "#7428c7",
          700: "#6036de",
          800: "#3b1d7a",
          900: "#2d2a7c",
          950: "#090518",
        },
        cosmos: {
          bg: "#070414",
          surface: "#120a29",
          card: "#180e36",
          border: "#2d1b5c",
          magenta: "#c026d3",
        },
      },
      boxShadow: {
        cosmic: "0 16px 40px -12px rgba(140, 61, 221, 0.35)",
        "cosmic-lg": "0 24px 60px -15px rgba(140, 61, 221, 0.45)",
      },
      keyframes: {
        twinkle: {
          "0%, 100%": { opacity: "0.25", transform: "scale(0.85)" },
          "50%": { opacity: "1", transform: "scale(1.15)" },
        },
        floatSlow: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
        orbitSpin: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        twinkle: "twinkle 3.6s ease-in-out infinite",
        "twinkle-slow": "twinkle 5.5s ease-in-out infinite",
        "float-slow": "floatSlow 6s ease-in-out infinite",
        "orbit-spin": "orbitSpin 32s linear infinite",
        "fade-in": "fadeIn 0.25s ease-out both",
      },
    },
  },
  plugins: [],
};
