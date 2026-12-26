import type { Page } from "@playwright/test";
import cs from "../../src/i18n/resources/cs";
import sk from "../../src/i18n/resources/sk";
import { activePage, gotoTab, login } from "../helpers/app";
import { RACES } from "../helpers/data";
import { expect, test } from "../helpers/fixtures";

// no install banner (iPhone only) here, see layout.spec.ts
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem("installHintDismissed", "1")));

// title of the page really on top; the URL alone can already point elsewhere
const topTitle = (page: Page) =>
  page.evaluate(() => document.elementFromPoint(innerWidth / 2, 300)?.closest(".ion-page")?.querySelector("ion-title")?.textContent ?? "(none)");
const expectTop = (page: Page, title: string) => expect.poll(() => topTitle(page)).toBe(title);

async function openProfile(page: Page) {
  await gotoTab(page, "settings");
  await activePage(page, cs.settings.selectLanguage).getByText(cs.profile.title, { exact: true }).click();
  await page.waitForURL("**/tabs/settings/profile");
  await expect(page.locator("ion-input input[name=city]").first()).toBeVisible();
  await expectTop(page, cs.profile.title);
}

const visibleBack = (page: Page) => page.locator("ion-back-button:visible").last();

test("a field is saved even when it still has focus", async ({ page, club }) => {
  await login(page, club, "member");
  await openProfile(page);
  await page.locator("ion-input input[name=city]").first().click();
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
  await expect(page.locator("ion-input input[name=city]").first()).toBeVisible();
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
  await page.locator("ion-input input[name=city]").first().fill(`${Date.now()}`.slice(-6));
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

// true when a page moved sideways or faded after the action
const isAnimated = (page: Page, action: "browser" | "button") =>
  page.evaluate(async (action) => {
    if (action === "browser") history.back();
    else Array.from(document.querySelectorAll<HTMLElement>("ion-back-button")).filter((e) => e.offsetParent).pop()!.click();
    const start = performance.now();
    let animated = false;
    while (performance.now() - start < 1500) {
      await new Promise(requestAnimationFrame);
      animated ||= document.getAnimations().some((a) => ((a.effect as KeyframeEffect).target as Element | null)?.closest(".ion-page") && (a.effect as KeyframeEffect).getKeyframes().some((k) => "transform" in k));
    }
    return animated;
  }, action);

test("the swipe back of Safari is not followed by a second animation", async ({ page, club, browserName }) => {
  await login(page, club, "member");
  await openProfile(page);
  await page.waitForTimeout(1000);
  expect(await isAnimated(page, "browser")).toBe(browserName !== "webkit");
  await expect(page).toHaveURL(/\/tabs\/settings$/);
  await expectTop(page, cs.settings.title);

  // the app's own back button still animates
  await openProfile(page);
  await page.waitForTimeout(1000);
  expect(await isAnimated(page, "button")).toBe(true);
  await expectTop(page, cs.settings.title);
});

test("edits stay unsaved when saving fails", async ({ page, club }) => {
  await login(page, club, "member");
  await openProfile(page);
  const city = page.locator("ion-input input[name=city]").first();
  const value = `${Date.now()}`.slice(-6);
  await city.fill(value);
  const save = page.locator("ion-button:visible", { hasText: cs.basic.save });
  const error = page.locator("ion-alert").filter({ hasText: cs.profile.profileUpdateError });

  const failing = "**/user/profile";
  await page.route(failing, (route) => (route.request().method() === "POST" ? route.fulfill({ status: 500, json: { message: "test" } }) : route.fallback()));
  await save.click();
  await error.getByRole("button", { name: "OK" }).click();
  await expect(error).toHaveCount(0);

  // leaving warns about the edits, cancelling keeps them
  await visibleBack(page).click();
  const warning = page.locator("ion-alert").filter({ hasText: cs.basic.confirmDiscardChanges });
  await warning.getByRole("button", { name: cs.basic.cancel }).click();
  await expect(warning).toHaveCount(0);
  await expect(city).toHaveValue(value);

  await page.unroute(failing);
  await save.click();
  await expect(page.getByText(cs.profile.profileUpdateSuccess)).toBeVisible();
  await visibleBack(page).click();
  await expectTop(page, cs.settings.title);
});

test("browser back shows the page of the URL after switching tabs", async ({ page, club }) => {
  await login(page, club, "member");
  await gotoTab(page, "users");
  await expectTop(page, cs.users.title);
  await openProfile(page);
  await gotoTab(page, "users");
  await expectTop(page, cs.users.title);
  await page.locator("ion-tab-button[tab=settings]").click();
  await page.waitForURL("**/tabs/settings**");
  await expect.poll(() => topTitle(page)).not.toBe(cs.users.title);

  const titles: Record<string, string> = { "/tabs/races": cs.races.title, "/tabs/users": cs.users.title, "/tabs/settings": cs.settings.title, "/tabs/settings/profile": cs.profile.title };
  // Ionic goes through the history of the current tab first
  for (const path of ["/tabs/settings", "/tabs/settings/profile", "/tabs/settings", "/tabs/users", "/tabs/races"]) {
    await page.evaluate(() => history.back());
    await page.waitForURL(`**${path}`);
    await expectTop(page, titles[path]);
  }
});

test("unsaved edits are guarded when switching tabs and going forward", async ({ page, club }) => {
  await login(page, club, "member");
  await openProfile(page);
  const city = page.locator("ion-input input[name=city]").first();
  const warning = page.locator("ion-alert").filter({ hasText: cs.basic.confirmDiscardChanges });
  const answer = async (name: string) => {
    await warning.getByRole("button", { name }).click();
    await expect(warning).toHaveCount(0);
  };
  const value = `${Date.now()}`.slice(-6);
  await city.fill(value);

  // a cancelled back must not influence the next navigation
  await page.evaluate(() => history.back());
  await answer(cs.basic.cancel);
  await expect(page).toHaveURL(/\/tabs\/settings\/profile$/);
  await page.locator("ion-tab-button[tab=users]").click();
  await answer(cs.basic.cancel);
  await expect(page).toHaveURL(/\/tabs\/settings\/profile$/);
  await expectTop(page, cs.profile.title);
  await expect(city).toHaveValue(value);

  await page.locator("ion-tab-button[tab=users]").click();
  await answer("OK");
  await page.waitForURL("**/tabs/users");
  await expectTop(page, cs.users.title);

  // the edits are gone, so nothing asks any more
  await page.evaluate(() => history.back());
  await expectTop(page, cs.profile.title);
  await expect(city).not.toHaveValue(value);
  await page.evaluate(() => history.back());
  await expectTop(page, cs.settings.title);

  // forward with edits made on an earlier entry
  await page.evaluate(() => history.forward());
  await expectTop(page, cs.profile.title);
  await city.fill(value);
  await page.evaluate(() => history.forward());
  await answer("OK");
  await page.waitForURL("**/tabs/users");
  await expectTop(page, cs.users.title);
});

test("cancelled browser back after a reload keeps the URL of the page", async ({ page, club }) => {
  await login(page, club, "member");
  await openProfile(page);
  await page.reload();
  const city = page.locator("ion-input input[name=city]").first();
  await expect(city).toBeVisible();
  await city.fill(`${Date.now()}`.slice(-6));
  await page.evaluate(() => history.back());
  const warning = page.locator("ion-alert").filter({ hasText: cs.basic.confirmDiscardChanges });
  await warning.getByRole("button", { name: cs.basic.cancel }).click();
  await expect(warning).toHaveCount(0);
  await expect(page).toHaveURL(/\/tabs\/settings\/profile$/);
  await expectTop(page, cs.profile.title);

  // and confirming it leaves
  await page.evaluate(() => history.back());
  await warning.getByRole("button", { name: "OK" }).click();
  await expect(page).toHaveURL(/\/tabs\/settings$/);
  await expectTop(page, cs.settings.title);
});

test("server messages are shown in the language of the app", async ({ page, club }) => {
  await login(page, club, "member");
  await page.goto("/tabs/races/999999");
  await expect(page.getByText(cs.api.messages.raceNotFound)).toBeVisible();
});
