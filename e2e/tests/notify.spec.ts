import type { Locator, Page } from "@playwright/test";
import cs from "../../src/i18n/resources/cs";
import { gotoTab, login } from "../helpers/app";
import { apiGet, apiToken } from "../helpers/api";
import type { UserKey } from "../helpers/data";
import { expect, test } from "../helpers/fixtures";

const n = cs.notify;

type NotifyApi = { send_news: boolean; send_races: boolean; days_before: number; race_event_types?: unknown[] };

// Ionic keeps the settings page in the DOM behind the notify page: scope to the visible one
const notifyPage = (page: Page) => page.locator(".ion-page:not(.ion-page-hidden)").filter({ hasText: n.thisDevice }).last();

async function openNotify(page: Page, club: string, user: UserKey) {
  await login(page, club, user);
  await gotoTab(page, "settings");
  await page.getByText(n.title, { exact: true }).click();
  await page.waitForURL("**/tabs/settings/notify");
  await expect(notifyPage(page).getByRole("heading", { name: n.thisDevice })).toBeVisible();
}

// the toggle whose label is `text` (ion-toggle carries its label as content)
const toggle = (scope: Locator, text: string) => scope.locator("ion-toggle").filter({ hasText: text });

async function setToggle(control: Locator, on: boolean) {
  await expect(control).toBeVisible();
  if ((await control.getAttribute("aria-checked")) !== String(on)) await control.click();
  await expect(control).toHaveAttribute("aria-checked", String(on));
}

test("event type section follows the API", async ({ page, club }) => {
  await openNotify(page, club, "member");
  const scope = notifyPage(page);
  await setToggle(toggle(scope, n.notifyAboutDeadline), true);
  const heading = scope.getByText(n.raceEventType, { exact: true });
  if (club === "e2e") await expect(heading).toBeVisible();
  else await expect(heading).toHaveCount(0);
});

test("changes are saved and persist", async ({ page, club }) => {
  await openNotify(page, club, "member");
  const scope = notifyPage(page);
  await setToggle(toggle(scope, n.notifyAboutNews), true);
  await setToggle(toggle(scope, n.notifyAboutDeadline), true);
  const days = scope.locator("ion-input[name=days_before] input").first();
  await days.fill("5");
  await expect.poll(() => days.inputValue()).toBe("5");

  await scope.locator("ion-buttons[slot=end] ion-button").click();
  await expect(page.getByText(n.notifyUpdateSuccess)).toBeVisible();

  // reload the notify page: the saved values come back from the API
  await page.reload();
  await expect(notifyPage(page).getByRole("heading", { name: n.thisDevice })).toBeVisible();
  const after = notifyPage(page);
  await expect(toggle(after, n.notifyAboutNews)).toHaveAttribute("aria-checked", "true");
  await expect(toggle(after, n.notifyAboutDeadline)).toHaveAttribute("aria-checked", "true");
  await expect(after.locator("ion-input[name=days_before] input").first()).toHaveValue("5");

  const saved = await apiGet<NotifyApi>(club, await apiToken(club, "member"), "/user/notify");
  expect(saved).toMatchObject({ send_news: true, send_races: true, days_before: 5 });
});

test("finance-only switch is enabled for fin", async ({ page, club }) => {
  test.skip(club !== "e2e", "finance policies are covered on the current API only");
  await openNotify(page, club, "fin");
  const finSwitch = toggle(notifyPage(page), n.notifyMemberMinus);
  await expect(finSwitch).toBeVisible();
  await expect(finSwitch).not.toHaveAttribute("aria-disabled", "true");
  await expect(finSwitch).toBeEnabled();
});

test("finance-only switch is absent for member", async ({ page, club }) => {
  test.skip(club !== "e2e", "finance policies are covered on the current API only");
  await openNotify(page, club, "member");
  await expect(toggle(notifyPage(page), n.notifyMemberMinus)).toHaveCount(0);
});
