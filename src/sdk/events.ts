import { createContext, useCallback, useContext, useRef, type MutableRefObject } from "react";
import type { FilloErrorEvent } from "./errors";

export interface FilloEvents {

  onDocumentRendered?(event: {
    blob: Blob;
    templateId: string;
    templateVersion: number;
    documentId: string;

    generatedId: string;
    filename: string;
    values: Record<string, string>;

    subjects: Record<string, string>;
  }): void;

  onTemplateSaved?(event: { templateId: string; version: number }): void;

  onFieldChange?(event: { templateId: string; fieldId: string; value: string }): void;

  onError?(event: FilloErrorEvent): void;
}

const EventsContext = createContext<MutableRefObject<FilloEvents>>({ current: {} });

export function useFilloEventsRef(events: FilloEvents): MutableRefObject<FilloEvents> {
  const ref = useRef(events);
  ref.current = events;
  return ref;
}

export const FilloEventsProvider = EventsContext.Provider;

export function useEmitFilloEvent() {
  const ref = useContext(EventsContext);
  return useCallback(
    <K extends keyof FilloEvents>(
      name: K,
      payload: Parameters<NonNullable<FilloEvents[K]>>[0],
    ): void => {
      const handler = ref.current[name] as ((p: typeof payload) => void) | undefined;
      if (!handler) return;
      try {
        handler(payload);
      } catch (e) {

        console.error(`[fillo] Event handler failed (${String(name)})`, e);
      }
    },
    [ref],
  );
}
