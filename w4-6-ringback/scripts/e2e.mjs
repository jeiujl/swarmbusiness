#!/usr/bin/env node
/**
 * Checks the finished product in a real browser.
 *
 *   npm run e2e                     builds, starts a server, runs every file, stops the server
 *   npm run e2e -- scenarios hero   only the files with one of these words in their name
 *   npm run e2e -- --list           what there is to run
 *
 *   E2E_URL=http://localhost:3101 npm run e2e -- pages    asks a server that is already running
 *   E2E_JOBS=1 npm run e2e                                one file at a time, on a busy machine
 *
 * The build sits beside the main one (scripts/side.mjs) and is made again only when the source has
 * changed. Pictures of whatever failed are in .artifacts/e2e.
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { availableParallelism } from "node:os";
import { basename, join, relative } from "node:path";
import { run } from "node:test";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";
import { findPlaywright, HOW_TO_GET_PLAYWRIGHT } from "../tests/e2e/support/playwright.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const suite = join(root, "tests", "e2e");
const pictures = join(root, ".artifacts", "e2e");
const side = join(root, "scripts", "side.mjs");
const NAME = "e2e";

/** Whatever goes into a build. */
const SOURCES = ["src", "public", "package.json", "package-lock.json", "next.config.ts"];
const FINGERPRINT = join(root, `.next-${NAME}`, "e2e-source");

const STARTS_WITHIN_MS = 60_000;
const FILE_TIMEOUT_MS = 10 * 60_000;

const words = process.argv.slice(2).filter((word) => !word.startsWith("-"));
const all = readdirSync(suite)
  .filter((file) => file.endsWith(".test.mjs"))
  .sort();
const titleOf = (file) => basename(file, ".test.mjs");
const chosen = all.filter(
  (file) => words.length === 0 || words.some((word) => file.includes(titleOf(word))),
);

if (process.argv.includes("--list")) {
  console.log(all.map(titleOf).join("\n"));
  process.exit(0);
}
if (chosen.length === 0) {
  console.error(
    `Nothing here is called ${words.join(" or ")}. There is: ${all.map(titleOf).join(", ")}`,
  );
  process.exit(1);
}
if (!findPlaywright()) {
  console.error(HOW_TO_GET_PLAYWRIGHT);
  process.exit(1);
}

/* ------------------------------------------------------------------ */
/* The server                                                          */
/* ------------------------------------------------------------------ */

/** One line that changes whenever a file is added, removed or saved. */
function sourceFingerprint() {
  const hash = createHash("sha256");
  const add = (path) => {
    const stats = statSync(path);
    if (stats.isDirectory()) for (const name of readdirSync(path).sort()) add(join(path, name));
    else hash.update(`${relative(root, path)} ${stats.size} ${stats.mtimeMs}\n`);
  };
  for (const source of SOURCES) if (existsSync(join(root, source))) add(join(root, source));
  return hash.digest("hex");
}

const seconds = (ms) => `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;

function runSide(command, ...options) {
  const child = spawn(process.execPath, [side, NAME, command, ...options], {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let said = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", (chunk) => (said += chunk));
  }
  return { child, said: () => said, ended: new Promise((done) => child.on("exit", done)) };
}

async function build() {
  const now = sourceFingerprint();
  if (existsSync(FINGERPRINT) && readFileSync(FINGERPRINT, "utf8") === now) {
    console.log("Nothing has changed since the last build, so that one is used again.");
    return;
  }
  const started = Date.now();
  rmSync(FINGERPRINT, { force: true });
  const { said, ended } = runSide("build");
  if ((await ended) !== 0) throw new Error(`The build failed.\n\n${said()}`);
  writeFileSync(FINGERPRINT, now);
  console.log(`Built in ${seconds(Date.now() - started)}.`);
}

const freePort = () =>
  new Promise((found, failed) => {
    const probe = createServer().once("error", failed);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => found(port));
    });
  });

async function answers(url) {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(5000) })).ok;
  } catch {
    return false;
  }
}

let server = null;
/** Ends the files that are still running when somebody presses Ctrl C. */
const quit = new AbortController();

async function start() {
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  server = runSide("start", "-p", String(port), "-H", "127.0.0.1");
  let gone = false;
  void server.ended.then(() => (gone = true));
  for (const deadline = Date.now() + STARTS_WITHIN_MS; Date.now() < deadline;) {
    if (await answers(url)) return url;
    if (gone) break;
    await new Promise((done) => setTimeout(done, 150));
  }
  throw new Error(`The server did not start.\n\n${server.said()}`);
}

async function stop() {
  if (!server) return;
  const { child, ended } = server;
  server = null;
  // side.mjs hands the signal on to the server and ends when that has ended.
  child.kill("SIGTERM");
  await ended;
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => {
    quit.abort();
    void stop().finally(() => process.exit(130));
  });
}

/* ------------------------------------------------------------------ */
/* The run                                                             */
/* ------------------------------------------------------------------ */

/** What went wrong, without colours and the parts of a stack that are about the test runner. */
function reasonFor(error) {
  const cause = error?.cause ?? error;
  const message = stripVTControlCharacters(String(cause?.message ?? cause)).trimEnd();
  const line = /tests\/e2e\/[\w-]+\.test\.mjs:\d+/.exec(cause?.stack ?? "")?.[0];
  return line ? `${message}\n${line}` : message;
}

const indent = (text, by) => text.replace(/^(?=.)/gm, " ".repeat(by));

/** Runs one file in a process of its own and keeps score. */
async function runFile(path) {
  const score = { ok: 0, skipped: 0, failed: [], ms: 0 };
  const events = run({ files: [path], timeout: FILE_TIMEOUT_MS, signal: quit.signal });
  for await (const { type, data } of events) {
    if (type === "test:stderr" || type === "test:stdout") process.stdout.write(data.message);
    if (type !== "test:pass" && type !== "test:fail") continue;
    // A file that could not even be read is reported under its own path.
    const isFile = data.name === path || data.name === relative(root, path);
    if (data.nesting === 0 && !isFile) score.ms += data.details.duration_ms;
    if (data.details.type === "suite" || (isFile && type === "test:pass")) continue;
    // A parent fails because of its children, which have been told about already.
    if (data.details.error?.failureType === "subtestsFailed") continue;
    if (data.skip !== undefined && data.skip !== false) score.skipped += 1;
    else if (type === "test:pass") score.ok += 1;
    else {
      const failure = { name: isFile ? "" : data.name, reason: reasonFor(data.details.error) };
      score.failed.push(failure);
      console.log(`  ${titleOf(path)}: ${failure.name || "did not run"} failed`);
    }
  }
  return score;
}

async function runFiles(url) {
  process.env.E2E_URL = url;
  const jobs = Number(process.env.E2E_JOBS) || Math.max(1, Math.min(3, availableParallelism() - 1));
  const longest = Math.max(...chosen.map((file) => titleOf(file).length));
  const waiting = [...chosen];
  const failures = [];

  const worker = async () => {
    for (let file = waiting.shift(); file; file = waiting.shift()) {
      const { ok, skipped, failed, ms } = await runFile(join(suite, file));
      const counts = [
        `${ok} passed`,
        ...(skipped ? [`${skipped} skipped`] : []),
        ...(failed.length ? [`${failed.length} FAILED`] : []),
      ].join(", ");
      console.log(`${titleOf(file).padEnd(longest)}  ${counts.padEnd(24)} ${seconds(ms)}`);
      failures.push(...failed.map((failure) => ({ ...failure, file: titleOf(file) })));
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs, chosen.length) }, worker));

  if (failures.length > 0) {
    console.log(`\n${failures.length} to fix:\n`);
    for (const [index, { file, name, reason }] of failures.entries()) {
      console.log(`${index + 1}. ${file}: ${name || "the file did not run"}`);
      console.log(`${indent(reason, 3)}\n`);
    }
  }
  return failures.length === 0;
}

const started = Date.now();
let passed = false;
try {
  rmSync(pictures, { recursive: true, force: true });
  let url = process.env.E2E_URL?.replace(/\/$/, "");
  if (url) {
    if (!(await answers(url))) throw new Error(`Nothing answers at ${url}.`);
  } else {
    await build();
    url = await start();
  }
  passed = await runFiles(url);
  console.log(`\n${passed ? "All good" : "Not good yet"}, after ${seconds(Date.now() - started)}.`);
} catch (error) {
  console.error(error.message);
} finally {
  await stop();
}
process.exit(passed ? 0 : 1);
