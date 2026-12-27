/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Catppuccin Mocha
        clay: {
          bg: "#1e1e2e", // base
          deep: "#45475a", // surface1
          surface: "#313244", // surface0
          ink: "#cdd6f4", // text
          soft: "#a6adc8", // subtext0
        },
        pine: { DEFAULT: "#cba6f7", light: "#d9bdfa", dark: "#b48ee8" }, // mauve
        coral: { DEFAULT: "#f38ba8", light: "#f6a6bd", dark: "#eba0ac" }, // red
        gold: "#f9e2af", // yellow
        leaf: "#a6e3a1", // green
      },
      fontFamily: {
        display: ["'Bricolage Grotesque'", "sans-serif"],
        body: ["'Inter'", "sans-serif"],
      },
      boxShadow: {
        "clay-raised": "9px 9px 18px #11111b, -9px -9px 18px #2a2b3d",
        "clay-raised-sm": "5px 5px 10px #11111b, -5px -5px 10px #2a2b3d",
        "clay-pressed": "inset 4px 4px 8px #11111b, inset -4px -4px 8px #313244",
        "clay-pressed-sm": "inset 3px 3px 6px #11111b, inset -3px -3px 6px #313244",
        "clay-pine": "9px 9px 18px #11111b, -9px -9px 18px #2a2b3d",
        "clay-pine-pressed": "inset 4px 4px 8px #9d7cc4, inset -4px -4px 8px #e3c9ff",
      },
      borderRadius: {
        clay: "1.75rem",
        "clay-sm": "1.1rem",
      },
    },
  },
  plugins: [],
};
