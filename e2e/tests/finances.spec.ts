import type { Page } from "@playwright/test";
import cs from "../../src/i18n/resources/cs";
import { activePage, gotoTab, login } from "../helpers/app";
import { apiGet, apiToken } from "../helpers/api";
import { expect, test } from "../helpers/fixtures";

const policiesResponse = (page: Page) => page.waitForResponse((response) => /\/user\/policies$/.test(response.url()));

test("member sees own payments and opens one", async ({ page, club, oldApi }) => {
  test.skip(club !== "e2e" || oldApi, "finances are covered on the current API only");
  await login(page, club, "member");
  await gotoTab(page, "finances");
  const scope = activePage(page, cs.finances.history);
  const rows = scope.locator("tbody tr");
  await expect(rows).toHaveCount(3);
  for (const amount of ["-100", "-200", "300"]) {
    await expect(scope.locator("tbody td").getByText(amount, { exact: true })).toBeVisible();
  }
  // somebody else's payment is not listed
  await expect(scope.getByText("-50", { exact: true })).toHaveCount(0);

  await rows.filter({ has: page.locator("td", { hasText: /^300$/ }) }).click();
  await page.waitForURL(/\/tabs\/finances\/9803$/);
  const detail = activePage(page, cs.finances.detail.note);
  await expect(detail.getByText("300", { exact: true })).toBeVisible();
  await expect(detail.getByText("App E2E note", { exact: true })).toBeVisible();
});

test("finances tab shown on e2e", async ({ page, club, oldApi }) => {
  test.skip(club !== "e2e" || oldApi, "needs the current API");
  // the tab is on before the policies arrive: assert only after they did
  const policies = policiesResponse(page);
  await login(page, club, "member");
  expect((await (await policies).json()).finances_enabled).toBe(true);
  await expect(page.locator("ion-tab-button[tab=finances]")).toBeVisible();
});

test("finances tab stays when the API does not send finances_enabled", async ({ page, club, oldApi }) => {
  test.skip(!oldApi, "needs the simulated older API");
  const policies = policiesResponse(page);
  await login(page, club, "member");
  expect(await (await policies).json()).not.toHaveProperty("finances_enabled");
  await expect(page.locator("ion-tab-button[tab=users]")).toBeVisible();
  await expect(page.locator("ion-tab-button[tab=finances]")).toBeVisible();
});

test("finances tab hidden when the club has finances off", async ({ page, oldApi }) => {
  test.skip(oldApi, "needs the current API");
  const apiPolicies = await apiGet<Record<string, unknown>>("e2enofin", await apiToken("e2enofin", "member"), "/user/policies");
  test.skip(!("finances_enabled" in apiPolicies), "API without finances_enabled");

  const policies = policiesResponse(page);
  await login(page, "e2enofin", "member");
  expect((await (await policies).json()).finances_enabled).toBe(false);
  await expect(page.locator("ion-tab-button[tab=users]")).toBeVisible();
  await expect(page.locator("ion-tab-button[tab=finances]")).toHaveCount(0);
});
