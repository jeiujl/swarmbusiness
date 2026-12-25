#!/usr/bin/env node
/**
 * Runs Next beside the main build without touching its output or its tsconfig, so a dev server, a
 * test build and a screenshot run never trip over each other.
 *
 *   npm run side -- qa dev -p 3101
 *   npm run side -- qa build
 *   npm run side -- qa start -p 3101
 *   npm run side -- qa stop
 *
 * "stop" ends the server that was started under that name. Killing `npm` would leave it running.
 */
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const [name = "", command = "", ...options] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(name) || !["dev", "build", "start", "stop"].includes(command)) {
  console.error("Usage: npm run side -- <name> <dev|build|start|stop> [next options]");
  process.exit(1);
}

const root = fileURLToPath(new URL("..", import.meta.url));
const pidFile = `${root}/node_modules/.cache/side/${name}.pid`;

if (command === "stop") {
  try {
    const pid = readFileSync(pidFile, "utf8");
    // After a crash the number may belong to somebody else's program by now.
    if (!/next/.test(execFileSync("ps", ["-o", "command=", "-p", pid], { encoding: "utf8" })))
      throw 0;
    process.kill(Number(pid));
    console.log(`Stopped ${name}`);
  } catch {
    console.log(`${name} was not running`);
  }
  rmSync(pidFile, { force: true });
  process.exit();
}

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

if (command !== "build") {
  mkdirSync(dirname(pidFile), { recursive: true });
  writeFileSync(pidFile, String(child.pid));
}
child.on("exit", (code) => {
  if (command !== "build") rmSync(pidFile, { force: true });
  process.exit(code ?? 1);
});
