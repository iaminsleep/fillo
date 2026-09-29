import type { TranslationOverrides } from "@/i18n";
import type { Locale } from "@/i18n";
import type { DocumentStorage } from "@/storage/DocumentStorage";
import { asProvider, type ContextProvider, type ContextSource } from "./context";

export interface FilloOptions {

  storage?: DocumentStorage;

  workspace?: string;

  assetsBaseUrl?: string;

  pdfWorkerSrc?: string;

  speech?: {

    localModelBaseUrl?: string;
  };

  context?: ContextSource;

  locale?: Locale;

  translations?: Partial<Record<Locale, TranslationOverrides>>;
}

const KNOWN_OPTIONS = {
  storage: true,
  workspace: true,
  assetsBaseUrl: true,
  pdfWorkerSrc: true,
  speech: true,
  context: true,
  locale: true,
  translations: true,
} satisfies Record<keyof FilloOptions, true>;

export interface ResolvedConfig {
  storage: DocumentStorage | null;
  workspace: string | null;
  assetsBaseUrl: string;
  pdfWorkerSrc: string;
  speech: {

    localModelBaseUrl: string;
  };
  context: ContextProvider | null;
  locale: Locale | null;
  translations: Partial<Record<Locale, TranslationOverrides>> | null;
}

const DEFAULT_LOCAL_MODEL_BASE = "/speech-model";

export function resolveConfig(options: FilloOptions = {}): ResolvedConfig {
  for (const name of Object.keys(options)) {
    if (!(name in KNOWN_OPTIONS)) {
      console.warn(
        `[fillo] Unknown createFillo option "${name}".`,
      );
    }
  }

  return {
    storage: options.storage ?? null,
    workspace: options.workspace || null,
    assetsBaseUrl: stripTrailingSlash(localAssetUrl(options.assetsBaseUrl ?? "", "assetsBaseUrl")),
    pdfWorkerSrc: localAssetUrl(options.pdfWorkerSrc ?? "", "pdfWorkerSrc"),
    speech: {
      localModelBaseUrl: stripTrailingSlash(localAssetUrl(
        options.speech?.localModelBaseUrl ?? DEFAULT_LOCAL_MODEL_BASE, "speech.localModelBaseUrl",
      )),
    },
    context: options.context ? asProvider(options.context) : null,

    locale: options.locale ?? null,
    translations: options.translations ?? null,
  };
}

function localAssetUrl(value: string, option: string): string {
  const url = value.trim();
  if (!url) return "";
  const hasDocument = typeof document !== "undefined";
  const base = hasDocument ? document.baseURI : "https://fillo.invalid/";
  const origin = hasDocument ? document.location.origin : new URL(base).origin;
  const resolved = new URL(url, base);
  const isHttp = resolved.protocol === "http:" || resolved.protocol === "https:";
  const isLocalBlob = hasDocument && option === "pdfWorkerSrc" && resolved.protocol === "blob:";
  if ((!isHttp && !isLocalBlob) || origin !== resolved.origin || resolved.username || resolved.password ||
    (!hasDocument && /^[a-z][a-z0-9+.-]*:|^[\\/]{2}/i.test(url))) {
    throw new TypeError(`[fillo] ${option} must point to assets on the application's origin.`);
  }
  return url;
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}
