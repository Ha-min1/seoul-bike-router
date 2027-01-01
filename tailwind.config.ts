import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#effaf4",
          100: "#d8f3e3",
          500: "#1d9a60",
          600: "#16804f",
          700: "#126640",
        },
      },
    },
  },
  plugins: [],
};

export default config;
