

import { describe, expect, it } from "vitest";
import { STALE_AFTER_DAYS, backupStatus, daysSince } from "./backupAge";

const NOW = new Date("2026-08-31T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

describe("Backup status", () => {
  it("distinguishes never taken from taken and gone stale", () => {

    expect(backupStatus(null, NOW).kind).toBe("never");
    expect(backupStatus(daysAgo(60), NOW).kind).toBe("stale");
    expect(backupStatus(null, NOW).messageKey).not.toBe(backupStatus(daysAgo(60), NOW).messageKey);
  });

  it("stays quiet while the copy is recent", () => {
    expect(backupStatus(daysAgo(0), NOW).kind).toBe("fresh");
    expect(backupStatus(daysAgo(1), NOW).kind).toBe("fresh");
    expect(backupStatus(daysAgo(STALE_AFTER_DAYS - 1), NOW).kind).toBe("fresh");
  });

  it("Warns at the stale threshold", () => {
    expect(backupStatus(daysAgo(STALE_AFTER_DAYS - 1), NOW).kind).toBe("fresh");
    expect(backupStatus(daysAgo(STALE_AFTER_DAYS), NOW).kind).toBe("stale");
  });

  it("Uses today for a same-day backup", () => {
    expect(backupStatus(daysAgo(0), NOW).messageKey).toBe("backup.today");
  });
});

describe("counting days", () => {
  it("counts whole days, so an hour is not a day", () => {
    expect(daysSince(new Date(NOW.getTime() - 3_600_000), NOW)).toBe(0);
    expect(daysSince(daysAgo(1), NOW)).toBe(1);
  });
});
