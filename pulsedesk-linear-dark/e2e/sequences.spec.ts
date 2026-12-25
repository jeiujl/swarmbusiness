import type { Page } from "@playwright/test";
import { buildWorkspace } from "@/lib/data";
import type { VerticalId } from "@/lib/types";
import { INDUSTRY_IDS, ROUTES, VERTICALS, expect, open, savedState, test } from "./test";

/* What goes out when nobody replies. The words are the owner's to change. */

const sequencesOf = (id: VerticalId) => buildWorkspace(id, Date.now()).sequences;
const inList = (page: Page, id: string) => page.getByTestId(`sequence-${id}`);
const details = (page: Page, name: string) => page.getByRole("article", { name });

for (const id of INDUSTRY_IDS) {
  test(`${VERTICALS[id].label}: every sequence is here, and a reply stops it`, async ({ page }) => {
    await open(page, ROUTES.sequences, id);
    for (const sequence of sequencesOf(id)) {
      await inList(page, sequence.id).getByRole("link", { name: sequence.name }).click();
      const shown = details(page, sequence.name);
      await expect(shown).toContainText("When they reply");
      await expect(shown.getByRole("button", { name: /^Edit step/ })).toHaveCount(
        sequence.steps.length,
      );
    }
  });
}

test.describe("changing a text", () => {
  const [sequence] = sequencesOf("roofing");
  const step = sequence.steps.findIndex(({ channel }) => channel === "sms");
  const NEW_WORDS = "Hi {first}, do you still want {business} to come by?";
  const asSent = `do you still want ${VERTICALS.roofing.business.name} to come by?`;

  async function rewrite(page: Page) {
    const shown = details(page, sequence.name);
    await shown.getByRole("button", { name: `Edit step ${step + 1}` }).click();
    await shown.getByRole("textbox", { name: "Text", exact: true }).fill(NEW_WORDS);
    return shown;
  }

  test("shows what somebody will get and how long it is, and is kept", async ({ page }) => {
    await open(page, ROUTES.sequences, "roofing");
    const shown = await rewrite(page);
    await expect(shown).toContainText(asSent);
    await expect(shown).toContainText(/\b\d+ characters, 1 segment\b/);
    await shown.getByRole("button", { name: "Save step" }).click();
    await expect(shown.getByRole("textbox")).toHaveCount(0);

    await page.reload();
    await expect(shown).toContainText(asSent);
    expect(Object.keys((await savedState(page)).workspaces)).toEqual(["roofing"]);
  });

  test("can be undone", async ({ page }) => {
    await open(page, ROUTES.sequences, "roofing");
    const shown = await rewrite(page);
    await shown.getByRole("button", { name: "Save step" }).click();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(shown).not.toContainText(asSent);
    await page.reload();
    await expect(shown).toBeVisible();
    await expect(shown).not.toContainText(asSent);
  });

  test("can't leave it empty", async ({ page }) => {
    await open(page, ROUTES.sequences, "roofing");
    const shown = await rewrite(page);
    const words = shown.getByRole("textbox", { name: "Text", exact: true });
    await words.fill("   ");
    await shown.getByRole("button", { name: "Save step" }).click();
    await expect(words).toHaveAttribute("aria-invalid", "true");
  });

  test("works with a thumb: list, sequence, edit, and back to the list", { tag: "@touch" }, async ({ page }) => {
    await open(page, ROUTES.sequences, "roofing");
    await inList(page, sequence.id).getByRole("link", { name: sequence.name }).tap();
    const shown = await rewrite(page);
    await shown.getByRole("button", { name: "Save step" }).tap();
    await expect(shown).toContainText(asSent);
    await page.goBack();
    await expect(inList(page, sequence.id)).toBeVisible();
  });
});

test("a sequence that is turned off stays off", async ({ page }) => {
  const sequence = sequencesOf("medspa").find(({ active }) => active)!;
  await open(page, ROUTES.sequences, "medspa");
  const isOn = inList(page, sequence.id).getByRole("switch");
  await expect(isOn).toBeChecked();
  await isOn.click();
  await expect(isOn).not.toBeChecked();
  await page.reload();
  await expect(isOn).not.toBeChecked();
});
