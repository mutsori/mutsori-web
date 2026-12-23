import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (to: string) => fileURLToPath(new URL(to, import.meta.url));

export default defineConfig({
  resolve: { alias: { "@mock": path("./mock"), "@": path("./src") } },
});
