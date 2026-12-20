export type LangCode = "en" | "ur" | "roman";
export type Difficulty = "easy" | "medium" | "hard";
export type SlotKind = "morning" | "evening" | "revision";
export type SessionStatus = "pending" | "done" | "missed";

export interface SubjectItem {
  id: string;
  name: string;
  examDate: string; // YYYY-MM-DD
  difficulty: Difficulty;
  weight: number; // 1..5
  topics: string[];
}

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD
  slot: SlotKind;
  subjectId: string;
  subjectName: string;
  topic: string;
  minutes: number;
  status: SessionStatus;
  isRevisionBuffer?: boolean;
}

export interface AppSettings {
  lang: LangCode;
  darkMode: boolean;
  weekdayHours: number;
  weekendHours: number;
  sessionMinutes: number;
  daysOff: number[]; // 0=Sun..6=Sat
  morningTime: string; // HH:mm
  eveningTime: string; // HH:mm
  revisionDaysBeforeExam: number;
  pomodoroFocusMin: number;
  pomodoroBreakMin: number;
}

export interface NotificationEntry {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  kind: "morning" | "evening" | "rebalance" | "system";
}

export interface PomodoroLog {
  id: string;
  date: string;
  subjectName: string;
  minutes: number;
  completedAt: string;
}