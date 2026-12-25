import { expect, test } from "./support/app";

/** Without a database the API runs against a sandbox, so anyone can try it in a minute. */

test("the console gets a sandbox key in one click and runs a real call", async ({ desk, page }) => {
  await desk.go("/connections");
  await page.getByRole("button", { name: /sandbox key/i }).first().click();
  await expect(desk.main).toContainText(/od_/);
  await page.getByRole("button", { name: /^(Send|Run)/ }).first().click();
  await expect(desk.main).toContainText(/\b200\b/, { timeout: 20_000 });
  await expect(page.getByRole("button", { name: /cURL/i }).first()).toBeVisible();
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
