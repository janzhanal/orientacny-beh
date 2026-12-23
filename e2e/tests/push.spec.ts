import cs from "../../src/i18n/resources/cs";
import { gotoTab, login } from "../helpers/app";
import { expect, test } from "../helpers/fixtures";

const n = cs.notify;

test.skip(({ club }) => club !== "e2e", "push toggle is covered once");

test("turning on push without Firebase shows the not-configured message", async ({ page, club }) => {
  await login(page, club, "member");
  await gotoTab(page, "settings");
  await page.getByText(n.title, { exact: true }).click();
  await page.waitForURL("**/tabs/settings/notify");
  const scope = page.locator(".ion-page:not(.ion-page-hidden)").filter({ hasText: n.thisDevice }).last();
  const toggle = scope.locator("ion-toggle").filter({ hasText: n.receiveOnThisDevice });
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(page.getByText(n.webNotConfigured)).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
});
