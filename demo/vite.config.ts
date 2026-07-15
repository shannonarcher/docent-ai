import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// `BASE_PATH` lets GitHub Actions inject the repo path at build time
// (e.g. `/ai-joyride/`). Locally it stays "/" so `pnpm dev` works.
const base = process.env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  plugins: [react()],
  resolve: {
    alias: {
      "ai-joyride/react": path.resolve(__dirname, "../src/react/index.ts"),
      "ai-joyride/openai-compat": path.resolve(__dirname, "../src/adapters/openai-compat.ts"),
      "ai-joyride": path.resolve(__dirname, "../src/core/index.ts"),
    },
  },
  server: {
    port: 5173,
  },
});
