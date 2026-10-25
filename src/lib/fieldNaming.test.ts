import { describe, expect, it } from "vitest";
import { fieldDisplayName } from "@/lib/fieldNaming";

const NAMING = { field: "item", check: "tick" };

describe("Suggested field names", () => {
  it("Uses nearby PDF text as the default label", () => {
    expect(fieldDisplayName("Last name", "last_name", NAMING)).toBe("Last name");
    expect(fieldDisplayName("  Date  ", "date", NAMING)).toBe("Date");
  });

  it("falls back to the configured labels, keeping the number", () => {
    expect(fieldDisplayName(null, "field_7", NAMING)).toBe("item_7");
    expect(fieldDisplayName("", "field_12", NAMING)).toBe("item_12");
    expect(fieldDisplayName("   ", "check_3", NAMING)).toBe("tick_3");
  });

  it("leaves a real slug alone", () => {

    expect(fieldDisplayName(null, "last_name", NAMING)).toBe("last_name");
    expect(fieldDisplayName(null, "field_extra_7", NAMING)).toBe("field_extra_7");
  });
});
