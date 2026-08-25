import type { TKey } from "@/i18n";
import type { DocumentStorage } from "@/storage";

export const LAST_BACKUP_KEY = "backup.lastExportedAt.v1";

export const STALE_AFTER_DAYS = 30;

export async function markBackupTaken(storage: DocumentStorage, now: Date = new Date()): Promise<void> {
  await storage.setSetting(LAST_BACKUP_KEY, now.toISOString());
}

export async function loadLastBackup(storage: DocumentStorage): Promise<Date | null> {
  try {
    const raw = await storage.getSetting(LAST_BACKUP_KEY);
    if (!raw) return null;
    const at = new Date(raw);
    return Number.isNaN(at.getTime()) ? null : at;
  } catch {

    return null;
  }
}

export function daysSince(at: Date, now: Date = new Date()): number {
  return Math.floor((now.getTime() - at.getTime()) / 86_400_000);
}

export interface BackupStatus {
  kind: "never" | "fresh" | "stale";
  days: number;

  messageKey: TKey;
}

export function backupStatus(at: Date | null, now: Date = new Date()): BackupStatus {
  if (!at) {
    return { kind: "never", days: Infinity, messageKey: "backup.never" };
  }
  const days = daysSince(at, now);
  if (days >= STALE_AFTER_DAYS) {
    return { kind: "stale", days, messageKey: "backup.stale" };
  }
  if (days === 0) return { kind: "fresh", days, messageKey: "backup.today" };
  return { kind: "fresh", days, messageKey: "backup.daysAgo" };
}
