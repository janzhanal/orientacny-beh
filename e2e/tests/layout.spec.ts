import cs from "../../src/i18n/resources/cs";
import { activePage, gotoTab, login, openLogin } from "../helpers/app";
import { expect, test } from "../helpers/fixtures";

test("the install banner covers neither the login button nor the tabs", async ({ page, club, browserName }) => {
  test.skip(browserName !== "webkit", "without an install prompt the banner is on iPhone only");
  await openLogin(page, club);
  const banner = page.locator(".install-hint");
  await expect(banner).toBeVisible();
  const top = async () => (await banner.boundingBox())!.y;
  const app = (await page.locator(".app-content").boundingBox())!;
  expect(app.y + app.height).toBeLessThanOrEqual((await top()) + 0.5);
  // a real click fails when something else is on top
  await page.getByRole("button", { name: cs.login.login }).click({ trial: true });

  await login(page, club, "member");
  await expect(banner).toBeVisible();
  const tabs = (await page.locator("ion-tab-bar").boundingBox())!;
  expect(tabs.y + tabs.height).toBeLessThanOrEqual((await top()) + 0.5);
  await gotoTab(page, "settings");
  await page.screenshot({ path: "e2e/test-results/layout-banner.png" });

  await banner.getByRole("button", { name: cs.install.dismiss }).click();
  await expect(banner).toHaveCount(0);
  const size = page.viewportSize()!;
  const after = (await page.locator("ion-tab-bar").boundingBox())!;
  expect(Math.round(after.y + after.height)).toBe(size.height);
});

test("the member list fits a phone", async ({ page, club, browserName }) => {
  await page.addInitScript(() => localStorage.setItem("installHintDismissed", "1"));
  await page.route("**/user/list", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json[0] = { ...json[0], name: "Maxmilián", surname: "Procházková", phone: "+420 777 888 999" };
    await route.fulfill({ response, json });
  });
  await login(page, club, "member");
  await gotoTab(page, "users");
  const list = activePage(page, cs.users.title);
  const phone = list.getByText("+420 777 888 999");
  await expect(phone).toBeVisible();
  const table = (await list.locator("table").boundingBox())!;
  await page.screenshot({ path: `e2e/test-results/layout-users-${browserName}.png` });
  expect(table.x + table.width).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
});
