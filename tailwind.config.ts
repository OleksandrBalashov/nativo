import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        /* Light theme palette */
        background: "#ffffff",
        foreground: "#111827",
        card: {
          DEFAULT: "#ffffff",
          foreground: "#111827",
        },
        surface: {
          DEFAULT: "#f8fafc",
          elevated: "#f3f4f6",
        },
        primary: {
          DEFAULT: "#6c8aff",
          foreground: "#ffffff",
        },
        secondary: {
          DEFAULT: "#f3f4f6",
          foreground: "#4b5563",
        },
        muted: {
          DEFAULT: "#f3f4f6",
          foreground: "#6b7280",
        },
        accent: {
          DEFAULT: "#22c55e",
          foreground: "#ffffff",
        },
        border: "#e5e7eb",
        ring: "#6c8aff",
        brand: {
          DEFAULT: "#6c8aff",
          light: "#8ba4ff",
          dark: "#4f6ef5",
          accent: "#22c55e",
          "accent-light": "#4ade80",
        },
        ukraine: {
          blue: "#6c8aff",
          yellow: "#22c55e",
        },
        dim: {
          1: "#111827",
          2: "#4b5563",
          3: "#6b7280",
          4: "#9ca3af",
        },
        /* Light theme palette */
        light: {
          bg: "#ffffff",
          "bg-alt": "#f2f5ff",
          "bg-blue": "#eef2ff",
          card: "rgba(255, 255, 255, 0.75)",
          "card-alt": "rgba(255, 255, 255, 0.55)",
          fg: "#111827",
          "fg-muted": "#4b5563",
          "fg-subtle": "#6b7280",
          border: "rgba(255, 255, 255, 0.65)",
          "border-alt": "rgba(255, 255, 255, 0.45)",
          "border-solid": "#e5e7eb",
        },
        /* Glass surface tokens */
        glass: {
          DEFAULT: "rgba(255, 255, 255, 0.75)",
          subtle: "rgba(255, 255, 255, 0.82)",
          strong: "rgba(255, 255, 255, 0.88)",
          ultra: "rgba(255, 255, 255, 0.94)",
          border: "rgba(255, 255, 255, 0.65)",
          "border-strong": "rgba(255, 255, 255, 0.8)",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      borderRadius: {
        xl: "0.75rem",
        "2xl": "1rem",
        "3xl": "1.25rem",
        "4xl": "1.5rem",
        pill: "9999px",
      },
      boxShadow: {
        soft: "0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06)",
        card: "0 4px 24px rgba(108, 138, 255, 0.07), 0 1px 4px rgba(0, 0, 0, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.88)",
        elevated:
          "0 12px 40px rgba(108, 138, 255, 0.12), 0 4px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
        "elevated-lg":
          "0 16px 56px rgba(108, 138, 255, 0.15), 0 8px 24px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
        glow: "0 0 32px rgba(108, 138, 255, 0.12)",
        "glow-lg": "0 0 56px rgba(108, 138, 255, 0.18)",
        "glow-accent": "0 0 32px rgba(34, 197, 94, 0.12)",
        inner: "inset 0 1px 3px rgba(0, 0, 0, 0.05)",
        "light-card":
          "0 4px 24px rgba(108, 138, 255, 0.07), 0 1px 4px rgba(0, 0, 0, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.88)",
        "light-elevated":
          "0 12px 40px rgba(108, 138, 255, 0.12), 0 4px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
        "light-glow": "0 0 32px rgba(108, 138, 255, 0.1)",
        /* Liquid Glass shadow tokens */
        glass:
          "0 4px 24px rgba(108, 138, 255, 0.07), 0 1px 4px rgba(0, 0, 0, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.88)",
        "glass-hover":
          "0 12px 40px rgba(108, 138, 255, 0.12), 0 4px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
        "glass-strong":
          "0 8px 32px rgba(108, 138, 255, 0.12), 0 2px 8px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.9)",
        "glass-btn":
          "0 4px 20px rgba(108, 138, 255, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
        "glass-btn-hover":
          "0 8px 32px rgba(108, 138, 255, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.32)",
      },
      animation: {
        "fade-in": "fadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "slide-up": "slideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "slide-down": "slideDown 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "scale-in": "scaleIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "pulse-soft": "pulseSoft 3s ease-in-out infinite",
        "spin-slow": "spin 3s linear infinite",
        float: "float 6s ease-in-out infinite",
        glow: "glow 2s ease-in-out infinite alternate",
        "bounce-soft": "bounceSoft 2s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        slideUp: {
          from: { opacity: "0", transform: "translateY(24px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        slideDown: {
          from: { opacity: "0", transform: "translateY(-12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        scaleIn: {
          from: { opacity: "0", transform: "scale(0.92)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.6" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
        glow: {
          from: { opacity: "0.5" },
          to: { opacity: "1" },
        },
        bounceSoft: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-5px)" },
        },
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-hero":
          "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(108, 138, 255, 0.06), transparent)",
        "gradient-card":
          "linear-gradient(180deg, rgba(0, 0, 0, 0.01) 0%, transparent 100%)",
        "gradient-section":
          "linear-gradient(180deg, #ffffff 0%, #f8fafc 50%, #ffffff 100%)",
        "gradient-glow":
          "radial-gradient(circle at 50% 0%, rgba(108, 138, 255, 0.06), transparent 60%)",
        "gradient-light":
          "linear-gradient(180deg, #ffffff 0%, #f8fafc 50%, #ffffff 100%)",
        "gradient-light-blue":
          "linear-gradient(180deg, #f0f4ff 0%, #ffffff 100%)",
      },
      transitionTimingFunction: {
        "out-expo": "cubic-bezier(0.16, 1, 0.3, 1)",
        elastic: "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
      },
      spacing: {
        18: "4.5rem",
        22: "5.5rem",
        30: "7.5rem",
      },
      maxWidth: {
        "8xl": "88rem",
      },
    },
  },
  plugins: [],
};

export default config;
