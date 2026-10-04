import { useCallback, useEffect, useMemo, useState } from "react";
import { isDevelopment } from "./dev";
import { useFillo } from "./FilloProvider";
import { useReportError } from "./reportError";
import { listProblems, resolveProblems, schemaProblems } from "./validateContext";
import type { ContextEntity, ContextProvider, ContextSchema, EntityKind } from "./context";

const said = new Set<string>();

function warn(problems: string[]): void {
  if (!isDevelopment()) return;
  for (const problem of problems) {
    if (said.has(problem)) continue;
    said.add(problem);
    console.warn(problem);
  }
}

const catalogues = new WeakMap<ContextProvider, Promise<ContextSchema>>();

function catalogue(provider: ContextProvider): Promise<ContextSchema> {
  let pending = catalogues.get(provider);
  if (!pending) {
    pending = provider.schema();
    catalogues.set(provider, pending);
  }
  return pending;
}

export interface HostSchema {
  schema: ContextSchema | null;
  loading: boolean;
  error: string | null;
}

export function useContextSchema(): HostSchema {
  const provider = useFillo().config.context;
  const reportError = useReportError();
  const [schema, setSchema] = useState<ContextSchema | null>(null);
  const [loading, setLoading] = useState(Boolean(provider));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!provider) return;
    let live = true;
    setLoading(true);
    catalogue(provider)
      .then((found) => {
        if (!live) return;
        warn(schemaProblems(found));
        setSchema(found);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!live) return;

        catalogues.delete(provider);
        setError(messageOf(e));
        reportError(e, { kind: "context", code: "context.schema_failed" });
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [provider]);

  return { schema, loading, error };
}

export interface HostRecords {
  items: ContextEntity[];

  hasMore: boolean;
  more: () => void;
  search: string;
  setSearch: (search: string) => void;
  loading: boolean;
  error: string | null;
}

export function useContextRecords(kind: EntityKind | null): HostRecords {
  const provider = useFillo().config.context;
  const reportError = useReportError();
  const [items, setItems] = useState<ContextEntity[]>([]);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [page, setPage] = useState<string | undefined>(undefined);
  const [search, setSearchText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!provider || !kind) return;
    let live = true;
    setLoading(true);
    provider
      .list(kind, { search: search.trim() || undefined, cursor: page })
      .then((answer) => {
        if (!live) return;
        warn(listProblems(kind, answer, page));

        setItems((current) => (page ? [...current, ...answer.items] : answer.items));
        setCursor(answer.cursor);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!live) return;
        setError(messageOf(e));
        reportError(e, { kind: "context", code: "context.failed" });
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [provider, kind, search, page]);

  const setSearch = useCallback((next: string) => {
    setPage(undefined);
    setSearchText(next);
  }, []);

  const more = useCallback(() => setPage(cursor), [cursor]);

  return { items, hasMore: Boolean(cursor), more, search, setSearch, loading, error };
}

export type ResolvedContext = Record<EntityKind, Record<string, string>>;

export interface HostValues {
  values: ResolvedContext;
  loading: boolean;
  error: string | null;
}

const NOTHING: ResolvedContext = {};

export function useContextValues(subjects: Record<EntityKind, string>): HostValues {
  const provider = useFillo().config.context;
  const reportError = useReportError();

  const { schema } = useContextSchema();
  const [values, setValues] = useState<ResolvedContext>(NOTHING);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pairs = useMemo(
    () =>
      Object.entries(subjects)
        .filter(([, id]) => Boolean(id))
        .sort(([a], [b]) => a.localeCompare(b)),
    [subjects],
  );
  const key = pairs.map(([kind, id]) => `${kind}=${id}`).join(";");

  useEffect(() => {
    if (!provider || pairs.length === 0) {
      setValues(NOTHING);
      return;
    }
    let live = true;
    setLoading(true);
    Promise.all(
      pairs.map(async ([kind, id]) => [kind, await provider.resolve(kind, id)] as const),
    )
      .then((resolved) => {
        if (!live) return;
        for (const [kind, values] of resolved) warn(resolveProblems(kind, subjects[kind], values, schema));
        setValues(Object.fromEntries(resolved));
        setError(null);
      })
      .catch((e: unknown) => {
        if (!live) return;
        setError(messageOf(e));
        reportError(e, { kind: "context", code: "context.failed" });
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [provider, key]);

  return { values, loading, error };
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : "";
}
