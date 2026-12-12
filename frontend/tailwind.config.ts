/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./hooks/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          purple: "#7046A8",
          purpleDark: "#58338B",
          lavender: "#EDE5FA",
          rose: "#F8E4EC",
          blush: "#FDF2F6",
          roseGold: "#D4959E",
          ivory: "#FFFDF9",
          plum: "#2D1635",
          plumDeep: "#14071B",
          ink: "#252338",
        },
        ngo: {
          teal: "#0F766E",
          tealLight: "#CCFBF1",
          emerald: "#059669",
          emeraldLight: "#D1FAE5",
        },
        gov: {
          navy: "#1E3A5F",
          navyDark: "#122640",
          slate: "#E2E8F0",
        },
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
      },
    },
  },
  plugins: [],
};

export default config;
