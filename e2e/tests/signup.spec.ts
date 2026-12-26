import type { Page } from "@playwright/test";
import cs from "../../src/i18n/resources/cs";
import { gotoTab, login } from "../helpers/app";
import { apiGet, apiToken } from "../helpers/api";
import { RACES, USERS, raceName } from "../helpers/data";
import { expect, test } from "../helpers/fixtures";

const detail = cs.races.detail;

type RaceDetailApi = { everyone: { user_id: number; category: string }[] };

const apiEntry = async (club: string, token: string) => {
  const race = await apiGet<RaceDetailApi>(club, token, `/race/${RACES.open}`);
  return race.everyone.find((entry) => entry.user_id === USERS.member.id);
};

// the race list stays in the DOM behind the detail, so scope to the sign-up modal / the detail's rows
const modal = (page: Page) => page.locator("ion-modal.show-modal");

async function chooseCategory(page: Page, category: string) {
  await modal(page).locator("ion-select:has(input[name=category])").click();
  const options = page.locator("ion-alert");
  await options.getByText(category, { exact: true }).click();
  await options.getByRole("button", { name: "OK" }).click();
  await expect(modal(page).locator("ion-select:has(input[name=category])")).toContainText(category);
}

test("member signs up, changes category, signs out", async ({ page, club }) => {
  const token = await apiToken(club, "member");
  await login(page, club, "member");
  await gotoTab(page, "races");
  await page.locator("ion-item").filter({ hasText: raceName("open") }).click();
  await page.waitForURL(`**/tabs/races/${RACES.open}`);
  await expect(page.getByRole("heading", { name: raceName("open") })).toBeVisible();
  const row = page.locator("table.table tbody tr").filter({ hasText: USERS.member.login });

  await test.step("sign up as H21", async () => {
    expect(await apiEntry(club, token), "precondition: not signed up").toBeUndefined();
    await page.locator("ion-item:not([router-link])").filter({ hasText: detail.signInDeadline }).click();
    await expect(modal(page)).toBeVisible();
    await chooseCategory(page, "H21");
    await modal(page).getByRole("button", { name: cs.basic.signIn }).last().click();
    await expect(modal(page)).toHaveCount(0);
    await expect(row).toContainText("H21");
    await expect.poll(async () => (await apiEntry(club, token))?.category).toBe("H21");
  });

  await test.step("change to D21", async () => {
    await page.locator("ion-item:not([router-link])").filter({ hasText: detail.signInOrUpdate }).click();
    await expect(modal(page)).toBeVisible();
    await chooseCategory(page, "D21");
    await modal(page).getByRole("button", { name: cs.basic.change }).click();
    await expect(modal(page)).toHaveCount(0);
    await expect(row).toContainText("D21");
    await expect.poll(async () => (await apiEntry(club, token))?.category).toBe("D21");
  });

  await test.step("sign out", async () => {
    await page.locator("ion-item:not([router-link])").filter({ hasText: detail.signInOrUpdate }).click();
    await expect(modal(page)).toBeVisible();
    await modal(page).getByRole("button", { name: cs.basic.signOut }).click();
    await expect(modal(page)).toHaveCount(0);
    await expect(row).toHaveCount(0);
    await expect.poll(() => apiEntry(club, token)).toBeUndefined();
  });
});
