import { expect, startsWith, test, type Desk } from "./support/app";

/** Floors decide what the desk stops. Trying one shows what it would do to real orders. */

const floorOf = (desk: Desk, category: string, tier: string) =>
  desk.main.getByRole("spinbutton", { name: new RegExp(`${category}.*${tier}.*floor|floor.*${category}.*${tier}`, "i") });

test("trying a higher floor shows its effect, and only a manager can save it", async ({ desk, page }) => {
  await desk.go("/margin-rules");
  await floorOf(desk, "Circuit breakers", "Contract").fill("29");
  await expect(desk.main).toContainText(/open (order|request)s?/i);
  await expect(page.getByRole("button", { name: "Save floors" })).toHaveCount(0);

  await page.getByRole("button", { name: startsWith("Switch to Dale Brandt") }).click();
  await page.getByRole("button", { name: "Save floors" }).click();
  await page.reload();
  await desk.ready();
  await expect(floorOf(desk, "Circuit breakers", "Contract")).toHaveValue(/^29/);
});

test("a floor above the target is refused in words", async ({ desk }) => {
  await desk.go("/margin-rules");
  await floorOf(desk, "Circuit breakers", "Contract").fill("88");
  await expect(desk.main).toContainText(/target/i);
  await expect(desk.main.getByText(/above|higher|below|lower/i).first()).toBeVisible();
});
