import { describe, expect, it } from "vitest";
import { themeProperties } from "./theme";

describe("Theme variables", () => {
  it("Returns no overrides without a theme", () => {
    expect(themeProperties(undefined)).toEqual({});
  });

  it("sets the accent under the name the stylesheet uses", () => {
    expect(themeProperties({ scheme: "light", accent: "#ffcc66" })).toMatchObject({
      "--color-primary": "#ffcc66",
      "--color-primary-foreground": "#12161c",
    });
    expect(themeProperties({
      scheme: "light",
      accent: "#88531c",
      accentForeground: "#ffffff",
    })["--color-primary-foreground"]).toBe("#ffffff");
  });

  it("Scales corner radii proportionally", () => {
    const props = themeProperties({ radius: 14 });
    const step = (k: string) => parseFloat(props[k]);

    expect(step("--radius-sm")).toBeLessThan(step("--radius-md"));
    expect(step("--radius-md")).toBeLessThan(step("--radius-lg"));
    expect(step("--radius-lg")).toBeLessThan(step("--radius-xl"));
    expect(step("--radius-lg")).toBe(14);
  });

  it("takes square corners literally", () => {
    const props = themeProperties({ radius: 0 });
    expect(Object.values(props).every((v) => v === "0px")).toBe(true);
  });
});
