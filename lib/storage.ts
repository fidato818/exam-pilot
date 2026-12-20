import { AppSettings, NotificationEntry, PomodoroLog, StudySession, SubjectItem } from "./types";

const DB_NAME = "exampilot_db";
const DB_VERSION = 1;

export const DEFAULT_SETTINGS: AppSettings = {
  lang: "roman",
  darkMode: false,
  weekdayHours: 4,
  weekendHours: 6,
  sessionMinutes: 60,
  daysOff: [0],
  morningTime: "08:00",
  eveningTime: "20:00",
  revisionDaysBeforeExam: 2,
  pomodoroFocusMin: 25,
  pomodoroBreakMin: 5,
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("kv")) {
        db.createObjectStore("kv");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction("kv", "readonly");
      const req = tx.objectStore("kv").get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore in restricted environments
  }
}

export interface PersistedState {
  subjects: SubjectItem[];
  sessions: StudySession[];
  settings: AppSettings;
  notifications: NotificationEntry[];
  pomodoroLogs: PomodoroLog[];
  lastTriggeredWindow: string; // YYYY-MM-DD-morning | YYYY-MM-DD-evening
}

const STATE_KEY = "exampilot_state_v1";

export async function loadPersistedState(): Promise<PersistedState | null> {
  return idbGet<PersistedState>(STATE_KEY);
}

export async function savePersistedState(state: PersistedState): Promise<void> {
  await idbSet(STATE_KEY, state);
}

export function createSampleSubjects(baseDate = new Date()): SubjectItem[] {
  const addDays = (d: number) => {
    const copy = new Date(baseDate);
    copy.setDate(copy.getDate() + d);
    return copy.toISOString().slice(0, 10);
  };
  return [
    {
      id: "sub-math",
      name: "Mathematics",
      examDate: addDays(10),
      difficulty: "hard",
      weight: 5,
      topics: ["Calculus Limits", "Integration", "Differential Eq", "Past Paper 1"],
    },
    {
      id: "sub-phy",
      name: "Physics",
      examDate: addDays(14),
      difficulty: "hard",
      weight: 4,
      topics: ["Electromagnetism", "Optics", "Modern Physics", "Numericals"],
    },
    {
      id: "sub-cs",
      name: "Computer Science",
      examDate: addDays(18),
      difficulty: "medium",
      weight: 4,
      topics: ["SQL & Indexing", "OS Scheduling", "Networking", "Mock Test"],
    },
  ];
}