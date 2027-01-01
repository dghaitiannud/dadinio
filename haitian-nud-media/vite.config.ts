import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

const port = parseInt(process.env.PORT || "5173", 10);

export default defineConfig({
  base: process.env.BASE_PATH || "/",

  plugins: [
    react(),
    tailwindcss({ optimize: false }),
  ],

  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
    dedupe: ["react", "react-dom"],
  },

  root: path.resolve(import.meta.dirname),

  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    target: "es2020",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("node_modules/react/") || id.includes("node_modules/react-dom/") || id.includes("node_modules/scheduler/") || id.includes("node_modules/wouter/")) {
            return "vendor-react";
          }
          if (id.includes("node_modules/framer-motion/") || id.includes("node_modules/motion-dom/") || id.includes("node_modules/motion-utils/")) {
            return "vendor-motion";
          }
          if (id.includes("node_modules/@supabase/")) {
            return "vendor-supabase";
          }
          if (id.includes("node_modules/hls.js/")) {
            return "vendor-hls";
          }
          if (id.includes("node_modules/@mux/")) {
            return "vendor-mux";
          }
          if (id.includes("node_modules/lottie-web/") || id.includes("node_modules/react-useanimations/")) {
            return "vendor-lottie";
          }
          if (id.includes("node_modules/i18next") || id.includes("node_modules/react-i18next")) {
            return "vendor-i18n";
          }
          if (id.includes("node_modules/@radix-ui/") || id.includes("node_modules/vaul/") || id.includes("node_modules/cmdk/") || id.includes("node_modules/sonner/")) {
            return "vendor-ui";
          }
          if (id.includes("node_modules/@tanstack/")) {
            return "vendor-query";
          }
          if (id.includes("node_modules/date-fns/")) {
            return "vendor-date";
          }
        },
      },
    },
  },

  server: {
    port,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },

  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
