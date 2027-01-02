import { openDB, type IDBPDatabase } from "idb";
import type { Alarm, SnoozeSession, WakeEvent } from "../types/alarm";

const DB_NAME = "noctra-db";
const DB_VERSION = 2;
const ALARM_STORE = "alarms";
const SNOOZE_STORE = "snoozeSessions";
const WAKE_STORE = "wakeEvents";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(ALARM_STORE)) {
          const store = db.createObjectStore(ALARM_STORE, { keyPath: "id" });
          store.createIndex("nextTriggerTime", "nextTriggerTime");
          store.createIndex("enabled", "enabled");
        }
        if (!db.objectStoreNames.contains(SNOOZE_STORE)) {
          db.createObjectStore(SNOOZE_STORE, { keyPath: "alarmId" });
        }
        // added in version 2: the history behind the sleep insights
        if (!db.objectStoreNames.contains(WAKE_STORE)) {
          const store = db.createObjectStore(WAKE_STORE, { keyPath: "id" });
          store.createIndex("firedAt", "firedAt");
        }
      },
      blocked() { console.warn("[Noctra IDB] blocked — close other tabs"); },
      blocking() { dbPromise = null; },
      terminated() { dbPromise = null; },
    });
  }
  return dbPromise;
}

export async function dbGetAllAlarms(): Promise<Alarm[]> {
  try {
    const db = await getDB();
    return await db.getAll(ALARM_STORE);
  } catch (e) {
    console.error("[IDB] getAll failed", e);
    return lsFallbackGetAlarms();
  }
}

export async function dbSaveAlarm(alarm: Alarm): Promise<void> {
  try {
    const db = await getDB();
    await db.put(ALARM_STORE, alarm);
    lsFallbackSyncAlarm(alarm);
  } catch (e) {
    console.error("[IDB] save failed", e);
    lsFallbackSyncAlarm(alarm);
  }
}

export async function dbDeleteAlarm(id: string): Promise<void> {
  try {
    const db = await getDB();
    await db.delete(ALARM_STORE, id);
    lsFallbackDeleteAlarm(id);
  } catch (e) {
    console.error("[IDB] delete failed", e);
    lsFallbackDeleteAlarm(id);
  }
}

export async function dbGetSnooze(alarmId: string): Promise<SnoozeSession | undefined> {
  try {
    const db = await getDB();
    return await db.get(SNOOZE_STORE, alarmId);
  } catch { return undefined; }
}

export async function dbSaveSnooze(session: SnoozeSession): Promise<void> {
  try {
    const db = await getDB();
    await db.put(SNOOZE_STORE, session);
  } catch (e) { console.error("[IDB] snooze save failed", e); }
}

export async function dbDeleteSnooze(alarmId: string): Promise<void> {
  try {
    const db = await getDB();
    await db.delete(SNOOZE_STORE, alarmId);
  } catch (e) { console.error("[IDB] snooze delete failed", e); }
}

export async function dbGetAllSnoozeSessions(): Promise<SnoozeSession[]> {
  try {
    const db = await getDB();
    return await db.getAll(SNOOZE_STORE);
  } catch { return []; }
}

// ─── Wake history ────────────────────────────────────────────────────────────

export async function dbSaveWakeEvent(event: WakeEvent): Promise<void> {
  try {
    const db = await getDB();
    await db.put(WAKE_STORE, event);
  } catch (e) { console.error("[IDB] wake event save failed", e); }
}

/** Wake events that started at or after `sinceMs`, oldest first. */
export async function dbGetWakeEvents(sinceMs = 0): Promise<WakeEvent[]> {
  try {
    const db = await getDB();
    const all: WakeEvent[] = await db.getAllFromIndex(WAKE_STORE, "firedAt", IDBKeyRange.lowerBound(sinceMs));
    return all;
  } catch { return []; }
}

// ─── LocalStorage Fallback ───────────────────────────────────────────────────
const LS_KEY = "noctra_alarms_fallback";

function lsFallbackGetAlarms(): Alarm[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Alarm[];
  } catch { return []; }
}

function lsFallbackSyncAlarm(alarm: Alarm): void {
  if (typeof window === "undefined") return;
  try {
    const existing = lsFallbackGetAlarms();
    const idx = existing.findIndex(a => a.id === alarm.id);
    if (idx >= 0) existing[idx] = alarm;
    else existing.push(alarm);
    localStorage.setItem(LS_KEY, JSON.stringify(existing));
  } catch {}
}

function lsFallbackDeleteAlarm(id: string): void {
  if (typeof window === "undefined") return;
  try {
    const existing = lsFallbackGetAlarms().filter(a => a.id !== id);
    localStorage.setItem(LS_KEY, JSON.stringify(existing));
  } catch {}
}
