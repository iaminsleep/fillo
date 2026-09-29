import type { MutableRefObject } from "react";

export interface EditorController {

  save(): Promise<boolean>;

  render(): Promise<Blob | null>;
  values(): Record<string, string>;
  setValues(values: Record<string, string>): void;

  subjects(): Record<string, string>;
  setSubjects(subjects: Record<string, string>): void;
}

export interface FilloHandle extends EditorController {

  ready(): boolean;
}

export function registerEditorController(
  slot: MutableRefObject<EditorController | null>,
  controller: EditorController,
): () => void {
  const previous = slot.current;
  slot.current = controller;
  return () => {
    if (slot.current === controller) slot.current = previous;
  };
}

export function filloHandle(slot: MutableRefObject<EditorController | null>): FilloHandle {
  return {
    ready: () => slot.current !== null,
    save: async () => (slot.current ? slot.current.save() : false),
    render: async () => (slot.current ? slot.current.render() : null),
    values: () => slot.current?.values() ?? {},
    setValues: (values) => slot.current?.setValues(values),
    subjects: () => slot.current?.subjects() ?? {},
    setSubjects: (subjects) => slot.current?.setSubjects(subjects),
  };
}
