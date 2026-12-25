import type { FullResult, Reporter, TestCase, TestResult } from "@playwright/test/reporter";
import type { Finding } from "./inspect";

/** What one look at one screen came back with. */
export interface Look {
  screen: string;
  width: number;
  findings: Finding[];
}

/**
 * Ends an audit run with every finding once, and where it was seen, because the
 * same flaw usually shows up on several screens and widths.
 */
export default class AuditReporter implements Reporter {
  private readonly looks: Look[] = [];

  onTestEnd(_test: TestCase, result: TestResult) {
    const body = result.attachments.find((a) => a.name === "audit")?.body;
    if (body) this.looks.push(JSON.parse(body.toString()));
  }

  onEnd(_result: FullResult) {
    if (this.looks.length === 0) return;
    const rules = new Map<string, Map<string, Map<string, number[]>>>();
    for (const { screen, width, findings } of this.looks) {
      for (const { rule, detail } of findings) {
        const details = rules.get(rule) ?? new Map<string, Map<string, number[]>>();
        const seen = details.get(detail) ?? new Map<string, number[]>();
        seen.set(screen, [...(seen.get(screen) ?? []), width]);
        rules.set(rule, details.set(detail, seen));
      }
    }
    const total = [...rules.values()].reduce((sum, details) => sum + details.size, 0);
    const lines = [`\nAudit: ${this.looks.length} looks, ${total} different findings`];
    for (const [rule, details] of [...rules].sort((a, b) => b[1].size - a[1].size)) {
      lines.push(`\n${rule} (${details.size})`);
      for (const [detail, seen] of details) {
        const at = [...seen].map(([screen, widths]) => `${screen} ${widths.sort((a, b) => b - a).join("/")}`);
        lines.push(`  ${detail}\n      ${at.slice(0, 6).join(", ")}${at.length > 6 ? ` and ${at.length - 6} more` : ""}`);
      }
    }
    console.log(lines.join("\n"));
  }
}
