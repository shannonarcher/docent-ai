import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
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
