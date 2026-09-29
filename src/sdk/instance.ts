import { createContext, useCallback, useContext, useMemo, type MutableRefObject } from "react";
import type { EditorController } from "./controller";
import type { FilloAccess } from "./access";
import { subjectsKey } from "./subjects";

export interface FilloInstance {

  root: Document | ShadowRoot;

  controller: MutableRefObject<EditorController | null>;

  access: FilloAccess;

  subjects: Record<string, string>;

  subjectLabels: Record<string, string>;

  embedded: boolean;
}

const standalone: FilloInstance = {
  get root() {
    return document;
  },
  controller: { current: null },
  access: "full",
  subjects: {},
  subjectLabels: {},
  embedded: false,
};

const InstanceContext = createContext<FilloInstance | null>(null);

export const FilloInstanceProvider = InstanceContext.Provider;

export function useNewInstance(
  root: Document | ShadowRoot | null,
  controller: MutableRefObject<EditorController | null>,
  access: FilloAccess,
  subjects: Record<string, string> = {},
  subjectLabels: Record<string, string> = {},
): FilloInstance | null {

  const key = `${subjectsKey(subjects)}|${subjectsKey(subjectLabels)}`;
  return useMemo(
    () => (root ? { root, controller, access, subjects, subjectLabels, embedded: true } : null),
    [root, controller, access, key],
  );
}

export function useFilloInstance(): FilloInstance {
  return useContext(InstanceContext) ?? standalone;
}

export function useRootNode(): Document | ShadowRoot {
  return useFilloInstance().root;
}

export function useAccess(): FilloAccess {
  return useFilloInstance().access;
}

export function useIsOurEvent(): (event: Event) => boolean {
  const root = useRootNode();
  return useCallback(
    (event: Event) => {
      if (typeof event.composedPath !== "function") return true;
      const path = event.composedPath();
      return path.length === 0 || path.includes(root);
    },
    [root],
  );
}
