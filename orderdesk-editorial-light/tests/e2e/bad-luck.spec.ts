import { expect, test, type Page } from "./support/app";

/** What happens when the browser, or what it has kept, lets the app down. */

/** From now on every number fails to be written, on one page or on all of them. Returns how to put it right. */
async function breakNumbers(page: Page, only?: string) {
  await page.evaluate((path) => {
    const { get } = Object.getOwnPropertyDescriptor(Intl.NumberFormat.prototype, "format")!;
    document.documentElement.dataset.broken = "yes";
    Object.defineProperty(Intl.NumberFormat.prototype, "format", {
      configurable: true,
      get() {
        if (document.documentElement.dataset.broken && (!path || location.pathname === path)) throw new Error("broken on purpose");
        return get!.call(this);
      },
    });
  }, only);
  return () => page.evaluate(() => void delete document.documentElement.dataset.broken);
}

const DAMAGED = {
  state: {
    docs: [{ id: "paste-1", title: "x" }],
    work: { "RFQ-2041": {}, "RFQ-2042": null, "paste-1": {} },
    quotes: [{ id: "Q-10432" }],
    views: null,
    brand: { name: 4 },
    personId: "nobody",
  },
  version: 1,
};

test("a page that breaks says so in plain words, with a way on and a way back", async ({ page, desk, problems }) => {
  problems.allow(/broken on purpose/);
  await desk.go("/inbox");
  const repair = await breakNumbers(page, "/roi");
  await page.getByRole("link", { name: "ROI", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "This page could not be shown" })).toBeVisible();
  await repair();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "ROI", level: 1 })).toBeVisible();
});

test("the demo can be reset when everything is broken, but not by one click", async ({ page, desk, problems }) => {
  problems.allow(/broken on purpose/);
  await desk.go("/rfq/RFQ-2041");
  await desk.approve();
  await breakNumbers(page);
  await page.getByRole("link", { name: "Reports", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "This page could not be shown" })).toBeVisible();
  const saved = () => page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("orderdesk")).length);
  await page.getByRole("button", { name: "Reset the demo" }).click();
  await expect(page.getByText("Everything done in this browser is lost for good")).toBeVisible();
  await expect(page.getByRole("button", { name: "Keep everything" })).toBeFocused();
  expect(await saved()).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Reset the demo" }).click();
  await expect(page.getByRole("textbox", { name: "Paste a request" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("orderdesk-pro") ?? "")).not.toContain("Q-1");
});

test("damaged data costs only what is damaged", async ({ page, desk }) => {
  await page.addInitScript((text) => {
    if (self === top && !localStorage.getItem("orderdesk-pro")) localStorage.setItem("orderdesk-pro", text);
  }, JSON.stringify(DAMAGED));
  for (const path of ["/", "/rfq/RFQ-2041", "/inbox", "/quotes", "/approvals", "/reports", "/margin-rules"]) {
    await desk.go(path);
    await expect(desk.main.getByRole("heading").first()).toBeVisible();
  }
});

test("a browser without room says once that work will not be remembered", async ({ page, desk }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await desk.go("/rfq/RFQ-2041");
  const notice = page.getByText("This browser has no room to remember your work", { exact: true });
  await expect(notice).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await desk.approve();
  await expect(notice).toBeHidden();
});

test("the reset dialog lists branding only when somebody changed it", async ({ page, desk }) => {
  await desk.go("/inbox");
  await page.evaluate(() => localStorage.getItem("orderdesk-pro"));
  await desk.go("/rfq/RFQ-2041");
  await desk.approve();
  await page.reload();
  await desk.command("Reset the demo");
  const dialog = desk.dialog("Reset the demo?");
  await expect(dialog.getByText("1 quote approved in this browser")).toBeVisible();
  await expect(dialog.getByText("Changes to the branding on quotes")).toBeHidden();
  await expect(dialog.getByText("The numbers in the ROI calculator")).toBeHidden();
});

test("words typed on the workbench are still there after a reload", async ({ page, desk }) => {
  await desk.go("/");
  await desk.pasteBox.fill("12 ea QO120\nneed by thursday");
  await page.reload();
  await desk.ready();
  await expect(desk.pasteBox).toHaveValue("12 ea QO120\nneed by thursday");
  await page.getByRole("button", { name: "Read this request" }).click();
  await desk.reviewed();
  await desk.go("/");
  await expect(desk.pasteBox).toHaveValue("");
});

test("corrections to a text are not lost by a slip", async ({ page, desk }) => {
  await desk.go("/rfq/RFQ-2041");
  await desk.reviewed();
  await page.getByRole("button", { name: "Edit text" }).click();
  const dialog = desk.dialog("Edit the text");
  const field = dialog.getByRole("textbox", { name: "Text of the request" });
  await field.press("Control+End");
  await field.pressSequentially("\n3 ea QO230");

  await page.mouse.click(5, 5);
  await expect(field).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Keep editing" })).toBeHidden();

  await page.keyboard.press("Escape");
  await expect(dialog.getByText("Throw away your changes?")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Keep editing" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(/3 ea QO230$/);

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await dialog.getByRole("button", { name: "Throw them away" }).click();
  await expect(dialog).toBeHidden();

  // Nothing changed, nothing to ask.
  await page.getByRole("button", { name: "Edit text" }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("files are still made when the network goes after the app has loaded", async ({ page, desk, context, problems }) => {
  problems.allow(/ERR_INTERNET_DISCONNECTED|webpack-hmr/);
  // The last thing that is fetched ahead.
  const fetched = page.waitForResponse(/PublicSans-700\.woff/, { timeout: 30_000 });
  await desk.go("/rfq/RFQ-2041");
  await desk.reviewed();
  await (await fetched).finished();
  await context.setOffline(true);
  await desk.nextStep.click();
  const { name } = await desk.save(() => page.getByRole("button", { name: "Quote PDF" }).click());
  expect(name).toMatch(/\.pdf$/);
  await context.setOffline(false);
});

test("without a network a file that cannot be made says why, and does not send anybody to reload", async ({ page, desk, context, problems }) => {
  problems.allow(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|webpack-hmr|ChunkLoadError|Failed to load/);
  // A slow connection, on which nothing is fetched ahead.
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
  await desk.go("/rfq/RFQ-2041");
  await desk.reviewed();
  await desk.nextStep.click();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Quote PDF" }).click();
  await expect(desk.toast("No connection. Your work is still here; try again when you are back online.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Quote PDF" })).not.toHaveAttribute("aria-busy", "true");
  await context.setOffline(false);
  const { name } = await desk.save(() => page.getByRole("button", { name: "Quote PDF" }).click());
  expect(name).toMatch(/\.pdf$/);
});

test("when what stands around every page breaks, the way back is still there", async ({ page, desk, problems }) => {
  problems.allow(/broken on purpose/);
  await desk.go("/inbox");
  // The list of pages without a rail, which the shell looks through on every page.
  await page.evaluate(() => {
    const { includes } = Array.prototype;
    Array.prototype.includes = function (...args) {
      if (this[0] === "/inbox/run") throw new Error("broken on purpose");
      return includes.apply(this, args);
    };
  });
  await page.getByRole("link", { name: "ROI", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "This page could not be shown" })).toBeVisible();
  await expect(page.locator("aside")).toHaveCount(0);
  // Next's own notice about the error, which only a development server shows.
  await page.evaluate(() => document.querySelectorAll("nextjs-portal").forEach((notice) => notice.remove()));
  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(font).toMatch(/publicSans/i);
  await page.getByRole("button", { name: "Reset the demo" }).click();
  await page.getByRole("button", { name: "Reset the demo" }).click();
  await expect(desk.pasteBox).toBeVisible();
});

test("costs from a price file are still there after a reload, until the demo is reset", async ({ page, desk }) => {
  await desk.go("/catalog/import");
  await page.getByRole("button", { name: /Use the sample/ }).click();
  await expect(page.getByRole("heading", { name: /column/i }).first()).toBeVisible();
  await desk.press("mod+enter");
  const putToUse = page.getByRole("button", { name: /^(Switch to|Update)/ });
  await putToUse.click();
  await expect(putToUse).toHaveText(/^Update/);
  await desk.press("enter");
  await expect(page.getByText("The new costs stay in this browser.")).toBeVisible();

  for (const path of ["/catalog", "/rfq/RFQ-2049", "/inbox", "/approvals", "/"]) await desk.go(path);
  await desk.go("/catalog");
  await expect(desk.main.getByText(/Prices from /)).toBeVisible();

  await desk.command("Reset the demo");
  const dialog = desk.dialog("Reset the demo?");
  await expect(dialog.getByText("The imported price file")).toBeVisible();
  await dialog.getByRole("button", { name: "Reset the demo" }).click();
  await desk.go("/catalog");
  await expect(desk.main.getByText(/Prices from /)).toBeHidden();
});

test("a notice stays off the approve button in a browser without CSS anchors", async ({ page, desk }) => {
  await page.route(/\.css/, async (route) => {
    const answer = await route.fetch();
    const css = (await answer.text()).replaceAll("anchor(--page-foot", "unknown(--page-foot").replaceAll(/@supports not \(anchor-name:[^)]*\)/g, "@supports (display: block)");
    await route.fulfill({ response: answer, body: css });
  });
  await desk.go("/rfq/RFQ-2041");
  await desk.reviewed();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    if (width === 390) await page.getByRole("button", { name: "Order", exact: true }).click();
    await desk.command("Copy the request's text");
    const notice = page.getByRole("list", { name: "Notifications" }).getByRole("listitem").last();
    await expect(notice).toBeVisible();
    const [shown, button] = [await notice.boundingBox(), await desk.nextStep.boundingBox()];
    expect(shown!.y + shown!.height, `at ${width}`).toBeLessThanOrEqual(button!.y);
  }
});
