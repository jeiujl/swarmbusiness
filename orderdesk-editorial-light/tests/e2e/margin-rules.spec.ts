import { CATEGORY_BY_ID, TIER_LABEL } from "@/data/categories";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { floorLabel } from "@/lib/floors";
import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY, priceFor, priceUnderFloor } from "./support/world";

/** Floors decide what the desk stops. Trying one shows what it would do to real orders, saving one does it. */

const [ITEM] = PLENTY;
const CATEGORY = CATEGORY_BY_ID[ITEM.category].label;
const TIER = TIER_LABEL[ACCOUNT.tier];
const { floor, target } = DEFAULT_MARGIN_RULES[ITEM.category];
const FLOOR = floor[ACCOUNT.tier];
const TARGET = floorLabel(target[ACCOUNT.tier]);

const floorOf = (desk: Desk, category = CATEGORY, tier = TIER) =>
  desk.main.getByRole("spinbutton", { name: `${category}, ${tier}, floor` });
const bar = (desk: Desk) => desk.main.getByRole("group", { name: "Changed floors" });

test("trying a floor shows the orders and quotes it would stop, and leads to them", async ({ desk, page }) => {
  await desk.go("/margin-rules");
  // Pipe by the hundred goes out to key accounts just above the floor.
  await floorOf(desk, "Conduit and fittings", "Key account").fill("17");
  const effect = page.getByRole("complementary", { name: "What the floors do" });
  await expect(effect).toContainText("17% instead of 12%");
  const onDesk = effect.getByRole("region", { name: "On open orders" }).getByRole("listitem");
  await expect(onDesk.first()).toBeVisible({ timeout: 20_000 });
  await onDesk.first().getByRole("link").click();
  await expect(page).toHaveURL(/\/rfq\//);

  await page.goBack();
  await expect(floorOf(desk, "Conduit and fittings", "Key account"), "nothing typed is lost").toHaveValue("17%");
});

test("a saved floor holds the next order to it, and only a manager can save one", async ({ desk, page }) => {
  // A price that sits exactly on today's floor.
  const allowed = priceFor(ITEM, 10, ACCOUNT, priceUnderFloor(ITEM, 10)).recommended;
  await desk.paste(emailFrom(ACCOUNT, `10 ${ITEM.mpn} @ ${allowed.toFixed(2)}`));
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));

  await desk.press("g m");
  await expect(page).toHaveURL(/\/margin-rules$/);
  await floorOf(desk).press("ArrowUp");
  await expect(floorOf(desk)).toHaveValue(floorLabel(FLOOR + 0.01));
  await expect(bar(desk).getByRole("button", { name: startsWith("Save") })).toBeHidden();
  await bar(desk).getByRole("button", { name: "Switch to Dale Brandt" }).click();
  await expect(bar(desk).getByRole("button", { name: startsWith("Save floor") })).toBeFocused();
  // Who is at the desk now is said beside what the floor would do, not over it.
  const effect = (await page.getByRole("complementary", { name: "What the floors do" }).boundingBox())!;
  const notice = (await page.getByRole("list", { name: "Notifications" }).getByRole("listitem").first().boundingBox())!;
  expect(notice.x + notice.width).toBeLessThanOrEqual(effect.x);
  await desk.press("mod+enter");
  await expect(desk.toast("1 floor saved")).toBeVisible();

  await desk.press("g w");
  await expect(desk.row(1).getByRole("button", { name: startsWith("Hold at") })).toBeVisible();

  await desk.press("g m");
  await expect(floorOf(desk)).toHaveValue(floorLabel(FLOOR + 0.01));
  await desk.main.getByRole("button", { name: "Reset to defaults" }).click();
  await expect(floorOf(desk)).toHaveValue(floorLabel(FLOOR));
  await desk.press("mod+enter");
  await expect(desk.main.getByRole("button", { name: "Reset to defaults" })).toBeHidden();
  await desk.press("g w");
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
});

test("a floor is taken the way people write it, and what cannot be saved is said in words", async ({ desk }) => {
  const cell = () => floorOf(desk);
  await desk.go("/margin-rules");
  await cell().fill("12,5");
  await cell().press("Enter");
  await expect(cell()).toHaveValue("12.5%");
  await expect(bar(desk)).toContainText("1 floor changed");

  await cell().fill("88");
  await expect(bar(desk)).toContainText(`The target here is ${TARGET}, and a floor cannot be above it.`);
  await cell().fill("a lot");
  await cell().press("Tab");
  await expect(bar(desk)).toContainText("“a lot” is not a number.");
  await bar(desk).getByRole("button", { name: "Go to it" }).click();
  await expect(cell()).toBeFocused();

  await cell().press("Escape");
  await expect(cell()).toHaveValue(floorLabel(FLOOR));
  await expect(bar(desk)).toBeHidden();
});
