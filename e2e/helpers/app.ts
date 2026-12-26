import { expect, type Locator, type Page } from "@playwright/test";
import cs from "../../src/i18n/resources/cs";
import { PASSWORD, USERS, type UserKey } from "./data";

export async function login(page: Page, club: string, user: UserKey): Promise<void> {
  const login = USERS[user].login;
  if (login === null) throw new Error(`user "${user}" has no account`);
  await submitLogin(page, club, login, PASSWORD);
  await page.waitForURL("**/tabs/races");
  // the app offers to set up notifications right after login; decline so the page is usable
  const alert = page.locator("ion-alert").filter({ hasText: cs.login.alertSetupNotifyTitle });
  await expect(alert).toBeVisible();
  await alert.getByRole("button", { name: cs.basic.cancel }).click();
  await expect(alert).toBeHidden();
}

// opens the login page with the club chosen and the terms accepted; nothing typed yet
export async function openLogin(page: Page, club: string): Promise<void> {
  await page.goto("/");
  await page.waitForURL("**/login");

  // the e2e clubs are not "release" clubs: show the debug clubs first
  await page.locator("#ellipsis").click();
  await page.getByText(cs.login.showDebugClubs).click();
  await page.keyboard.press("Escape");

  const clubSelect = page.locator("ion-select:has(input[name=clubname])");
  await clubSelect.click();
  await page.locator("ion-alert").getByText(`(${club})`).click();
  await page.locator("ion-alert").getByRole("button", { name: "OK" }).click();

  // click the box itself: the label text contains the terms link
  const terms = page.locator("ion-checkbox");
  await terms.locator(".checkbox-icon").click();
  await expect(terms).toHaveAttribute("aria-checked", "true");
}

export async function submitLogin(page: Page, club: string, login: string, password: string): Promise<void> {
  await openLogin(page, club);
  await page.locator("ion-input input[name=username]").fill(login);
  await page.locator("ion-input input[name=password]").fill(password);
  await page.getByRole("button", { name: cs.login.login }).click();
}

export async function logout(page: Page): Promise<void> {
  await gotoTab(page, "settings");
  await page.getByText(cs.settings.signOut).click();
  const alert = page.locator("ion-alert").filter({ hasText: cs.settings.confirmSignOut });
  await alert.getByRole("button", { name: "OK" }).click();
  await expect(page.locator("ion-input:has(input[name=username])")).toBeVisible();
}

export async function gotoTab(page: Page, tab: "races" | "finances" | "users" | "settings"): Promise<void> {
  await page.locator(`ion-tab-button[tab=${tab}]`).click();
  await page.waitForURL(`**/tabs/${tab}`);
}

// Ionic keeps previous pages in the DOM (hidden): the visible page, optionally the one containing `hasText`
export function activePage(page: Page, hasText?: string | RegExp): Locator {
  const pages = page.locator(".ion-page:not(.ion-page-hidden)");
  return (hasText === undefined ? pages : pages.filter({ hasText })).last();
}
