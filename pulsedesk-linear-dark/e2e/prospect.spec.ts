import type { Page } from "@playwright/test";
import {
  ROUTES,
  VERTICALS,
  expect,
  heading,
  open,
  savedState,
  sidewaysScroll,
  test,
  wording,
} from "./test";

/* Before the call the demo is dressed for one owner: their name, their city, their trade. */

const NAME = "Hail Mary Roofing & Sons";
const presenter = (page: Page) => page.getByTestId("presenter-overlay");
const save = (page: Page) => page.getByTestId("personalize-save");

async function openDialog(page: Page) {
  await page.getByTestId("personalize-open").click();
  const dialog = page.getByRole("dialog", { name: "Personalize for this call" });
  await expect(dialog).toBeVisible();
  return dialog;
}

const prospectOf = async (page: Page) => (await savedState(page)).prospect;

test.describe("personalize for this call", () => {
  test("the owner's name is in the preview, and after saving on every page", async ({ page }) => {
    await open(page, ROUTES.overview, "roofing");
    const dialog = await openDialog(page);
    await dialog.getByLabel("Business").fill(NAME);
    await dialog.getByLabel("Contact").fill("Dana Whitlock");
    await dialog.getByLabel("City").fill("Plano");
    await expect(dialog.getByRole("figure")).toContainText(NAME);
    await expect(dialog.getByRole("figure")).toContainText("AI assistant");
    await save(page).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText(`Saved for ${NAME}`)).toBeVisible();
    await expect(page.getByTestId("personalize-open")).toContainText(NAME);
    await open(page, ROUTES.scripts);
    await expect(page.locator("main")).toContainText(NAME);
    await expect(page.locator("body")).not.toContainText(VERTICALS.roofing.business.name);
  });

  test("choosing another industry in the dialog changes the text in the preview", async ({ page }) => {
    await open(page, ROUTES.overview, "roofing");
    const dialog = await openDialog(page);
    await dialog.getByRole("radio", { name: VERTICALS.medspa.shortLabel }).click();
    await expect(dialog.getByRole("figure")).toContainText(
      wording(VERTICALS.medspa.scripts.ai.missedCall),
    );
    await save(page).click();
    await expect(page.getByTestId("vertical-switcher")).toContainText(VERTICALS.medspa.shortLabel);
  });

  test("the caller's own name is still there for the next call", async ({ page }) => {
    await open(page, ROUTES.overview, "roofing");
    let dialog = await openDialog(page);
    await dialog.getByLabel("Business").fill(NAME);
    await dialog.getByLabel("Your name").fill("Sam");
    await dialog.getByLabel("Your company").fill("Northfield Demos");
    await save(page).click();

    dialog = await openDialog(page);
    await dialog.getByRole("button", { name: "Clear" }).click();
    await expect(dialog.getByLabel("Business")).toHaveValue("");
    await expect(dialog.getByLabel("Your name")).toHaveValue("Sam");
    await save(page).click();
    await page.reload();
    dialog = await openDialog(page);
    await expect(dialog.getByLabel("Business")).toHaveValue("");
    await expect(dialog.getByLabel("Your company")).toHaveValue("Northfield Demos");
  });

  test("starts from fresh sample data unless told to keep the old", async ({ page }) => {
    await open(page, ROUTES.pipeline, "roofing");
    const inStage = (stage: string) =>
      page.getByTestId(`stage-col-${stage}`).getByTestId(/^lead-card-/);
    const before = await inStage("new").count();
    const moveOne = async () => {
      await inStage("new").first().focus();
      await page.keyboard.press("]");
      await expect(inStage("new")).toHaveCount(before - 1);
    };

    await moveOne();
    let dialog = await openDialog(page);
    await dialog.getByRole("switch", { name: "Start with fresh sample data" }).click();
    await save(page).click();
    await expect(inStage("new")).toHaveCount(before - 1);

    dialog = await openDialog(page);
    await expect(
      dialog.getByRole("switch", { name: "Start with fresh sample data" }),
      "on again for the next call",
    ).toBeChecked();
    await save(page).click();
    await expect(inStage("new")).toHaveCount(before);
  });

  test("save and present goes straight into the pitch", async ({ page }) => {
    await open(page, ROUTES.contacts, "roofing");
    const dialog = await openDialog(page);
    await dialog.getByLabel("Business").fill(NAME);
    await dialog.getByRole("button", { name: "Save and present" }).click();
    await expect(presenter(page)).toBeVisible();
    await expect(page).toHaveURL(ROUTES.overview);
    await expect(page.locator("main")).toContainText(NAME);
  });

  test("Enter saves and Escape does not", async ({ page }) => {
    await open(page, ROUTES.overview, "roofing");
    let dialog = await openDialog(page);
    await dialog.getByLabel("Business").fill("Never Saved Roofing");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expect((await prospectOf(page)).business).toBe("");

    dialog = await openDialog(page);
    await dialog.getByLabel("Business").fill(NAME);
    await page.keyboard.press("Enter");
    await expect(dialog).toBeHidden();
    expect((await prospectOf(page)).business).toBe(NAME);
  });
});

test.describe("the link for a prospect", () => {
  test("opens their simulator, with no sign of the script", async ({ page, context, browser }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page, ROUTES.overview, "medspa");
    const dialog = await openDialog(page);
    await dialog.getByLabel("Business").fill("Glow & Co. #1 Medspa");
    await dialog.getByLabel("City").fill("St. Paul");
    await dialog.getByRole("button", { name: "Copy link" }).click();
    await expect(dialog.getByRole("status")).toContainText("Copied.");
    const link = await page.evaluate(() => navigator.clipboard.readText());

    const theirs = await browser.newPage();
    await theirs.goto(link);
    await expect(heading(theirs)).toBeVisible();
    await expect(theirs).toHaveURL(new URL(ROUTES.simulator, link).href);
    await expect(theirs.getByTestId("personalize-open")).toContainText("Glow & Co. #1 Medspa");
    await expect(theirs.getByTestId("vertical-switcher")).toContainText(VERTICALS.medspa.shortLabel);
    await expect(presenter(theirs)).toHaveCount(0);
    await theirs.close();
  });

  test("is not called copied any more once the details change", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page, ROUTES.overview, "roofing");
    const dialog = await openDialog(page);
    await dialog.getByLabel("Business").fill("Ridgeline Roofing");
    await dialog.getByRole("button", { name: "Copy link" }).click();
    await expect(dialog.getByRole("status")).toContainText("Copied.");
    await dialog.getByLabel("City").fill("Duluth");
    await expect(dialog.getByRole("status")).toBeEmpty();
  });

  test("works on any page and leaves the rest of the address alone", async ({ page }) => {
    await page.goto(`${ROUTES.pipeline}?v=auto-body&business=Fender%20Works&utm_source=text#top`);
    await expect(heading(page)).toBeVisible();
    await expect(page).toHaveURL(`${ROUTES.pipeline}?utm_source=text#top`);
    expect((await savedState(page)).verticalId).toBe("auto-body");
    expect((await prospectOf(page)).business).toBe("Fender Works");
  });

  test("never mixes two owners", async ({ page }) => {
    await open(page, "/simulator?business=First+Roofing&contact=Ann&city=Reno", "roofing");
    await open(page, "/simulator?business=Second+Roofing", "roofing");
    expect(await prospectOf(page)).toMatchObject({
      business: "Second Roofing",
      contact: "",
      city: "",
    });
  });

  test("ignores an industry it does not know", async ({ page }) => {
    await open(page, "/roi?v=dentistry");
    await expect(page).toHaveURL(ROUTES.roi);
    await expect(page.getByTestId("vertical-switcher")).toContainText(VERTICALS.roofing.shortLabel);
  });

  test("treats whatever is in it as plain, short text", async ({ page }) => {
    const nasty = `<img src=x onerror="document.title='owned'">{agent}{constructor}${"x".repeat(400)}`;
    await open(page, `/scripts?business=${encodeURIComponent(nasty)}`, "roofing");
    const { business } = await prospectOf(page);
    expect(business.length).toBeLessThanOrEqual(60);
    expect(business).not.toMatch(/[{}]/);
    await expect(page.locator("main img")).toHaveCount(0);
    await expect(page.locator("main")).toContainText(business);
    await expect(page).not.toHaveTitle("owned");
  });

  test("the caller's own bookmark opens the pitch for that owner", async ({ page }) => {
    await page.goto(`${ROUTES.present}?v=injury-law&business=Harmon%20Law&contact=Dee&city=Tulsa`);
    await expect(presenter(page)).toBeVisible();
    await expect(page).toHaveURL(ROUTES.overview);
    await expect(page.locator("main")).toContainText("Harmon Law");
  });

  test("the longest name still fits every page", { tag: "@every-size" }, async ({ page }) => {
    const longest = encodeURIComponent("Christopherson-Montgomery Brothers Heating, Air & Roofing Co");
    for (const route of [ROUTES.overview, ROUTES.inbox, ROUTES.simulator, ROUTES.roi, ROUTES.pricing, ROUTES.scripts]) {
      await open(page, `${route}?business=${longest}`, "roofing");
      expect.soft(await sidewaysScroll(page), route).toBe(0);
    }
  });
});
