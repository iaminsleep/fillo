import { createStore, type StoreApi } from "zustand/vanilla";
import { fieldDisplayName, type FieldNaming } from "../lib/fieldNaming";
import { fontSizeFromHeight, linePitchFromCandidate } from "../lib/fieldMetrics";
import type { CandidateFilter, FieldCandidate, TemplateField, TemplatePage } from "../types";
import { defaultStyle, GRID_SIZE, HIGH_CONFIDENCE } from "../types";
import type { FillStore } from "./fillStore";
import { canDesign, type FilloAccess } from "@/sdk/access";
import type { DocumentStorage } from "@/storage";

function coarsePointer(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(pointer: coarse)").matches;
}

const MAX_HISTORY = 100;

interface EditorSnapshot {
  pages: TemplatePage[];
  selectedIds: string[];
  candidates: FieldCandidate[];
}

export interface EditorState {
  templateId: string | null;
  documentId: string | null;
  currentVersion: number;
  pages: TemplatePage[];

  selectedIds: string[];

  selectedFieldId: string | null;
  currentPage: number;
  dirty: boolean;
  mode: "design" | "fill";
  tool: "select" | "draw";

  access: FilloAccess;
  snapEnabled: boolean;
  candidates: FieldCandidate[];
  candidateFilter: CandidateFilter;
  past: EditorSnapshot[];
  future: EditorSnapshot[];

  init: (args: {
    templateId: string;
    documentId: string;
    currentVersion: number;
    pages: TemplatePage[];
    access?: FilloAccess;
  }) => void;
  setCurrentPage: (page: number) => void;
  setMode: (mode: "design" | "fill") => void;
  setTool: (tool: "select" | "draw") => void;
  setSnapEnabled: (on: boolean) => void;
  selectField: (id: string | null) => void;

  toggleFieldSelection: (id: string) => void;
  selectFields: (ids: string[]) => void;
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;
  addField: (page: number, field: Omit<TemplateField, "style"> & { style?: TemplateField["style"] }) => void;
  updateField: (fieldId: string, patch: Partial<TemplateField>) => void;

  updateFields: (patches: Record<string, Partial<TemplateField>>) => void;
  deleteField: (fieldId: string) => void;
  deleteFields: (fieldIds: string[]) => void;

  deleteAllFields: () => void;
  duplicateField: (fieldId: string) => void;

  duplicateFields: (fieldIds: string[]) => void;
  setPages: (pages: TemplatePage[]) => void;

  applyDocumentPageEdit: (next: {
    pages: TemplatePage[];
    candidates: FieldCandidate[];
    currentPage: number;
  }) => void;
  markSaved: (version: number) => void;

  saveDraft: () => Promise<number | null>;
  setCandidates: (candidates: FieldCandidate[]) => void;
  setCandidateFilter: (filter: CandidateFilter) => void;
  dismissCandidate: (id: string) => void;
  dismissAllCandidates: () => void;

  acceptCandidate: (id: string, naming: FieldNaming) => void;
  acceptAllCandidates: (naming: FieldNaming) => void;
}

function clonePages(pages: TemplatePage[]): TemplatePage[] {
  return structuredClone(pages);
}

function mergeField(field: TemplateField, patch: Partial<TemplateField>): TemplateField {
  const next = { ...field, ...patch };
  if (patch.type === "multiline") next.multiline = true;
  if (patch.type === "text") next.multiline = patch.multiline ?? false;
  if (patch.style) next.style = { ...field.style, ...patch.style };
  return next;
}

function patchFields(
  pages: TemplatePage[],
  patches: Record<string, Partial<TemplateField>>,
): TemplatePage[] {
  let touched = false;
  const next = pages.map((page) => {
    let pageTouched = false;
    const fields = page.fields.map((field) => {
      const patch = patches[field.id];
      if (!patch) return field;
      pageTouched = true;
      return mergeField(field, patch);
    });
    if (!pageTouched) return page;
    touched = true;
    return { ...page, fields };
  });
  return touched ? next : pages;
}

function snapshot(state: EditorState): EditorSnapshot {
  return {
    pages: clonePages(state.pages),
    selectedIds: state.selectedIds,
    candidates: structuredClone(state.candidates),
  };
}

function candidateLineHeight(cand: FieldCandidate): number {
  return cand.line_height && cand.line_height > 0 ? cand.line_height : cand.height;
}

function uniqueFieldId(pages: TemplatePage[], base: string): string {
  const existing = new Set(pages.flatMap((p) => p.fields.map((f) => f.id)));
  if (!existing.has(base)) return base;
  let i = 2;
  while (existing.has(`${base}_${i}`)) i += 1;
  return `${base}_${i}`;
}

function selection(ids: string[]): { selectedIds: string[]; selectedFieldId: string | null } {
  return { selectedIds: ids, selectedFieldId: ids.length === 1 ? ids[0] : null };
}

export function snapValue(value: number, enabled: boolean): number {
  if (!enabled) return value;
  return Math.round(value / GRID_SIZE) * GRID_SIZE;
}

export function candidateVisible(c: FieldCandidate, filter: CandidateFilter): boolean {
  if (filter === "high") return c.confidence >= HIGH_CONFIDENCE;
  if (filter === "review") return c.confidence < HIGH_CONFIDENCE;
  return true;
}

export type EditorStore = StoreApi<EditorState>;

export function createEditorStore(fill: FillStore, storage: DocumentStorage): EditorStore {
  return createStore<EditorState>()((set, get) => ({
  templateId: null,
  documentId: null,
  currentVersion: 0,
  pages: [],
  selectedIds: [],
  selectedFieldId: null,
  currentPage: 1,
  dirty: false,
  mode: "design",
  tool: "draw",
  access: "full",
  snapEnabled: true,
  candidates: [],
  candidateFilter: "all",
  past: [],
  future: [],

  init: ({ templateId, documentId, currentVersion, pages, access = "full" }) =>
    set({
      templateId,
      documentId,
      currentVersion,
      pages: clonePages(pages),
      ...selection([]),
      currentPage: 1,
      dirty: false,
      access,

      mode: canDesign(access) ? "design" : "fill",

      tool: canDesign(access) && !coarsePointer() ? "draw" : "select",
      candidates: [],
      candidateFilter: "all",
      past: [],
      future: [],
    }),

  setCurrentPage: (page) => set({ currentPage: page }),

  setMode: (mode) => {
    if (mode === "design" && !canDesign(get().access)) return;
    set({ mode, ...(mode === "fill" ? { tool: "select" as const } : {}) });
  },
  setTool: (tool) => {
    if (tool === "draw" && !canDesign(get().access)) return;
    set({ tool });
  },
  setSnapEnabled: (on) => set({ snapEnabled: on }),
  selectField: (id) => set(selection(id ? [id] : [])),

  toggleFieldSelection: (id) =>
    set((state) =>
      selection(
        state.selectedIds.includes(id)
          ? state.selectedIds.filter((other) => other !== id)
          : [...state.selectedIds, id],
      ),
    ),

  selectFields: (ids) => set(selection(ids)),

  pushHistory: () => {
    const state = get();
    const past = [...state.past, snapshot(state)].slice(-MAX_HISTORY);
    set({ past, future: [] });
  },

  undo: () => {
    const state = get();
    if (state.past.length === 0) return;
    const previous = state.past[state.past.length - 1];
    const past = state.past.slice(0, -1);
    const future = [snapshot(state), ...state.future];
    set({
      past,
      future,
      pages: previous.pages,
      ...selection(previous.selectedIds),
      candidates: previous.candidates,
      dirty: true,
    });
  },

  redo: () => {
    const state = get();
    if (state.future.length === 0) return;
    const next = state.future[0];
    const future = state.future.slice(1);
    const past = [...state.past, snapshot(state)];
    set({
      past,
      future,
      pages: next.pages,
      ...selection(next.selectedIds),
      candidates: next.candidates,
      dirty: true,
    });
  },

  addField: (pageNum, field) => {
    if (!canDesign(get().access)) return;
    get().pushHistory();
    set((state) => {
      const pages = clonePages(state.pages);
      const page = pages.find((p) => p.page === pageNum);
      if (!page) return state;
      const id = uniqueFieldId(pages, field.id);
      const full: TemplateField = {
        ...field,
        id,
        style: field.style ?? defaultStyle(),
        multiline: field.type === "multiline" ? true : field.multiline,
        options: field.options ?? null,
        confidence: field.confidence ?? null,
      };
      page.fields.push(full);
      return { pages, ...selection([id]), dirty: true };
    });
  },

  updateField: (fieldId, patch) => {
    get().updateFields({ [fieldId]: patch });
  },

  updateFields: (patches) => {
    if (!canDesign(get().access)) return;
    set((state) => ({ pages: patchFields(state.pages, patches), dirty: true }));
  },

  deleteField: (fieldId) => {
    get().deleteFields([fieldId]);
  },

  deleteFields: (fieldIds) => {
    if (!canDesign(get().access)) return;
    if (fieldIds.length === 0) return;
    const going = new Set(fieldIds);
    get().pushHistory();
    set((state) => {
      const pages = clonePages(state.pages);
      for (const page of pages) {
        page.fields = page.fields.filter((f) => !going.has(f.id));
      }
      return {
        pages,
        ...selection(state.selectedIds.filter((id) => !going.has(id))),
        dirty: true,
      };
    });
  },

  deleteAllFields: () => {

    get().pushHistory();
    set((state) => ({
      pages: clonePages(state.pages).map((page) => ({ ...page, fields: [] })),
      ...selection([]),
      dirty: true,
    }));
  },

  duplicateField: (fieldId) => {
    get().duplicateFields([fieldId]);
  },

  duplicateFields: (fieldIds) => {
    if (!canDesign(get().access)) return;
    if (fieldIds.length === 0) return;
    get().pushHistory();
    const wanted = new Set(fieldIds);

    const values = fill.getState().values;
    const copied: { from: string; to: string }[] = [];

    set((state) => {
      const pages = clonePages(state.pages);
      for (const page of pages) {

        for (const field of [...page.fields]) {
          if (!wanted.has(field.id)) continue;
          const copy: TemplateField = {
            ...structuredClone(field),
            id: uniqueFieldId(pages, `${field.id}_copy`),
            x: field.x + 10,
            y: field.y + 10,
          };
          page.fields.push(copy);
          copied.push({ from: field.id, to: copy.id });
        }
      }
      if (copied.length === 0) return state;
      return { pages, ...selection(copied.map((c) => c.to)), dirty: true };
    });

    for (const { from, to } of copied) {
      if (values[from] !== undefined) fill.getState().setValue(to, values[from]);
    }
  },

  setPages: (pages) => set({ pages: clonePages(pages), dirty: true }),

  applyDocumentPageEdit: ({ pages, candidates, currentPage }) =>
    !canDesign(get().access)
      ? undefined
      :
    set({
      pages: clonePages(pages),
      candidates,
      currentPage,
      ...selection([]),
      dirty: true,

      past: [],
      future: [],
    }),

  saveDraft: async () => {
    const { templateId, pages } = get();
    if (!templateId) return null;
    const res = await storage.updateTemplateDraft(templateId, pages);
    get().markSaved(get().currentVersion);
    return res.current_version;
  },

  markSaved: (version) => set({ dirty: false, currentVersion: version, past: [], future: [] }),

  setCandidates: (candidates) => {
    get().pushHistory();
    set({ candidates });
  },

  setCandidateFilter: (filter) => set({ candidateFilter: filter }),

  dismissCandidate: (id) => {
    get().pushHistory();
    set((state) => ({ candidates: state.candidates.filter((c) => c.id !== id) }));
  },

  dismissAllCandidates: () => {
    const state = get();
    if (state.candidates.length === 0) return;
    get().pushHistory();
    set({ candidates: [] });
  },

  acceptCandidate: (id, naming) => {
    const state = get();
    const cand = state.candidates.find((c) => c.id === id);
    if (!cand) return;
    get().pushHistory();
    set((s) => {
      const pages = clonePages(s.pages);
      const page = pages.find((p) => p.page === cand.page);
      if (!page) return s;
      const fieldId = uniqueFieldId(pages, cand.suggested_id);
      page.fields.push({
        id: fieldId,
        type: cand.type,
        label: fieldDisplayName(cand.label, cand.suggested_id, naming),
        x: cand.x,
        y: cand.y,
        width: cand.width,
        height: cand.height,
        style: {
          ...defaultStyle(),
          font_size: fontSizeFromHeight(candidateLineHeight(cand)),

          line_height: linePitchFromCandidate(cand.line_pitch),
        },
        required: false,
        multiline: cand.type === "multiline",
        confidence: cand.confidence,
      });
      return {
        pages,
        ...selection([fieldId]),
        candidates: s.candidates.filter((c) => c.id !== id),
        dirty: true,
      };
    });
  },

  acceptAllCandidates: (naming) => {
    const state = get();
    if (state.candidates.length === 0) return;
    get().pushHistory();
    set((s) => {
      const pages = clonePages(s.pages);
      for (const cand of s.candidates) {
        const page = pages.find((p) => p.page === cand.page);
        if (!page) continue;
        const id = uniqueFieldId(pages, cand.suggested_id);
        page.fields.push({
          id,
          type: cand.type,
          label: fieldDisplayName(cand.label, cand.suggested_id, naming),
          x: cand.x,
          y: cand.y,
          width: cand.width,
          height: cand.height,
          style: {
          ...defaultStyle(),
          font_size: fontSizeFromHeight(candidateLineHeight(cand)),

          line_height: linePitchFromCandidate(cand.line_pitch),
        },
          required: false,
          multiline: cand.type === "multiline",
          confidence: cand.confidence,
        });
      }
      return { pages, candidates: [], dirty: true };
    });
  },
}));
}
