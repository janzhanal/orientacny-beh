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
  await scope.getByRole("button", { name: cs.basic.save }).click();
  await expect(page.getByText(cs.profile.profileUpdateSuccess)).toBeVisible();

  await page.reload();
  const after = activePage(page, cs.profile.phone);
  await expect(after.locator("ion-input[name=phone] input").first()).toHaveValue(value);
  const saved = await apiGet<{ phone: string }>(club, await apiToken(club, "member"), "/user/profile");
  expect(saved.phone).toBe(value);
});

// the member's stored postal code is "602 00" (seed); the app must not re-send unchanged fields
async function openProfile(page: import("@playwright/test").Page, club: string) {
  await login(page, club, "member");
  await gotoTab(page, "settings");
  await page.getByText(cs.profile.title, { exact: true }).click();
  await page.waitForURL("**/tabs/settings/profile");
  return activePage(page, cs.profile.phone);
}

test("saving the profile without changes says nothing changed", async ({ page, club }) => {
  const scope = await openProfile(page, club);
  await expect(scope.locator("ion-input[name=postal_code] input").first()).toHaveValue("602 00");
  await scope.getByRole("button", { name: cs.basic.save }).click();
  await expect(page.getByText(cs.profile.noChanges)).toBeVisible();
  await expect(page.locator("ion-alert")).toHaveCount(0);
});

test("an invalid postal code is reported in Czech, naming the field", async ({ page, club }) => {
  const scope = await openProfile(page, club);
  await scope.locator("ion-input[name=postal_code] input").first().fill("abc");
  await scope.getByRole("button", { name: cs.basic.save }).click();
  const alert = page.locator("ion-alert");
  await expect(alert.locator(".alert-title")).toHaveText(cs.profile.profileUpdateError);
  await expect(alert.locator(".alert-message")).toHaveText(cs.api.invalidValue.replace("{{field}}", cs.profile.postalCode));
  await alert.getByRole("button", { name: cs.basic.ok }).click();
});
