import type { Table } from "dexie";

type Details = Record<string, string | number | boolean | null>;

interface StackTrace {
  name: string;
  stack: string | null;
  cause?: StackTrace;
}

interface Session {
  id: string;
  startedAt: string;
  endedAt?: string;
  version: string;
  browser: string;
  locale: string;
  viewport: { width: number; height: number };
}

interface Entry {
  id?: number;
  sessionId: string;
  time: string;
  event: string;
  details?: Details;
  error?: StackTrace;
}

async function createDatabase() {
  const { default: Dexie } = await import("dexie");

  class SessionDatabase extends Dexie {
    sessions!: Table<Session, string>;
    events!: Table<Entry, number>;

    constructor() {
      super("FilloSessionLogs");
      this.version(1).stores({ sessions: "id, startedAt", events: "++id, sessionId" });
    }
  }

  return new SessionDatabase();
}

type Database = Awaited<ReturnType<typeof createDatabase>>;
let databasePromise: Promise<Database> | undefined;
const openDatabase = () => (databasePromise ??= createDatabase());

const preferenceKey = "fillo.enableLogs";
const activeKey = "fillo.activeLogSession";
const closedPrefix = "fillo.closedLogSession.";
const retention = 14 * 24 * 60 * 60 * 1000;
const cutoff = () => new Date(Date.now() - retention).toISOString();
const listeners = new Set<() => void>();
const changes = new Map<string, { event: string; details: Details; time: string }>();
let changeTimer: ReturnType<typeof setTimeout> | undefined;
let pending: Promise<void> = Promise.resolve();
let active: Session | undefined;
let version: string;
let initialized = false;
let enabled = true;
let available = true;

export const logsEnabled = () => enabled;
export const logsAvailable = () => available;
export const isRecording = () => Boolean(active && available);

export function subscribeLogs(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function notify() {
  for (const listener of listeners) listener();
}

function persist(operation: (database: Database) => Promise<unknown>) {
  pending = pending.then(async () => {
    if (!available) return;
    try {
      await operation(await openDatabase());
    } catch {
      available = false;
      notify();
    }
  });
}

async function pruneExpiredLogs(database: Database) {
  await database.transaction("rw", database.sessions, database.events, async () => {
    const expired = await database.sessions.where("startedAt").below(cutoff()).primaryKeys();
    if (!expired.length) return;
    await database.events.where("sessionId").anyOf(expired).delete();
    await database.sessions.bulkDelete(expired);
  });
}

function append(event: string, details?: Details, error?: StackTrace, time = new Date().toISOString()) {
  if (!active || !available) return;
  const entry: Entry = { sessionId: active.id, time, event, details, error };
  persist((database) => database.events.add(entry));
}

export function flushLogChanges() {
  clearTimeout(changeTimer);
  for (const { event, details, time } of changes.values()) append(event, details, undefined, time);
  changes.clear();
}

export function logChange(event: string, key: string, details: Details) {
  if (!isRecording()) return;
  const changeKey = `${event}:${key}`;
  changes.delete(changeKey);
  changes.set(changeKey, { event, details, time: new Date().toISOString() });
  clearTimeout(changeTimer);
  changeTimer = setTimeout(flushLogChanges, 300);
}

export function logEvent(event: string, details?: Details) {
  if (!isRecording()) return;
  flushLogChanges();
  append(event, details);
}

function cleanFrames(stack: string) {
  const frames = stack.split("\n").filter((line) => /^\s+at\s|^[^@\s]*@\S/.test(line));
  return frames.map((line) => line.replace(/(?:blob:|file:|https?:)[^\s)]+/g, (location) => {
    const [, address, position = ""] = /^(.*?)(:\d+(?::\d+)?)?$/.exec(location) ?? [];
    try {
      const url = new URL(address);
      if (url.protocol === "blob:") return "<blob>" + position;
      if (url.origin === window.location.origin) {
        return (/\.[cm]?[jt]sx?$/i.test(url.pathname) ? url.pathname : "<app>") + position;
      }
    } catch {}
    return "<external>" + position;
  })).join("\n") || null;
}

function describeError(error: unknown, seen = new Set<Error>()): StackTrace {
  if (!(error instanceof Error)) return { name: "NonErrorThrown", stack: null };
  seen.add(error);
  return {
    name: /^[\w.-]{1,64}$/.test(error.name) ? error.name : "Error",
    stack: typeof error.stack === "string" ? cleanFrames(error.stack) : null,
    cause: error.cause instanceof Error && !seen.has(error.cause) && seen.size < 8
      ? describeError(error.cause, seen) : undefined,
  };
}

export function logError(event: string, error: unknown, details?: Details, componentStack?: string) {
  if (!isRecording()) return;
  flushLogChanges();
  const trace = describeError(error);
  if (componentStack) {
    const frames = cleanFrames(componentStack);
    if (frames) trace.stack = [trace.stack, frames].filter(Boolean).join("\n");
  }
  append(event, details, trace);
}

function start(resume: boolean) {
  if (active) return;
  const now = new Date().toISOString();
  let id: string | null = null;
  let startedAt: string | null = null;
  try {
    if (resume) {
      id = sessionStorage.getItem(activeKey);
      startedAt = sessionStorage.getItem(activeKey + ".startedAt");
    }
  } catch {}
  const continued = Boolean(id && startedAt && Date.parse(startedAt) >= Date.now() - retention);
  const session: Session = {
    id: continued && id ? id : crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    startedAt: continued && startedAt ? startedAt : now,
    version,
    browser: navigator.userAgent,
    locale: navigator.language,
    viewport: { width: window.innerWidth, height: window.innerHeight },
  };
  active = session;
  try {
    sessionStorage.setItem(activeKey, session.id);
    sessionStorage.setItem(activeKey + ".startedAt", session.startedAt);
  } catch {}
  persist(async (database) => {
    await database.transaction("rw", database.sessions, async () => {
      if (continued) {
        const previous = await database.sessions.get(session.id);
        await database.sessions.put(previous ? { ...previous, endedAt: undefined } : session);
      } else {
        await database.sessions.add(session);
      }
    });
  });
  logEvent(continued ? "session.reload" : "session.start");
}

function end(reason: "disabled" | "pagehide") {
  if (!active) return;
  const { id } = active;
  flushLogChanges();
  active = undefined;
  const endedAt = new Date().toISOString();
  if (reason === "pagehide") {
    try { localStorage.setItem(closedPrefix + id, endedAt); } catch {}
  }
  persist((database) => sealSession(database, id, endedAt, reason));
}

async function sealSession(database: Database, id: string, endedAt: string, reason: "disabled" | "pagehide") {
  await database.transaction("rw", database.sessions, database.events, async () => {
    const session = await database.sessions.get(id);
    if (!session || (session.endedAt && session.endedAt >= endedAt)) return;
    await database.events.add({ sessionId: id, time: endedAt, event: "session.end", details: { reason } });
    await database.sessions.update(id, { endedAt });
  });
  const key = closedPrefix + id;
  try {
    if (localStorage.getItem(key) === endedAt) localStorage.removeItem(key);
  } catch {}
}

async function restoreSessionEnds(database: Database) {
  const ended: [string, string][] = [];
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(closedPrefix)) continue;
      const endedAt = localStorage.getItem(key);
      if (endedAt && Number.isFinite(Date.parse(endedAt))) ended.push([key.slice(closedPrefix.length), endedAt]);
    }
  } catch {}
  for (const [id, endedAt] of ended) await sealSession(database, id, endedAt, "pagehide");
}

function applyPreference(value: boolean) {
  if (enabled === value) return;
  if (!value) end("disabled");
  enabled = value;
  if (value) start(false);
  notify();
}

export function setLogsEnabled(value: boolean) {
  try { localStorage.setItem(preferenceKey, String(value)); } catch {}
  applyPreference(value);
}

export function initializeLogs(appVersion: string) {
  if (initialized) return;
  initialized = true;
  version = appVersion;
  try { enabled = localStorage.getItem(preferenceKey) !== "false"; } catch {}
  persist(restoreSessionEnds);
  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (enabled) start(navigation?.type === "reload");
  persist(pruneExpiredLogs);
  window.addEventListener("error", (event: Event) => {
    if (event instanceof ErrorEvent) {
      logError("window.error", event.error, { line: event.lineno, column: event.colno });
    } else if (event.target instanceof HTMLElement) {
      logEvent("window.resource_error", { element: event.target.tagName.toLowerCase() });
    }
  }, true);
  window.addEventListener("unhandledrejection", (event) => logError("window.unhandled_rejection", event.reason));
  window.addEventListener("storage", (event) => {
    if (event.key === preferenceKey) applyPreference(event.newValue !== "false");
  });
  document.addEventListener("visibilitychange", () => {
    logEvent("session.visibility", { state: document.visibilityState });
  });
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) logEvent("session.suspend");
    else end("pagehide");
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) logEvent("session.resume");
  });
}

export async function listLogSessions() {
  persist(restoreSessionEnds);
  await pending;
  const database = await openDatabase();
  return database.sessions.where("startedAt").aboveOrEqual(cutoff()).reverse().toArray();
}

export async function exportLogSession(sessionId: string) {
  flushLogChanges();
  await pending;
  const database = await openDatabase();
  return database.transaction("r", database.sessions, database.events, async () => {
    const session = await database.sessions.get(sessionId);
    if (!session) throw new Error("Log session not found");
    const rows = await database.events.where("sessionId").equals(sessionId).sortBy("id");
    const events = rows.map(({ sessionId: _, id: __, ...entry }, index) => ({ sequence: index + 1, ...entry }));
    return {
      blob: new Blob([JSON.stringify({ formatVersion: 1, session, events }, null, 2)], { type: "application/json" }),
      filename: `logs_session_${session.startedAt.slice(0, 19).replace("T", "_").replaceAll(":", "-")}_UTC_${session.id.slice(0, 8)}.json`,
    };
  });
}
