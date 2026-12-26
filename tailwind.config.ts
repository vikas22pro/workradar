import type { Config } from "tailwindcss";

// WorkRadar tokens: a cool control-room palette where colour always means something.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F5F7FA",
        panel: "#FFFFFF",
        ink: { DEFAULT: "#18202F", soft: "#4A5568", faint: "#637083" },
        line: { DEFAULT: "#DCE1E8", strong: "#C3CAD5" },
        now: { DEFAULT: "#B23A26", tint: "#FBEBE8" },     // act now / blocked
        today: { DEFAULT: "#8A5A00", dot: "#D9930D", tint: "#FBF2DF" }, // needs you today
        fyi: { DEFAULT: "#0F6E66", tint: "#E3F2F0" },     // FYI / done
        night: "#1E2A3D",                                   // radar scope
      },
      fontFamily: {
        sans: ['"Schibsted Grotesk"', "system-ui", "sans-serif"],
      },
      borderRadius: { card: "10px" },
      boxShadow: { lift: "0 1px 0 rgba(24,32,47,0.04), 0 8px 24px -12px rgba(24,32,47,0.18)" },
    },
  },
  plugins: [],
};
export default config;
