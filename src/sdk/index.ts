

export {
  createFillo,
  type FilloClient,
  type GeneratedDocumentQuery,
  type RenderDocumentOptions,
} from "./fillo";
export { FilloProvider } from "./FilloProvider";
export type { FilloOptions } from "./config";
export type { FilloSetupCheck } from "./checkSetup";
export {
  FilloWorkspace,
  FilloEditor,
  type FilloWorkspaceProps,
  type FilloEditorProps,
} from "./FilloWorkspace";
export type { FilloEvents } from "./events";
export type { FilloErrorCode, FilloErrorEvent, FilloErrorKind } from "./errors";
export type { FilloHandle } from "./controller";
export type { FilloAccess } from "./access";
export type { NavMode } from "@/components/layout/navMode";
export { FILLO_VERSION } from "./version";
export { MissingRequiredFields } from "@/lib/documentErrors";
export {
  SUPPORTED_LOCALES,
  type Dictionary,
  type Locale,
  type TranslationOverrides,
} from "@/i18n";
export type { FilloTheme } from "./theme";
export type {
  ContextEntity,
  ContextField,
  ContextKey,
  ContextKindInfo,
  ContextPage,
  ContextProvider,
  ContextQuery,
  ContextRecord,
  ContextSchema,
  ContextSource,
  EntityKind,
  FieldSource,
} from "./context";

export type {
  DocumentStorage,
  FillDraftRecord,
  GeneratedDocumentRecord,
  Signature,
  CustomFont,
  Snippet,
  VersionPatch,
} from "@/storage/DocumentStorage";

export type {
  DocumentMeta,
  Hand,
  TemplateDocument,
  TemplateField,
  TemplatePage,
  TemplateResponse,
  TemplateSummary,
} from "@/types";
