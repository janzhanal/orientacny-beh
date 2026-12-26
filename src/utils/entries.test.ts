import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EntriesHelper } from "./entries";

const HOUR = 3600 * 1000;
const NOW = Date.parse("2026-06-15T12:00:00Z");
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();
const midnight = (offsetMs: number) => new Date(NOW + offsetMs).setUTCHours(0, 0, 0, 0);

beforeEach(() => {
  vi.useFakeTimers().setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("EntriesHelper with exact deadlines", () => {
  it("is expired when the only deadline passed an hour ago (earlier today)", () => {
    const helper = new EntriesHelper([iso(-HOUR)], [iso(-HOUR)]);
    expect(helper.isExpired()).toBe(true);
    expect(helper.currentEntryIndex()).toBe(0);
    expect(helper.currentEntry()).toBeUndefined();
  });

  it("is open when the deadline is in an hour", () => {
    const helper = new EntriesHelper([iso(HOUR)], [iso(HOUR)]);
    expect(helper.isExpired()).toBe(false);
    expect(helper.currentEntryIndex()).toBe(1);
    expect(helper.currentEntry()).toBe(midnight(HOUR));
  });

  it("is on the second term when the first deadline passed and the second is open", () => {
    const helper = new EntriesHelper([iso(-HOUR), iso(48 * HOUR)], [iso(-HOUR), iso(48 * HOUR)]);
    expect(helper.isExpired()).toBe(false);
    expect(helper.currentEntryIndex()).toBe(2);
    expect(helper.currentEntry()).toBe(midnight(48 * HOUR));
  });

  it("falls back to the deadline's date when there are fewer entries than deadlines", () => {
    const helper = new EntriesHelper([iso(-HOUR)], [iso(-HOUR), iso(48 * HOUR)]);
    expect(helper.currentEntryIndex()).toBe(2);
    expect(helper.currentEntry()).toBe(midnight(48 * HOUR));
  });

  it("ignores malformed deadlines and uses the date-only behaviour when none is valid", () => {
    const helper = new EntriesHelper([iso(-HOUR)], ["not a date"]);
    expect(helper.isExpired()).toBe(false);
    expect(helper.currentEntryIndex()).toBe(1);
    expect(new EntriesHelper([iso(HOUR)], ["not a date", iso(-HOUR)]).isExpired()).toBe(true);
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

  it("never expires when there is no deadline (0), even if deadlines are given", () => {
    expect(new EntriesHelper(["1970-01-01T00:00:00Z"], [iso(-HOUR)]).isExpired()).toBe(false);
  });
});
