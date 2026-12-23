import { expect, test as base } from "@playwright/test";

// fields an older members API does not send (the app must keep working without them)
const NEWER_API_FIELDS = ["entry_deadlines", "finances_enabled"];

const stripNewerFields = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stripNewerFields);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).filter(([key]) => !NEWER_API_FIELDS.includes(key)).map(([key, child]) => [key, stripNewerFields(child)]));
  }
  return value;
};

export const test = base.extend<{ club: string; oldApi: boolean; olderApiShape: void; prodGuard: void }>({
  club: ["e2e", { option: true }],
  // simulate an older API: the real response without the newer fields (date-only deadlines, no finances_enabled)
  oldApi: [false, { option: true }],
  olderApiShape: [
    async ({ context, oldApi }, use) => {
      if (oldApi) {
        await context.route("http://api/**", async (route) => {
          const response = await route.fetch();
          if (!(response.headers()["content-type"] ?? "").includes("json")) return route.fulfill({ response });
          return route.fulfill({ response, json: stripNewerFields(await response.json()) });
        });
      }
      await use();
      await context.unrouteAll({ behavior: "ignoreErrors" });
    },
    { auto: true },
  ],
  prodGuard: [
    async ({ page }, use) => {
      const prodRequests: string[] = [];
      const pageErrors: string[] = [];
      // attempts are reported here; run.sh also makes members.eob.cz unresolvable in the container (service workers, Node)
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
