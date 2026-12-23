import { EntriesHelper } from "./entries";

const iso = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();
const HOUR = 3600 * 1000;

describe("EntriesHelper with exact deadlines", () => {
  it("is expired when the only deadline passed an hour ago (same day)", () => {
    const helper = new EntriesHelper([iso(-HOUR)], [iso(-HOUR)]);
    expect(helper.isExpired()).toBe(true);
    expect(helper.currentEntryIndex()).toBe(0);
    expect(helper.currentEntry()).toBeUndefined();
  });

  it("is open when the deadline is in an hour", () => {
    const helper = new EntriesHelper([iso(HOUR)], [iso(HOUR)]);
    expect(helper.isExpired()).toBe(false);
    expect(helper.currentEntryIndex()).toBe(1);
    expect(typeof helper.currentEntry()).toBe("number");
  });

  it("is on the second term when the first deadline passed and the second is open", () => {
    const helper = new EntriesHelper([iso(-HOUR), iso(48 * HOUR)], [iso(-HOUR), iso(48 * HOUR)]);
    expect(helper.isExpired()).toBe(false);
    expect(helper.currentEntryIndex()).toBe(2);
    expect(helper.currentEntry()).toBe(new Date(iso(48 * HOUR)).setUTCHours(0, 0, 0, 0));
  });
});

describe("EntriesHelper without exact deadlines (older API)", () => {
  it("keeps a date-only entry of today open", () => {
    const helper = new EntriesHelper([iso(-HOUR)]);
    expect(helper.isExpired()).toBe(false);
    expect(helper.currentEntryIndex()).toBe(1);
  });

  it("expires entries before today", () => {
    expect(new EntriesHelper([iso(-48 * HOUR)]).isExpired()).toBe(true);
  });

  it("never expires when there is no deadline (0)", () => {
    expect(new EntriesHelper(["1970-01-01T00:00:00Z"], [iso(-HOUR)]).isExpired()).toBe(false);
  });
});
