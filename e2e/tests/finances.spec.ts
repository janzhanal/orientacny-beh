import cs from "../../src/i18n/resources/cs";
import { gotoTab, login } from "../helpers/app";
import { expect, test } from "../helpers/fixtures";

test.skip(({ club }) => club !== "e2e", "finances are covered on the current API only");

test("member sees own payments and opens one", async ({ page, club }) => {
  await login(page, club, "member");
  await gotoTab(page, "finances");
  const scope = page.locator(".ion-page:not(.ion-page-hidden)");
  const rows = scope.locator("tbody tr");
  await expect(rows).toHaveCount(3);
  for (const amount of ["-100", "-200", "300"]) {
    await expect(scope.locator("tbody td").getByText(amount, { exact: true })).toBeVisible();
  }
  // somebody else's payment is not listed
  await expect(scope.getByText("-50", { exact: true })).toHaveCount(0);

  await rows.filter({ hasText: /300/ }).click();
  await page.waitForURL(/\/tabs\/finances\/9803$/);
  const detail = page.locator(".ion-page:not(.ion-page-hidden)").filter({ hasText: cs.finances.detail.note }).last();
  await expect(detail.getByText("App E2E note", { exact: true })).toBeVisible();
});
