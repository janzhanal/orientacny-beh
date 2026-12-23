import cs from "../../src/i18n/resources/cs";
import { activePage, gotoTab, login } from "../helpers/app";
import { expect, test } from "../helpers/fixtures";

test.skip(({ club }) => club !== "e2e", "finances are covered on the current API only");

test("member sees own payments and opens one", async ({ page, club }) => {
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
