import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    // Pure logic runs in node. A test that needs the DOM opts in with
    // `// @vitest-environment jsdom` on its first line.
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
