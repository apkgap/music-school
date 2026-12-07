import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const fontToken = (
  size: string
): [
  string,
  { lineHeight: string; fontWeight: string; letterSpacing: string },
] => [
  `var(--text-${size})`,
  {
    lineHeight: `var(--text-${size}--line-height)`,
    fontWeight: `var(--text-${size}--font-weight)`,
    letterSpacing: `var(--text-${size}--letter-spacing)`,
  },
];

const config: Config = {
  darkMode: "class",
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 4px)",
        sm: "calc(var(--radius) - 6px)",
      },
      fontFamily: {
        sans: ['"Kanit"', "system-ui", "-apple-system", "sans-serif"],
      },
      fontSize: {
        xs: fontToken("xs"),
        sm: fontToken("sm"),
        base: fontToken("base"),
        lg: fontToken("lg"),
        xl: fontToken("xl"),
        "2xl": fontToken("2xl"),
        "3xl": fontToken("3xl"),
        "4xl": fontToken("4xl"),
        "5xl": fontToken("5xl"),
        "6xl": fontToken("6xl"),
        "7xl": fontToken("7xl"),
        "8xl": fontToken("8xl"),
        "9xl": fontToken("9xl"),
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
