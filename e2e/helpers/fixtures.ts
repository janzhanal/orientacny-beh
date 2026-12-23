import { expect, test as base } from "@playwright/test";

export const test = base.extend<{ club: string; prodGuard: void }>({
  club: ["e2e", { option: true }],
  prodGuard: [
    async ({ page }, use) => {
      const prodRequests: string[] = [];
      const pageErrors: string[] = [];
      await page.route("**://members.eob.cz/**", (route) => {
        prodRequests.push(route.request().url());
        return route.abort();
      });
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await use();

      expect(prodRequests, "requests to production (members.eob.cz)").toEqual([]);
      expect(pageErrors, "uncaught page errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
