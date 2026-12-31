import { expect, test } from "./support/app";

const PAGES = [
  { path: "/", link: "Workbench" },
  { path: "/inbox", link: "Inbox" },
  { path: "/approvals", link: "Approvals" },
  { path: "/quotes", link: "Quotes" },
  { path: "/catalog", link: "Catalog" },
  { path: "/margin-rules", link: "Margin rules" },
  { path: "/reports", link: "Reports" },
  { path: "/roi", link: "ROI" },
  { path: "/connections", link: "Connections" },
];

test("the rail reaches every page and marks where you are", async ({ desk, page }) => {
  await desk.go("/");
  const rail = page.getByRole("navigation", { name: "Main" });
  for (const { path, link } of PAGES) {
    await rail.getByRole("link", { name: new RegExp(`^${link}`) }).click();
    await expect(page).toHaveURL(path);
    await expect(rail.getByRole("link", { name: new RegExp(`^${link}`) })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

for (const { path } of PAGES) {
  test(`${path} opens cold with a heading and a title`, async ({ desk, page }) => {
    await desk.go(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page).toHaveTitle(/OrderDesk Pro/);
  });
}

test("a page opens at its top, and the way back returns to where it was left", async ({ desk, page }) => {
  await desk.go("/catalog");
  const top = () => desk.main.evaluate((main) => Math.round(main.scrollTop));
  await desk.main.evaluate((main) => main.scrollTo(0, 600));
  await expect.poll(top).toBe(600);

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /^ROI/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: /ROI/i })).toBeVisible();
  expect(await top()).toBe(0);

  await page.goBack();
  await expect(page).toHaveURL("/catalog");
  await expect.poll(top).toBe(600);
});

test("an address that does not exist says so and leads back", async ({ desk, page, problems }) => {
  problems.allow(/404/);
  await desk.go("/no-such-page");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(desk.main.getByRole("link").first()).toBeVisible();
});
