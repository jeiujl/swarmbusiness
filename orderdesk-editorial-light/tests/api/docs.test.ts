import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { connect as dial, createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SNIPPETS, SPECIMEN } from "@/components/connections/snippets";
import { sayAgain } from "@/lib/decisions";
import { leftToManager } from "@/lib/on-file";
import { NOT_IN_ONE } from "@/lib/too-long";
import type { Sku } from "@/lib/types";
import { OPERATIONS } from "@/server/api/operations";
import { connect, disconnect } from "@/server/db/client";
import { env, SETTING_NAMES } from "@/server/env";
import { PROBLEMS } from "@/server/http/problem";
import { signature } from "@/server/outbound/erp";
import { blocksOf, masked, Shell, withCode, type Block } from "./support/guide";
import { listen, type Listening } from "./support/listen";
import { openShop, setEnv } from "./support/server";

/**
 * docs/api.md is run, not just read. Its commands go to one shell, in the order
 * they stand in, against the real handlers. What they print has to be what the
 * guide shows, and what the guide lists has to be what the code has.
 *
 * After a change that is meant to be there, this writes the guide anew:
 *
 *   UPDATE_GUIDE=1 npx vitest run tests/api/docs.test.ts
 *
 * Commands for a database of your own run when TEST_DATABASE_URL is set.
 */

const GUIDE = "docs/api.md";
const UPDATE = process.env.UPDATE_GUIDE === "1";
const { TEST_DATABASE_URL } = process.env;

let guide = readFileSync(GUIDE, "utf8");

/* ------------------------------------------------------------------ */
/* What is copied from the code                                        */
/* ------------------------------------------------------------------ */

const row = (...cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
const nameOf = ({ method, path }: { method: string; path: string }) => `\`${method} ${path}\``;

function costs(): string {
  const dear = OPERATIONS.filter(({ cost }) => cost > 1);
  const units = [...new Set(dear.map(({ cost }) => cost))].sort((a, b) => a - b);
  return [
    row("Units", "Calls"),
    row("---", "---"),
    ...units.map((unit) => row(unit, dear.filter(({ cost }) => cost === unit).map(nameOf).join(", "))),
  ].join("\n");
}

const WRITTEN: Record<string, string> = {
  errors: [
    row("Status", "Code", "What it means", "What to do"),
    row("---", "---", "---", "---"),
    ...Object.entries(PROBLEMS).map(([code, { status, title, fix }]) => row(status, `\`${code}\``, title, fix)),
  ].join("\n"),
  repeatable: OPERATIONS.filter(({ repeatable }) => repeatable).map((call) => `- ${nameOf(call)}`).join("\n"),
  costs: costs(),
  snippets: SNIPPETS.map(({ id, label, code }) =>
    [
      id === "node" ? `${label}, saved as \`signature.mjs\`:` : `${label}:`,
      `\`\`\`${id === "node" ? "js" : id}\n${code}\n\`\`\``,
    ].join("\n\n"),
  ).join("\n\n"),
  specimen: [
    row("Part", "Value"),
    row("---", "---"),
    row("Secret", `\`${SPECIMEN.secret}\``),
    row("Time", `\`${SPECIMEN.timestamp}\``),
    row("Body", `\`${SPECIMEN.body}\``),
    row("Header", `\`${signature(SPECIMEN.secret, SPECIMEN.timestamp, SPECIMEN.body)}\``),
  ].join("\n"),
};

describe("what the guide copies from the code", () => {
  it.each(Object.keys(WRITTEN))("%s", (name) => {
    const part = new RegExp(`(<!-- ${name}, written by the test -->\n)([^]*?)(<!-- end -->)`);
    const [, , there] = part.exec(guide) ?? [];
    expect(there, `The guide has no place for ${name}`).toBeDefined();
    const wanted = `\n${WRITTEN[name]}\n\n`;
    if (UPDATE) guide = guide.replace(part, (_, open, __, close) => open + wanted + close);
    else expect(there).toBe(wanted);
  });
});

describe("what the guide refers to", () => {
  it("are calls that exist", () => {
    const known = new Set(OPERATIONS.map(({ method, path }) => `${method} ${path}`));
    const named = [...guide.matchAll(/`(GET|POST|PUT|PATCH|DELETE) (?:\/api\/v1)?(\/[^`?\s]*)[^`]*`/g)];
    expect(named.length).toBeGreaterThan(30);
    for (const [, method, path] of named) expect(known).toContain(`${method} ${path}`);
  });

  it("are sentences the way the server says them", () => {
    const reel = { brand: "Southwire", mpn: "22964158", uom: "RL" } as Sku;
    const again = new Map([["L3", { message: "", because: "catalog", isOwn: true } as const]]);
    const said = [
      leftToManager({ item: reel, cost: null }),
      sayAgain(again, [{ id: "L1" }, { id: "L2" }, { id: "L3" }]),
      NOT_IN_ONE,
    ];
    expect(said.filter((sentence) => !guide.includes(sentence!))).toEqual([]);
  });

  it("are headings that exist, and files", () => {
    const headings = [...guide.matchAll(/^#+ (.+)$/gm)].map(([, text]) =>
      text.toLowerCase().replace(/[^a-z0-9 -]/g, "").replaceAll(" ", "-"),
    );
    for (const [, target] of guide.matchAll(/\]\(([^)]+)\)/g)) {
      if (target.startsWith("https://")) continue;
      if (target.startsWith("#")) expect(headings).toContain(target.slice(1));
      else expect(readFileSync(path.join(path.dirname(GUIDE), target), "utf8")).toBeTruthy();
    }
  });

  it("are settings files that can be read", () => {
    const files = blocksOf(guide).filter(({ lang, shown }) => lang === "json" && !shown);
    expect(files).toHaveLength(1);
    const { crons } = JSON.parse(files[0].code) as { crons: { path: string }[] };
    expect(OPERATIONS.map(({ method, path }) => `${method} /api/v1${path}`)).toContain(`GET ${crons[0].path}`);
  });

  it("are commands of this project, and settings the server reads", () => {
    const { scripts } = JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> };
    for (const [, name] of guide.matchAll(/npm run (?:-s )?([\w:]+)/g)) expect(scripts).toHaveProperty([name]);
    const settings = [...guide.matchAll(/\b((?:RESEND|ERP|QUOTE|CRON|DATABASE|ANTHROPIC|API|ORDERDESK)_[A-Z_]+)\b/g)];
    // Two names that only the guide's own shell knows.
    for (const [, name] of settings) expect([...SETTING_NAMES, "ORDERDESK_KEY"]).toContain(name);
  });
});

/* ------------------------------------------------------------------ */
/* Running it                                                          */
/* ------------------------------------------------------------------ */

const isThere = (command: string): boolean => {
  try {
    execFileSync("bash", ["-c", `command -v ${command}`], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};

const freePort = (): Promise<number> =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });

const answersAt = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = dial(port, "127.0.0.1");
    socket.once("connect", () => (socket.destroy(), resolve(true)));
    socket.once("error", () => resolve(false));
  });

describe.skipIf(!["bash", "curl", "jq", "openssl"].every(isThere))("the commands of the guide", () => {
  const root = process.cwd();
  const blocks = blocksOf(guide);
  const withPostgres = Boolean(TEST_DATABASE_URL) && ["pg_dump", "pg_restore"].every(isThere);

  let server: Listening;
  let shell: Shell;
  let folder: string;
  let port: number;
  /** What stands in the guide, and what is there instead while testing. The longest come first. */
  let instead: [string, string][];
  let removeDatabases = async () => {};
  /** What the guide should show, when it is written anew. */
  const fresh = new Map<Block, string>();

  const here = (code: string) => instead.reduce((text, [from, to]) => text.replaceAll(from, to), code);

  /** The settings of a block are all the server has from then on. */
  const restart = (settings: Record<string, string>) => {
    setEnv(Object.fromEntries(SETTING_NAMES.map((name) => [name, settings[name]])));
    // The reader has built the app, so its settings are read as on a live site. React would not take the word for it here.
    vi.stubEnv("NODE_ENV", "production");
    env();
    vi.unstubAllEnvs();
  };

  /** Empty databases in place of the ones the guide speaks of. */
  async function makeDatabases(): Promise<void> {
    const admin = postgres(TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
    const made: string[] = [];
    for (const shown of ["host:5432/orderdesk_restored", "host:5432/orderdesk", "localhost:5432/orderdesk_trial"]) {
      const name = `${shown.split("/")[1]}_${randomUUID().replaceAll("-", "")}`;
      await admin.unsafe(`create database ${name} encoding 'UTF8' template template0`);
      made.push(name);
      const address = new URL(TEST_DATABASE_URL!);
      address.pathname = `/${name}`;
      instead.unshift([`postgres://user:password@${shown}`, address.href]);
    }
    instead.sort(([a], [b]) => b.length - a.length);
    removeDatabases = async () => {
      for (const name of made) await admin.unsafe(`drop database ${name} with (force)`);
      await admin.end();
    };
  }

  beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), "orderdesk-guide-"));
    server = await listen();
    port = await freePort();
    instead = [
      ["http://localhost:3000", server.origin],
      ["https://orderdesk.yoursupply.example", server.origin],
      ["localhost:4000", `localhost:${port}`],
      ["listen(4000)", `listen(${port})`],
      ["@public/", `@${root}/public/`],
    ];
    if (withPostgres) await makeDatabases();
    restart({});
    shell = new Shell(folder);
    // A reader stands in the folder of the app. Here, the files that commands write go somewhere else.
    await shell.run(`npm() { command npm --prefix ${JSON.stringify(root)} "$@"; }`);
  }, 60_000);

  afterAll(async () => {
    shell.close();
    await server.close();
    await disconnect();
    await removeDatabases();
    await rm(folder, { recursive: true, force: true });
    if (!UPDATE) return;
    // Its line numbers may have changed by now, but not the order of what it shows.
    const shown = blocks.filter((block) => block.shown);
    for (const [block, text] of fresh) {
      guide = withCode(guide, blocksOf(guide).filter((b) => b.shown)[shown.indexOf(block)], text);
    }
    writeFileSync(GUIDE, guide);
  }, 60_000);

  async function saveProgram(code: string): Promise<void> {
    const [name] = code.slice("// ".length).split("\n", 1);
    await writeFile(path.join(folder, "signature.mjs"), SNIPPETS.find(({ id }) => id === "node")!.code);
    await writeFile(path.join(folder, name), here(code));
  }

  async function startProgram(code: string): Promise<void> {
    await shell.run(`{ ${here(code)}; } > background.txt 2>&1 &`);
    await vi.waitUntil(() => answersAt(port), 10_000);
  }

  async function runCommands(code: string, prints: Block | null): Promise<void> {
    const before = server.answered.length;
    const { status, out, err } = await shell.run(here(code));
    expect(status, err).toBe(0);
    // curl is content with any answer, so a problem that the guide does not show would go by unseen.
    if (!out.includes('"code"')) {
      expect(server.answered.slice(before).filter((answer) => answer >= 400), out + err).toEqual([]);
    }
    if (!prints || masked(out) === masked(prints.code)) return;
    if (UPDATE) fresh.set(prints, out);
    else expect(masked(out), "The guide shows something else. UPDATE_GUIDE=1 writes it anew.").toBe(masked(prints.code));
  }

  /** Without Postgres, the company that "Going live" adds is opened inside the sandbox. */
  async function openCompany(): Promise<void> {
    const { db } = await connect();
    const { api } = await openShop(db, { people: [], items: [], customers: [] });
    await shell.run(`export ORDERDESK_KEY=${api.key}`);
  }

  for (const [i, block] of blocks.entries()) {
    const { section, line, lang, code, note, shown } = block;
    if (section === "Items" && !withPostgres && blocks[i - 1].section !== section) it("a company of its own", openCompany);
    if (shown || note?.startsWith("not run by the test")) continue;
    const step = (work: () => void | Promise<void>) =>
      it.skipIf(note === "needs Postgres" && !withPostgres)(`${section}, line ${line}`, work, 60_000);

    if (lang === "js" && /^\/\/ \S+\.mjs\n/.test(code)) step(() => saveProgram(code));
    if (lang === "dotenv") {
      step(async () => {
        const settings: Record<string, string> = Object.fromEntries(here(code).split("\n").map((setting) => setting.split(/=(.*)/, 2)));
        restart(settings);
        // The commands of the app read the same file.
        await shell.run(`export DATABASE_URL=${JSON.stringify(settings.DATABASE_URL)}`);
      });
    }
    if (lang === "bash" && note === "in the background") step(() => startProgram(code));
    else if (lang === "bash") step(() => runCommands(code, blocks[i + 1]?.shown ? blocks[i + 1] : null));
  }
});
