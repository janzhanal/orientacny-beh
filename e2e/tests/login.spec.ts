import cs from "../../src/i18n/resources/cs";
import { login, logout, openLogin, submitLogin } from "../helpers/app";
import { PASSWORD, USERS } from "../helpers/data";
import { expect, test } from "../helpers/fixtures";

test("member logs in with the club chosen in the list and logs out", async ({ page, club }) => {
  await login(page, club, "member");
  await expect(page).toHaveURL(/\/tabs\/races$/);
  await expect(page.locator("ion-tab-bar")).toBeVisible();

  await logout(page);
  await expect(page.locator("ion-input:has(input[name=username])")).toBeVisible();
});

test("wrong password shows an error and stays on login", async ({ page, club }) => {
  const loginResponse = page.waitForResponse((response) => response.url().endsWith(`/${club}/system/login`) && response.request().method() === "POST");
  await submitLogin(page, club, USERS.member.login, "wrong");

  // the API rejected the credentials (not a client-side "fill in the password" complaint)
  expect((await loginResponse).ok()).toBe(false);
  const alert = page.locator("ion-alert").filter({ hasText: cs.login.alertLoginError });
  await expect(alert).toBeVisible();
  await expect(page).not.toHaveURL(/\/tabs\/races$/);
  await expect(page.locator("ion-input:has(input[name=username])")).toBeVisible();
});

test("filling the credentials and pressing Enter logs in", async ({ page, club }) => {
  // no waiting on the form value: the password must be read right after it is entered (it used to be read as "")
  await openLogin(page, club);
  await page.locator("ion-input input[name=username]").fill(USERS.member.login);
  const password = page.locator("ion-input input[name=password]").first();
  await password.fill(PASSWORD);
  await password.press("Enter");
  await page.waitForURL("**/tabs/races");
});
