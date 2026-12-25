#!/usr/bin/env node
/**
 * Runs Next beside the main build without touching its output or its tsconfig, so a dev server, a
 * test build and a screenshot run never trip over each other.
 *
 *   npm run side -- qa dev -p 3101
 *   npm run side -- qa build
 *   npm run side -- qa start -p 3101
 */
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [name = "", command = "", ...options] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(name) || !["dev", "build", "start"].includes(command)) {
  console.error("Usage: npm run side -- <name> <dev|build|start> [next options]");
  process.exit(1);
}

const root = fileURLToPath(new URL("..", import.meta.url));
const distDir = `.next-${name}`;
const tsconfig = `tsconfig.next-${name}.json`;

// Next adds its generated types to whichever tsconfig it is given. A throwaway one keeps the
// project's own tsconfig.json clean.
writeFileSync(
  `${root}/${tsconfig}`,
  `${JSON.stringify(
    {
      extends: "./tsconfig.json",
      include: [
        "next-env.d.ts",
        "*.ts",
        "src/**/*.ts",
        "src/**/*.tsx",
        "tests/**/*.ts",
        "tests/**/*.tsx",
        `${distDir}/types/**/*.ts`,
        `${distDir}/dev/types/**/*.ts`,
      ],
      exclude: ["node_modules"],
    },
    null,
    2,
  )}\n`,
);

const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", command, ...options], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, NEXT_DIST_DIR: distDir, NEXT_TSCONFIG: tsconfig },
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 1));
