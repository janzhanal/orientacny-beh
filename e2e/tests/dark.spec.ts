import { devices, type Page } from "@playwright/test";
import cs from "../../src/i18n/resources/cs";
import { expect, test } from "../helpers/fixtures";

// WCAG contrast ratio of two CSS rgb()/rgba() colours (alpha ignored)
function contrast(a: string, b: string): number {
  const lum = (c: string) => {
    const [r, g, bl] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
      const s = Number(v) / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

async function openClubSelect(page: Page) {
  await page.goto("/");
  await page.waitForURL("**/login");
  await page.locator("#ellipsis").click();
  await page.getByText(cs.login.showDebugClubs).click();
  await page.keyboard.press("Escape");
  await page.locator("ion-select:has(input[name=clubname])").click();
  const alert = page.locator("ion-alert");
  await expect(alert.locator(".alert-wrapper")).toBeVisible();
  return alert;
}

// the club dialog was unreadable in dark mode on iPhone: light dialog, light text
const { defaultBrowserType: _browser, ...iphone } = devices["iPhone 14"];
for (const [look, device] of [["Android", {}], ["iPhone", iphone]] as const) {
  test.describe(`dark mode, ${look} look`, () => {
    test.use({ ...device, colorScheme: "dark" });

    test("the club dialog is readable", async ({ page, club }) => {
      test.skip(club !== "e2e", "the look does not depend on the club");
      const alert = await openClubSelect(page);
      const background = await alert.locator(".alert-wrapper").evaluate((e) => getComputedStyle(e).backgroundColor);
      const text = await alert.locator(".alert-radio-label").first().evaluate((e) => getComputedStyle(e).color);
      expect(contrast(background, text), `text ${text} on ${background}`).toBeGreaterThanOrEqual(4.5);
    });
  });
}
