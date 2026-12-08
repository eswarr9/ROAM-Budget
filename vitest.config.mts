import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      // Next.js supplies this marker at build time; tests run server modules directly.
      { find: "server-only", replacement: root("./tests/server-only.ts") },
      { find: /^@\//, replacement: root("./") },
    ],
  },
  test: { include: ["tests/**/*.test.ts"], testTimeout: 30_000 },
});
