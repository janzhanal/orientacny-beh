import cs from "../../src/i18n/resources/cs";
import { gotoTab, login } from "../helpers/app";
import { apiGet, apiToken } from "../helpers/api";
import { expect, test } from "../helpers/fixtures";

const active = (page: import("@playwright/test").Page) => page.locator(".ion-page:not(.ion-page-hidden)");

test("manager opens the users list and a member detail", async ({ page, club }) => {
  await login(page, club, "manager");
  await gotoTab(page, "users");
  const row = active(page).locator("tbody tr").filter({ hasText: "app_member" });
  await expect(row).toBeVisible();
  await row.click();
  await page.waitForURL(/\/tabs\/users\/9601$/);
  await expect(active(page).getByText("app_member").first()).toBeVisible();
});

test("member edits own profile", async ({ page, club }) => {
  await login(page, club, "member");
  await gotoTab(page, "settings");
  await page.getByText(cs.profile.title, { exact: true }).click();
  await page.waitForURL("**/tabs/settings/profile");
  const scope = active(page).filter({ has: page.locator("ion-input[name=phone]") }).last();
  const phone = scope.locator("ion-input[name=phone] input").first();
  const value = `${Date.now()}`.slice(-9);
  await phone.fill(value);
  await expect.poll(() => phone.inputValue()).toBe(value);
  await scope.locator("ion-buttons[slot=end] ion-button").click();
  await expect(page.getByText(cs.profile.profileUpdateSuccess)).toBeVisible();

  await page.reload();
  const after = active(page).filter({ has: page.locator("ion-input[name=phone]") }).last();
  await expect(after.locator("ion-input[name=phone] input").first()).toHaveValue(value);
  const saved = await apiGet<{ phone: string }>(club, await apiToken(club, "member"), "/user/profile");
  expect(saved.phone).toBe(value);
});
