import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useStore } from "zustand";
import { defaultFillo } from "@/sdk/FilloProvider";
import { storageFor, useStorage, type DocumentStorage } from "@/storage";
import { createEditorStore, type EditorState, type EditorStore } from "./editorStore";
import { createFillStore, type FillState, type FillStore } from "./fillStore";

export interface EditorStores {
  editor: EditorStore;
  fill: FillStore;
}

export function createEditorStores(storage: DocumentStorage): EditorStores {
  const fill = createFillStore(storage);
  return { editor: createEditorStore(fill, storage), fill };
}

const fallback = new WeakMap<DocumentStorage, EditorStores>();

function standaloneStores(storage: DocumentStorage): EditorStores {
  let stores = fallback.get(storage);
  if (!stores) {
    stores = createEditorStores(storage);
    fallback.set(storage, stores);
  }
  return stores;
}

export function appStores(): EditorStores {
  return standaloneStores(storageFor(defaultFillo().config));
}

const StoresContext = createContext<EditorStores | null>(null);

export function EditorStoresProvider({ children }: { children: ReactNode }) {
  const storage = useStorage();

  const stores = useMemo(() => createEditorStores(storage), [storage]);
  return <StoresContext.Provider value={stores}>{children}</StoresContext.Provider>;
}

export function useEditorStores(): EditorStores {
  const provided = useContext(StoresContext);
  const storage = useStorage();
  return provided ?? standaloneStores(storage);
}

export function useEditorStore<T>(selector: (state: EditorState) => T): T {
  return useStore(useEditorStores().editor, selector);
}

export function useFillStore<T>(selector: (state: FillState) => T): T {
  return useStore(useEditorStores().fill, selector);
}

export function useEditorStoreApi(): EditorStore {
  return useEditorStores().editor;
}

export function useFillStoreApi(): FillStore {
  return useEditorStores().fill;
}
