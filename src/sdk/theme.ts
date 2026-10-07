

import { toTenth } from "@/lib/round";

export interface FilloTheme {

  scheme?: "dark" | "light";

  accent?: string;

  accentForeground?: string;

  fontFamily?: string;

  radius?: number;

  elevation?: "raised" | "flat";
}

export function themeProperties(theme: FilloTheme | undefined): Record<string, string> {
  if (!theme) return {};
  const props: Record<string, string> = {};

  if (theme.accent) {
    props["--color-primary"] = theme.accent;
    props["--color-primary-foreground"] = "#12161c";
  }
  if (theme.accentForeground) props["--color-primary-foreground"] = theme.accentForeground;
  if (theme.fontFamily) props["--font-sans"] = theme.fontFamily;

  if (theme.radius !== undefined) {

    const lg = Math.max(0, theme.radius);
    props["--radius-sm"] = `${toTenth(lg * 0.43)}px`;
    props["--radius-md"] = `${toTenth(lg * 0.71)}px`;
    props["--radius-lg"] = `${toTenth(lg)}px`;
    props["--radius-xl"] = `${toTenth(lg * 1.29)}px`;
  }

  if (theme.elevation === "flat") {

    for (const name of ["popover", "dialog", "panel", "raised", "float"]) {
      props[`--elevation-${name}`] = "0 0 #0000";
    }

    props["--elevation-paper"] = "0 0 0 1px var(--color-border)";
  }

  return props;
}
