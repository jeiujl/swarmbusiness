import AxeBuilder from "@axe-core/playwright";
import { openScreen, SCREENS } from "./support/app";
import { expect, test } from "./support/test";

/* npm installs a newer playwright-core for axe than the runner's own, and their Page types differ. */
type AxePage = ConstructorParameters<typeof AxeBuilder>[0]["page"];

for (const theme of ["day", "night"] as const) {
  for (const screen of SCREENS) {
    test(`the ${screen.name} screen has no accessibility violations in ${theme} mode`, async ({
      page,
    }) => {
      await openScreen(page, screen, { theme });

      const { violations } = await new AxeBuilder({ page: page as unknown as AxePage })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
        .analyze();
      const summary = violations.map(
        ({ id, help, nodes }) =>
          `${id}: ${help}\n${nodes.map((node) => `  ${node.target.join(" ")}`).join("\n")}`,
      );
      expect(summary).toEqual([]);
    });
  }
}
