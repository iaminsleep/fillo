import { createStore, type StoreApi } from "zustand/vanilla";
import type { SwitchPlan } from "@/sdk/contextValues";
import type { DocumentStorage, FillDraftRecord } from "@/storage";
import { mapStorageError, type StorageError } from "@/storage/errors";
import type { Hand, InkColor } from "../types";

const MAX_HISTORY = 50;

function cloneValues(values: Record<string, string>): Record<string, string> {
  return { ...values };
}

export function withoutContextValues(
  values: Record<string, string>,
  contextFilled: string[],
): Record<string, string> {
  if (contextFilled.length === 0) return values;
  const next = { ...values };
  for (const id of contextFilled) {
    if (id in next) next[id] = "";
  }
  return next;
}

export function pruneFillValues(
  values: Record<string, string>,
  fieldIds: string[],
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const id of fieldIds) next[id] = values[id] ?? "";
  return next;
}

export interface PendingSwitch {
  kind: string;
  id: string;

  label: string | null;
  plan: SwitchPlan;
}

export interface FillState {
  templateId: string | null;
  version: number;
  values: Record<string, string>;

  fontOverride: string;
  colorOverride: InkColor | "template" | string;
  handOverride: Hand | "template";
  focusRequestId: string | null;

  caretRequest: { fieldId: string; position: number } | null;
  lastPersistedAt: number;

  saveFailed: StorageError | null;
  past: Record<string, string>[];
  future: Record<string, string>[];

  contextFilled: string[];

  subjects: Record<string, string>;

  subjectLabels: Record<string, string>;

  pendingSwitch: PendingSwitch | null;

  hydrate: (templateId: string, version: number, fieldIds: string[]) => Promise<void>;
  resync: (version: number, fieldIds: string[]) => void;
  pushHistory: () => void;
  setValue: (fieldId: string, value: string, opts?: { skipHistory?: boolean }) => void;
  removeValue: (fieldId: string) => void;
  setFontOverride: (font: string) => void;
  setColorOverride: (color: InkColor | "template" | string) => void;
  setHandOverride: (hand: Hand | "template") => void;
  clearValues: (fieldIds: string[]) => void;

  applyContext: (values: Record<string, string>) => void;
  setSubject: (kind: string, id: string, label?: string | null) => void;
  setSubjects: (subjects: Record<string, string>) => void;

  switchSubject: (kind: string, id: string, label: string | null, plan: SwitchPlan) => void;

  answerSwitch: (replaceEdited: boolean) => void;

  releaseContext: (fieldIds: string[]) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  requestFocus: (fieldId: string) => void;
  clearFocusRequest: () => void;
  requestCaret: (fieldId: string, position: number) => void;
  clearCaretRequest: () => void;
  persist: () => Promise<void>;
  reset: () => Promise<void>;
}

async function persistDraft(
  storage: DocumentStorage,
  get: () => FillState,
  set: (partial: Partial<FillState>) => void,
) {
  const state = get();
  if (!state.templateId) return;
  const draft: FillDraftRecord = {
    templateId: state.templateId,
    version: state.version,
    values: withoutContextValues(state.values, state.contextFilled),
    fontOverride: state.fontOverride,
    colorOverride: state.colorOverride,
    handOverride: state.handOverride,

    subjects: state.subjects,
    updatedAt: Date.now(),
  };
  try {
    await storage.saveFillDraft(draft);
    set({ lastPersistedAt: Date.now(), saveFailed: null });
  } catch (err) {

    set({ saveFailed: mapStorageError(err) });
    throw err;
  }
}

const DRAFT_INTERVAL_MS = 1000;

function draftWriter(
  storage: DocumentStorage,
  get: () => FillState,
  set: (partial: Partial<FillState>) => void,
) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending = false;
  let field: string | null = null;

  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    pending = false;
  };

  return {

    schedule(fieldId: string) {
      if (field !== null && field !== fieldId) this.write();
      field = fieldId;
      pending = true;
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        if (pending) {
          pending = false;
          persistDraft(storage, get, set).catch(() => {});
        }
      }, DRAFT_INTERVAL_MS);
    },

    write() {
      cancel();
      persistDraft(storage, get, set).catch(() => {});
    },

    async now() {
      cancel();
      field = null;
      await persistDraft(storage, get, set);
    },
  };
}

export type FillStore = StoreApi<FillState>;

export function createFillStore(storage: DocumentStorage): FillStore {
  return createStore<FillState>()((set, get) => {
  const draft = draftWriter(storage, get, set);
  return {
  templateId: null,
  version: 0,
  values: {},
  fontOverride: "template",
  colorOverride: "template",
  handOverride: "template",
  focusRequestId: null,
  caretRequest: null,
  lastPersistedAt: 0,
  saveFailed: null,
  past: [],
  future: [],
  contextFilled: [],
  subjects: {},
  subjectLabels: {},
  pendingSwitch: null,

  hydrate: async (templateId, version, fieldIds) => {
    const stored = await storage.getFillDraft(templateId);
    const values = pruneFillValues(stored?.values ?? {}, fieldIds);
    set({
      templateId,
      version,
      values,
      fontOverride: stored?.fontOverride ?? "template",
      colorOverride: stored?.colorOverride ?? "template",
      handOverride: stored?.handOverride ?? "template",
      focusRequestId: null,
      caretRequest: null,
      past: [],
      future: [],
      contextFilled: [],

      subjects: Object.keys(get().subjects).length > 0 ? get().subjects : (stored?.subjects ?? {}),
      subjectLabels: get().subjectLabels,
    });
    await draft.now();
  },

  resync: (version, fieldIds) => {
    const { values } = get();
    const next = pruneFillValues(values, fieldIds);
    const unchanged =
      Object.keys(next).length === Object.keys(values).length &&
      Object.keys(next).every((id) => values[id] === next[id]);
    if (unchanged) {
      set({ version });
      return;
    }
    set({ version, values: next });
    draft.write();
  },

  pushHistory: () => {
    const { values, past } = get();
    set({
      past: [...past.slice(-MAX_HISTORY + 1), cloneValues(values)],
      future: [],
    });
  },

  setValue: (fieldId, value, opts) => {
    const prev = get().values[fieldId] ?? "";
    if (prev === value) return;
    if (!opts?.skipHistory) get().pushHistory();
    set((s) => ({
      values: { ...s.values, [fieldId]: value },

      contextFilled: s.contextFilled.filter((id) => id !== fieldId),
    }));
    draft.schedule(fieldId);
  },

  applyContext: (values) => {
    const state = get();
    const filled: string[] = [];
    const next = { ...state.values };
    for (const [fieldId, value] of Object.entries(values)) {
      if ((next[fieldId] ?? "") !== "") continue;
      next[fieldId] = value;
      filled.push(fieldId);
    }
    if (filled.length === 0) return;

    set({ values: next, contextFilled: [...state.contextFilled, ...filled] });
    draft.write();
  },

  setSubject: (kind, id, label) => {
    set((s) => {
      const subjectLabels = { ...s.subjectLabels };

      if (label) subjectLabels[kind] = label;
      else delete subjectLabels[kind];
      return { subjects: { ...s.subjects, [kind]: id }, subjectLabels };
    });
    draft.write();
  },

  setSubjects: (subjects) => {

    set({ subjects, subjectLabels: {} });
    draft.write();
  },

  switchSubject: (kind, id, label, plan) => {
    const state = get();
    if (state.subjects[kind] === id) {

      if (state.pendingSwitch?.kind === kind) set({ pendingSwitch: null });
      return;
    }
    if (plan.edited.length > 0) {
      set({ pendingSwitch: { kind, id, label, plan } });
      return;
    }
    get().releaseContext(plan.borrowed);
    get().setSubject(kind, id, label);
  },

  answerSwitch: (replaceEdited) => {
    const pending = get().pendingSwitch;
    if (!pending) return;
    const { borrowed, edited } = pending.plan;
    get().releaseContext(replaceEdited ? [...borrowed, ...edited.map((f) => f.id)] : borrowed);
    get().setSubject(pending.kind, pending.id, pending.label);
    set({ pendingSwitch: null });
  },

  releaseContext: (fieldIds) => {
    const state = get();
    const ids = fieldIds.filter((id) => (state.values[id] ?? "") !== "");
    if (ids.length === 0) return;

    if (ids.some((id) => !state.contextFilled.includes(id))) get().pushHistory();
    const values = { ...state.values };
    for (const id of ids) values[id] = "";
    set({
      values,
      contextFilled: state.contextFilled.filter((id) => !ids.includes(id)),
    });
    draft.write();
  },

  removeValue: (fieldId) => {
    if (!(fieldId in get().values)) return;
    get().pushHistory();
    set((s) => {
      const values = { ...s.values };
      delete values[fieldId];
      return { values };
    });
    draft.write();
  },

  setFontOverride: (font) => {
    set({ fontOverride: font });
    draft.write();
  },

  setColorOverride: (color) => {
    set({ colorOverride: color });
    draft.write();
  },

  setHandOverride: (hand) => {
    set({ handOverride: hand });
    draft.write();
  },

  clearValues: (fieldIds) => {
    get().pushHistory();
    const values: Record<string, string> = {};
    for (const id of fieldIds) values[id] = "";

    set({ values, contextFilled: [], subjects: {}, subjectLabels: {}, pendingSwitch: null });
    draft.write();
  },

  undo: () => {
    const { past, values, future } = get();
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    set({
      past: past.slice(0, -1),
      future: [cloneValues(values), ...future.slice(0, MAX_HISTORY - 1)],
      values: cloneValues(previous),
    });
    draft.write();
  },

  redo: () => {
    const { past, values, future } = get();
    if (future.length === 0) return;
    const next = future[0];
    set({
      future: future.slice(1),
      past: [...past.slice(-MAX_HISTORY + 1), cloneValues(values)],
      values: cloneValues(next),
    });
    draft.write();
  },

  canUndo: () => get().past.length > 0,
  canRedo: () => get().future.length > 0,

  requestFocus: (fieldId) => set({ focusRequestId: fieldId }),
  clearFocusRequest: () => set({ focusRequestId: null }),

  requestCaret: (fieldId, position) => set({ caretRequest: { fieldId, position } }),
  clearCaretRequest: () => set({ caretRequest: null }),

  persist: async () => {
    await draft.now();
  },

  reset: async () => {
    const id = get().templateId;
    if (id) await storage.removeFillDraft(id);
    set({
      templateId: null,
      version: 0,
      values: {},
      subjects: {},
      subjectLabels: {},
      pendingSwitch: null,
      fontOverride: "template",
      colorOverride: "template",
      handOverride: "template",
      focusRequestId: null,
      caretRequest: null,
      lastPersistedAt: 0,
      saveFailed: null,
      past: [],
      future: [],
    });
  },
  };
});
}
