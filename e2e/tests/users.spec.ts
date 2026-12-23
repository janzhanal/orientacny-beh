import cs from "../../src/i18n/resources/cs";
import { activePage, gotoTab, login } from "../helpers/app";
import { apiGet, apiToken } from "../helpers/api";
import { expect, test } from "../helpers/fixtures";


test("manager opens the users list and a member detail", async ({ page, club }) => {
  await login(page, club, "manager");
  await gotoTab(page, "users");
  const row = activePage(page, cs.users.title).locator("tbody tr").filter({ hasText: "app_member" });
  await expect(row).toBeVisible();
  await row.click();
  await page.waitForURL(/\/tabs\/users\/9601$/);
  await expect(activePage(page, cs.users.detail.title).getByRole("heading", { name: "App app_member" })).toBeVisible();
});

test("member edits own profile", async ({ page, club }) => {
  await login(page, club, "member");
  await gotoTab(page, "settings");
  await page.getByText(cs.profile.title, { exact: true }).click();
  await page.waitForURL("**/tabs/settings/profile");
  const scope = activePage(page, cs.profile.phone);
  const phone = scope.locator("ion-input[name=phone] input").first();
  const value = `${Date.now()}`.slice(-9);
  await phone.fill(value);
  await expect.poll(() => phone.inputValue()).toBe(value);
  await scope.locator("ion-buttons[slot=end] ion-button").click();
  await expect(page.getByText(cs.profile.profileUpdateSuccess)).toBeVisible();

  await page.reload();
  const after = activePage(page, cs.profile.phone);
  await expect(after.locator("ion-input[name=phone] input").first()).toHaveValue(value);
  const saved = await apiGet<{ phone: string }>(club, await apiToken(club, "member"), "/user/profile");
  expect(saved.phone).toBe(value);
});
