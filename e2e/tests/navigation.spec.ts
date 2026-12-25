import type { Page } from "@playwright/test";
import cs from "../../src/i18n/resources/cs";
import sk from "../../src/i18n/resources/sk";
import { activePage, gotoTab, login } from "../helpers/app";
import { RACES } from "../helpers/data";
import { expect, test } from "../helpers/fixtures";

// the install banner (iPhone only) covers the tab bar
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem("installHintDismissed", "1")));

// title of the page really on top; the URL alone can already point elsewhere
const topTitle = (page: Page) =>
  page.evaluate(() => document.elementFromPoint(innerWidth / 2, 300)?.closest(".ion-page")?.querySelector("ion-title")?.textContent ?? "(none)");
const expectTop = (page: Page, title: string) => expect.poll(() => topTitle(page)).toBe(title);

async function openProfile(page: Page) {
  await gotoTab(page, "settings");
  await activePage(page, cs.settings.selectLanguage).getByText(cs.profile.title, { exact: true }).click();
  await page.waitForURL("**/tabs/settings/profile");
  await expect(page.locator("ion-input[name=city] input").first()).toBeVisible();
  await expectTop(page, cs.profile.title);
}

const visibleBack = (page: Page) => page.locator("ion-back-button:visible").last();

test("a field is saved even when it still has focus", async ({ page, club }) => {
  await login(page, club, "member");
  await openProfile(page);
  await page.locator("ion-input[name=city] input").first().click();
  await page.keyboard.type(`${Date.now()}`.slice(-6));
  // iPhone Safari does not move focus to a tapped button: click without focusing it
  await page.locator("ion-button:visible", { hasText: cs.basic.save }).evaluate((e: HTMLElement) => e.click());
  await expect(page.getByText(cs.profile.profileUpdateSuccess)).toBeVisible();
});

test("back works on the first tap after the sign-up form was open", async ({ page, club }) => {
  await login(page, club, "member");
  await page.getByText("App E2E open").first().click();
  await page.waitForURL(`**/tabs/races/${RACES.open}`);
  await page.locator("ion-item:visible", { hasText: cs.races.detail.signInDeadline }).click();
  const modal = page.locator("ion-modal.show-modal");
  await expect(modal).toBeVisible();
  await modal.locator("ion-back-button").click();
  await expect(modal).toHaveCount(0);
  await visibleBack(page).click();
  await page.waitForURL("**/tabs/races");
  await expectTop(page, cs.races.title);
});

test("browser back never returns a signed-in user to the login page", async ({ page, club }) => {
  await login(page, club, "member");
  await openProfile(page);
  await gotoTab(page, "races");
  await expectTop(page, cs.races.title);
  await page.evaluate(() => history.back());
  await page.waitForURL("**/tabs/settings/profile");
  await expectTop(page, cs.profile.title);
});

test("back does not wait for the network", async ({ page, club }) => {
  await login(page, club, "member");
  await page.goto("/tabs/settings/profile");
  await expect(page.locator("ion-input[name=city] input").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  // from now on no page code can be downloaded
  await page.route("**/assets/**", (route) => route.abort());
  await visibleBack(page).click();
  await expectTop(page, cs.settings.title);
});

test("the back button speaks the language of the app", async ({ page, club, browserName }) => {
  await login(page, club, "member");
  await openProfile(page);
  // Android shows only an arrow; its label is for screen readers
  const native = visibleBack(page).locator("button");
  await expect(native).toHaveAttribute("aria-label", cs.basic.back);
  if (browserName === "webkit") await expect(native).toHaveText(cs.basic.back);
  else await expect(native).toHaveText("");
  expect(sk.basic.back).toBe("Späť");
});

test("swiping from the edge leaves going back to Safari", async ({ page, club, browserName }) => {
  test.skip(browserName !== "webkit", "the iPhone look only");
  await login(page, club, "member");
  await openProfile(page);
  await page.locator("ion-input[name=city] input").first().fill(`${Date.now()}`.slice(-6));
  // Ionic ignores the mouse for 2 s after a touch
  await page.waitForTimeout(2500);
  await page.mouse.move(5, 400);
  await page.mouse.down();
  for (let x = 5; x <= 300; x += 15) await page.mouse.move(x, 400);
  await page.mouse.up();
  await page.waitForTimeout(1000);
  await expect(page.locator("ion-alert")).toHaveCount(0);
  expect(await topTitle(page)).toBe(cs.profile.title);
});
