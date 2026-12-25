import { expect, startsWith, test, type Page } from "./support/app";
import { csvRows, pdfText } from "./support/files";
import { ACCOUNT, emailFrom, PLENTY } from "./support/world";

/** Without a database the API runs on a sandbox, so anyone can try it in a minute. */

const [ITEM] = PLENTY;
const SANDBOX_KEY = /od_test_\w{4}…/;

const answer = (page: Page) => page.getByRole("region", { name: "The answer in full" });
const step = (page: Page, name: string) =>
  page.getByRole("list", { name: "One order, in six calls" }).getByRole("button", { name: new RegExp(name) });

test("a sandbox key takes one click, stays in this browser, and goes when it is told to", async ({ desk, page }) => {
  await desk.go("/connections");
  await desk.main.getByRole("button", { name: "Get a sandbox key" }).click();
  await expect(desk.main).toContainText(SANDBOX_KEY);
  await page.reload();
  await expect(desk.main).toContainText(SANDBOX_KEY);
  await desk.main.getByRole("button", { name: "Remove key" }).click();
  await expect(desk.main.getByRole("button", { name: "Get a sandbox key" })).toBeVisible();
  await desk.toast("Key removed from this browser").getByRole("button", { name: "Put it back" }).click();
  await expect(desk.main).toContainText(SANDBOX_KEY);
});

test("one order goes from the email to the ERP file in six calls, and both files are real", async ({ desk, page }) => {
  await desk.go("/connections");
  await desk.main.getByRole("button", { name: "Run all six" }).click();
  await expect(desk.main.getByRole("status").filter({ hasText: "All six went well" })).toBeVisible({ timeout: 30_000 });
  await expect(step(page, "20[01] in")).toHaveCount(6);

  const save = () => desk.save(() => desk.main.getByRole("button", { name: "Save the file" }).click());
  await step(page, "Get the ERP file").click();
  const rows = csvRows((await save()).text);
  expect(rows.length).toBeGreaterThan(1);

  await step(page, "Get the PDF").click();
  const pdf = await save();
  const [id] = /Q-\d+/.exec(pdf.name)!;
  expect((await pdfText(pdf.bytes)).text).toContain(id);
  expect(rows.every((row) => Object.values(row).includes(id))).toBe(true);
});

test("a call can be changed, sent from the keyboard and taken along as cURL", async ({ desk, page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await desk.go("/connections");
  const body = desk.main.getByRole("textbox", { name: "Body" });
  const example = await body.inputValue();
  await body.fill(JSON.stringify({ ...JSON.parse(example), text: emailFrom(ACCOUNT, `10 ${ITEM.mpn}`) }));
  await desk.press("mod+enter");
  await expect(answer(page)).toContainText(ITEM.mpn);

  await desk.main.getByRole("button", { name: "Copy as cURL" }).click();
  await expect(desk.main.getByRole("button", { name: startsWith("Copied") })).toBeVisible();
  const command = await page.evaluate(() => navigator.clipboard.readText());
  expect(command).toMatch(/^curl '.*\/api\/v1\/parse'/);
  expect(command).toContain(`10 ${ITEM.mpn}`);
  expect(command, "the key itself stays out of it").not.toContain("od_test_");

  await desk.main.getByRole("button", { name: "Put the example back" }).click();
  await expect(body).toHaveValue(example);
});

test("the reference finds a call by its words, and a wrong id is answered with what to do", async ({
  desk,
  page,
  problems,
}) => {
  problems.allow(/404/);
  await desk.go("/connections");
  await desk.main.getByRole("searchbox", { name: "Find a call" }).fill("read quote");
  await desk.main.getByRole("button", { name: /\/quotes\/\{quoteId\} / }).click();
  await desk.main.getByRole("button", { name: "Try this call" }).click();
  const send = desk.main.getByRole("button", { name: startsWith("Send") });
  await expect(send).toBeFocused();
  await desk.main.getByRole("textbox", { name: "quoteId" }).fill("Q-99999");
  await send.click();
  await expect(desk.main).toContainText("404 Not found");
  await expect(answer(page)).toContainText("not-found");
});

test("each connection opens with what it needs and how to set it up", async ({ desk }) => {
  await desk.go("/connections");
  const database = desk.main.getByRole("button", { name: "Database", exact: true });
  await expect(database).toHaveAccessibleDescription(/Sandbox/);
  await database.click();
  await expect(desk.main).toContainText("npm run db:migrate");
  await desk.main.getByRole("button", { name: "Ask the server for its status" }).click();
  await expect(desk.main.getByRole("heading", { name: "What is connected" })).toBeVisible();
});

test("health and the API description answer without a key, everything else asks for one", async ({ request }) => {
  const health = await request.get("/api/v1/health");
  expect(health.status()).toBe(200);
  const openapi = await (await request.get("/api/v1/openapi.json")).json();
  expect(openapi.openapi).toMatch(/^3\.1/);
  expect(Object.keys(openapi.paths).length).toBeGreaterThan(20);

  const refused = await request.get("/api/v1/quotes");
  expect(refused.status()).toBe(401);
  expect(refused.headers()["content-type"]).toContain("application/problem+json");
  expect(await refused.json()).toMatchObject({ status: 401, code: expect.any(String), detail: expect.any(String) });
});
