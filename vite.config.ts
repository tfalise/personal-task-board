import { renameSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: "name-standalone-html",
      writeBundle(options) {
        const outputDirectory = options.dir ?? "dist";
        renameSync(resolve(outputDirectory, "index.html"), resolve(outputDirectory, "personal-task-board.html"));
      },
    },
  ],
  build: {
    target: "es2020",
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
