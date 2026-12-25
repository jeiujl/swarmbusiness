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

test("an address that does not exist says so and leads back", async ({ desk, page, problems }) => {
  problems.allow(/404/);
  await desk.go("/no-such-page");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(desk.main.getByRole("link").first()).toBeVisible();
});
