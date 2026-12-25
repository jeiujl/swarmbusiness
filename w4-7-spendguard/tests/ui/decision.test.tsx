// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfidenceLedger } from "@/components/decision/confidence-ledger";
import { describeChecks } from "@/components/decision/describe-checks";
import { PolicyStrip } from "@/components/decision/policy-strip";
import { RiskMeter } from "@/components/decision/risk-meter";
import { RuleChip } from "@/components/decision/rule-chip";
import { VendorStatusTag } from "@/components/decision/vendor-status-tag";
import { Verdict } from "@/components/decision/verdict";
import { RULES } from "@/lib/policy/rules";
import { checksWith } from "./support";

const DUPLICATE = checksWith({ approvedVendors: "review", newVendor: "review", duplicateWindow: "review" });

describe("describeChecks", () => {
  it("says when everything passed", () => {
    expect(describeChecks(checksWith())).toBe("All 12 checks passed.");
    expect(describeChecks(checksWith({ businessHours: "na", priceDeviation: "na" }))).toBe("10 checks passed, 2 did not apply.");
  });

  it("does not pass off a rule that is turned off as one that did not apply", () => {
    expect(describeChecks(checksWith({ businessHours: "off" }))).toBe("11 checks passed, 1 is turned off.");
    expect(describeChecks(checksWith({ businessHours: "off", newVendor: "off", priceDeviation: "na" }))).toBe(
      "9 checks passed, 1 did not apply, 2 are turned off.",
    );
  });

  it("names what triggered, denials first", () => {
    expect(describeChecks(DUPLICATE)).toBe(
      "3 checks asked for a person: Unlisted vendor, New vendor, Possible duplicate. 9 of 12 passed.",
    );
    expect(describeChecks(checksWith({ blockedVendors: "deny", newVendor: "review", priceDeviation: "na" }))).toBe(
      "1 check denied the purchase: Blocked vendor. 1 check asked for a person: New vendor. 9 of 12 passed.",
    );
  });
});

describe("PolicyStrip", () => {
  it("is twelve ticks in rule order, with the result in words", () => {
    const { container } = render(<PolicyStrip checks={DUPLICATE} />);
    expect(screen.getByRole("img", { name: describeChecks(DUPLICATE) })).toBeInTheDocument();
    const ticks = [...container.querySelectorAll("rect")];
    expect(ticks).toHaveLength(12);
    const positions = ticks.map((tick) => Number(tick.getAttribute("x")));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("shows a result by height as well as by color", () => {
    const checks = checksWith({ blockedVendors: "deny", approvedVendors: "review", newVendor: "na" });
    const { container } = render(<PolicyStrip checks={checks} />);
    const ticks = [...container.querySelectorAll("rect")];
    const [deny, review, idle, pass] = ticks.map((tick) => Number(tick.getAttribute("height")));
    expect(deny).toBeGreaterThan(review);
    expect(review).toBeGreaterThan(pass);
    expect(pass).toBeGreaterThan(idle);
  });

  it("names the rules that triggered when it is large", () => {
    render(<PolicyStrip checks={DUPLICATE} size="large" />);
    for (const chip of ["Unlisted vendor", "New vendor", "Possible duplicate"]) {
      expect(screen.getByText(chip)).toBeInTheDocument();
    }
    expect(screen.queryByText("Price jump")).not.toBeInTheDocument();
  });

  it("can take a person to a check, with one stop for Tab and the arrow keys between ticks", async () => {
    const onSelectRule = vi.fn();
    render(<PolicyStrip checks={DUPLICATE} size="large" onSelectRule={onSelectRule} />);
    const ticks = within(screen.getByRole("group", { name: /^Twelve checks\./ })).getAllByRole("button");
    expect(ticks).toHaveLength(RULES.length);
    await userEvent.tab();
    expect(ticks[0]).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(ticks[1]).toHaveFocus();
    expect(ticks[1]).toHaveAccessibleName("Approved vendor list. Needs a person. What approved vendor list found.");
    await userEvent.keyboard("{Enter}{End}{ArrowRight}");
    expect(ticks[0]).toHaveFocus();
    expect(onSelectRule.mock.calls).toEqual([["approvedVendors"]]);
  });
});

describe("ConfidenceLedger", () => {
  it("starts at 100 and foots to the confidence", () => {
    render(
      <ConfidenceLedger
        evaluation={{
          confidence: 62,
          confidenceLedger: [
            { id: "unlisted-vendor", ruleId: "approvedVendors", label: "Vendor is not on the approved list", points: -12 },
            { id: "first-purchase", ruleId: "newVendor", label: "First purchase from this vendor", points: -16 },
            {
              id: "bought-elsewhere",
              ruleId: "duplicateWindow",
              label: "Same item just bought from another vendor",
              points: -10,
            },
          ],
        }}
      />,
    );
    const lines = within(screen.getByRole("table", { name: "How the confidence was reached" })).getAllByRole("row");
    expect(lines.map((line) => within(line).getByRole("cell").textContent)).toEqual(["100", "-12", "-16", "-10", "62%"]);
    expect(within(lines[1]).getByRole("rowheader")).toHaveTextContent("Vendor is not on the approved list");
  });
});

describe("small parts say in words what they show", () => {
  it("Verdict", () => {
    const { container } = render(<Verdict decision="REVIEW" confidence={62} />);
    expect(container).toHaveTextContent("REVIEW62% confidence");
  });

  it("RuleChip", () => {
    render(<RuleChip ruleId="duplicateWindow" status="review" />);
    expect(screen.getByText("Possible duplicate")).toBeInTheDocument();
  });

  it("RiskMeter", () => {
    const { container } = render(<RiskMeter risk={46} />);
    expect(container).toHaveTextContent("Risk 46 of 100");
  });

  it("VendorStatusTag", () => {
    render(
      <>
        <VendorStatusTag status="approved" />
        <VendorStatusTag status="unknown" />
        <VendorStatusTag status="blocked" />
      </>,
    );
    for (const label of ["Approved", "Not listed", "Blocked"]) expect(screen.getByText(label)).toBeInTheDocument();
  });
});
