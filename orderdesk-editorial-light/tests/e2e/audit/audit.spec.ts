import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type Page } from "../support/app";
import type { Finding } from "./inspect";
import { audit, pressControls, settled, unfold, walkFocus, watchShifts } from "./measure";
import type { Look } from "./reporter";
import { SCREENS } from "./screens";

/**
 * Opens every screen in every state that matters, at five widths, takes two
 * pictures (as it opens, and unfolded to its full length) and measures it.
 *
 *   npx playwright test --project=audit
 *   npx playwright test --project=audit -g "inbox at 390"
 *
 * Pictures and findings land in AUDIT_OUT, or test-results/audit.
 */
const OUT = process.env.AUDIT_OUT ?? "test-results/audit";
const WIDTHS = (process.env.AUDIT_WIDTHS ?? "1440,1280,1024,768,390").split(",").map(Number);
const HEIGHT: Record<number, number> = { 768: 1024, 390: 844 };
/** A longer screen is photographed in pieces, so that each one can still be read. */
const PIECE = 2400;

async function photograph(page: Page, file: string) {
  const { width, height } = page.viewportSize()!;
  const pieces = Math.ceil(height / PIECE);
  for (let i = 0; i < pieces; i++) {
    const y = i * PIECE;
    const clip = { x: 0, y, width, height: Math.min(PIECE, height - y) };
    await page.screenshot({ path: `${file}-full${pieces > 1 ? `-${i + 1}` : ""}.png`, clip });
  }
}

/** Fails with the list and nothing else: a stack trace has nothing to add. */
function verdict(findings: Finding[]) {
  if (findings.length === 0) return;
  const error = new Error(findings.map((f) => `${f.rule}: ${f.detail}`).join("\n"));
  error.stack = error.message;
  throw error;
}

for (const screen of SCREENS) {
  for (const width of WIDTHS.filter((width) => screen.widths?.includes(width) ?? true)) {
    test(`${screen.name} at ${width}`, async ({ desk, page, problems }) => {
      test.setTimeout(60_000);
      if (screen.allow) problems.allow(screen.allow);
      const touch = width <= 768;
      await page.setViewportSize({ width, height: HEIGHT[width] ?? 900 });
      await watchShifts(page);
      await desk.go(screen.path);
      await screen.act?.(desk);
      // The badge Next shows in development is not part of the product.
      await page.evaluate(() => document.querySelectorAll("nextjs-portal").forEach((badge) => badge.remove()));
      await settled(page);

      await mkdir(OUT, { recursive: true });
      const file = path.join(OUT, `${screen.name}-${width}`);
      await page.screenshot({ path: `${file}.png` });

      const findings: Finding[] = [];
      if (width === 1440 || width === 390) findings.push(...(await walkFocus(page)).findings);
      const size = page.viewportSize()!;
      await unfold(page);
      if (page.viewportSize()!.height > size.height) await photograph(page, file);
      findings.push(...(await audit(page, { touch })));
      if (width === 1440) findings.push(...(await pressControls(page)));

      const look: Look = { screen: screen.name, width, findings };
      await writeFile(`${file}.json`, JSON.stringify(look, null, 1));
      await test.info().attach("audit", { body: JSON.stringify(look), contentType: "application/json" });
      verdict(findings);
    });
  }
}
