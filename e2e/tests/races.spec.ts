import type { Page } from "@playwright/test";
import cs from "../../src/i18n/resources/cs";
import { activePage, gotoTab, login } from "../helpers/app";
import { RACES, USERS, raceName, type RaceKey } from "../helpers/data";
import { expect, test } from "../helpers/fixtures";

const detail = cs.races.detail;

async function openRace(page: Page, key: RaceKey) {
  await gotoTab(page, "races");
  await page.locator("ion-item").filter({ hasText: raceName(key) }).click();
  await page.waitForURL(`**/tabs/races/${RACES[key]}`);
  await expect(page.getByRole("heading", { name: raceName(key) })).toBeVisible();
}

// the sign-up row of the race detail (the race list stays in the DOM behind it, its rows are links, this one is not)
const signUpControl = (page: Page, text: string) => page.locator("ion-item:not([router-link])").filter({ hasText: text });

// a day `daysFromNow` ahead as the app renders it (Prague, "D. M." plus the year when it is not the current one)
function shownDate(daysFromNow: number): string {
  const parts = (date: Date) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Prague", day: "numeric", month: "numeric", year: "numeric" }).formatToParts(date).map((part) => [part.type, part.value]));
  const day = parts(new Date(Date.now() + daysFromNow * 86400000));
  const year = parts(new Date()).year;
  return `${Number(day.day)}. ${Number(day.month)}.` + (day.year === year ? "" : ` ${day.year}`);
}

test.beforeEach(async ({ page, club }) => {
  await login(page, club, "member");
});

test("race list shows the seeded events", async ({ page }) => {
  for (const key of Object.keys(RACES) as RaceKey[]) {
    await expect(page.getByRole("heading", { name: raceName(key) })).toBeVisible();
  }
});

test("open race detail shows date, deadline and categories", async ({ page, club }) => {
  await openRace(page, "open");
  // the race happens 10 days from today
  await expect(activePage(page, raceName("open"))).toContainText(shownDate(10));

  // the sign-up control shows the deadline (seed: current club in 3 days, legacy club in 5 days) and the term
  const control = signUpControl(page, detail.signInDeadline);
  await expect(control).toContainText(shownDate(club === "e2e" ? 3 : 5));
  await expect(control).toContainText(detail.signInDeadlineNumber.replace("{{number}}", "1"));
  await expect(control).not.toContainText(detail.signInNoDeadline);

  // the sign-up form offers the race categories
  await control.click();
  const modal = page.locator("ion-modal");
  await expect(modal.getByRole("button", { name: cs.basic.signIn })).toBeVisible();
  await modal.locator("ion-select:has(input[name=category])").click();
  const options = page.locator("ion-alert");
  await expect(options.getByText("H21", { exact: true })).toBeVisible();
  await expect(options.getByText("D21", { exact: true })).toBeVisible();
});

test("expired race cannot be signed up", async ({ page }) => {
  await openRace(page, "expired");
  const control = signUpControl(page, detail.alertDeadlineExpiredTitle);
  await expect(control).toBeVisible();
  await expect(signUpControl(page, detail.signInDeadline)).toHaveCount(0);

  // clicking explains instead of opening the sign-up form
  const alert = page.locator("ion-alert").filter({ hasText: detail.alertDeadlineExpiredBody });
  await control.click();
  await expect(alert).toBeVisible();
  await expect(page.locator("ion-modal.show-modal")).toHaveCount(0);
});

test("cancelled race is marked and cannot be signed up", async ({ page }) => {
  await openRace(page, "cancelled");
  await expect(page.getByRole("heading", { name: raceName("cancelled") })).toHaveClass(/line-through/);
  const control = signUpControl(page, detail.alertRaceCancelledTitle);
  await expect(control).toBeVisible();

  const alert = page.locator("ion-alert").filter({ hasText: detail.alertRaceCancelledBody });
  await control.click();
  await expect(alert).toBeVisible();
  await expect(page.locator("ion-modal.show-modal")).toHaveCount(0);
});

test("member sees own entry", async ({ page }) => {
  await openRace(page, "training");
  const own = page.locator("ion-button").filter({ hasText: "H21" }).filter({ hasText: USERS.member.login });
  await expect(own).toBeVisible();
  const everyone = page.locator("table.table tbody tr").filter({ hasText: USERS.member.login });
  await expect(everyone).toContainText("H21");
});
