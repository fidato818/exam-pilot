import { AppSettings, StudySession, SubjectItem } from "./types";

export function toIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function diffDays(startIso: string, endIso: string): number {
  const s = new Date(`${startIso}T00:00:00`).getTime();
  const e = new Date(`${endIso}T00:00:00`).getTime();
  return Math.round((e - s) / 86_400_000);
}

function difficultyMultiplier(diff: SubjectItem["difficulty"]): number {
  if (diff === "hard") return 1.45;
  if (diff === "medium") return 1.15;
  return 0.9;
}

export function generateSchedule(
  subjects: SubjectItem[],
  settings: AppSettings,
  existingSessions: StudySession[] = [],
  startDate = new Date()
): StudySession[] {
  if (subjects.length === 0) return [];

  const todayIso = toIsoDate(startDate);
  const maxExamIso = subjects.reduce(
    (max, s) => (s.examDate > max ? s.examDate : max),
    todayIso
  );
  const horizonDays = Math.max(1, Math.min(180, diffDays(todayIso, maxExamIso)));

  const doneMap = new Map<string, StudySession>();
  for (const s of existingSessions) {
    if (s.status === "done") {
      doneMap.set(s.id, s);
    }
  }

  // Build topic queues per subject
  const topicCursors = new Map<string, number>();
  for (const sub of subjects) topicCursors.set(sub.id, 0);

  const output: StudySession[] = [];

  for (let offset = 0; offset <= horizonDays; offset++) {
    const d = new Date(startDate);
    d.setDate(d.getDate() + offset);
    const dateIso = toIsoDate(d);
    const dow = d.getDay();

    if (settings.daysOff.includes(dow)) continue;

    const isWeekend = dow === 0 || dow === 6;
    const budgetMinutes = Math.round((isWeekend ? settings.weekendHours : settings.weekdayHours) * 60);
    const slotMinutes = Math.max(25, settings.sessionMinutes);
    const slotCount = Math.max(1, Math.floor(budgetMinutes / slotMinutes));

    // Eligible subjects whose exam hasn't passed yet
    const eligible = subjects
      .filter((s) => diffDays(dateIso, s.examDate) >= 0)
      .sort((a, b) => {
        const daysA = Math.max(1, diffDays(dateIso, a.examDate));
        const daysB = Math.max(1, diffDays(dateIso, b.examDate));
        const scoreA = (a.weight * difficultyMultiplier(a.difficulty)) / Math.sqrt(daysA);
        const scoreB = (b.weight * difficultyMultiplier(b.difficulty)) / Math.sqrt(daysB);
        return scoreB - scoreA;
      });

    if (eligible.length === 0) continue;

    for (let i = 0; i < slotCount; i++) {
      const sub = eligible[i % eligible.length];
      const daysLeft = diffDays(dateIso, sub.examDate);
      const isRevision = daysLeft <= settings.revisionDaysBeforeExam;
      const slot = isRevision ? "revision" : i % 2 === 0 ? "morning" : "evening";

      const topics = sub.topics.length > 0 ? sub.topics : ["Core Concepts", "Practice Set"];
      const cursor = topicCursors.get(sub.id) ?? 0;
      const topic = isRevision
        ? `Final Revision — ${topics[cursor % topics.length]}`
        : topics[cursor % topics.length];
      topicCursors.set(sub.id, cursor + 1);

      const id = `${dateIso}-${slot}-${sub.id}-${i}`;
      const existingDone = doneMap.get(id);

      output.push(
        existingDone ?? {
          id,
          date: dateIso,
          slot,
          subjectId: sub.id,
          subjectName: sub.name,
          topic,
          minutes: slotMinutes,
          status: "pending",
          isRevisionBuffer: isRevision,
        }
      );
    }
  }

  return output;
}

export function rebalanceMissedSessions(
  subjects: SubjectItem[],
  sessions: StudySession[],
  settings: AppSettings
): StudySession[] {
  const todayIso = toIsoDate(new Date());
  const missedTopicsBySubject = new Map<string, string[]>();

  for (const s of sessions) {
    if (s.status === "missed") {
      const arr = missedTopicsBySubject.get(s.subjectId) ?? [];
      arr.push(`Catch-up: ${s.topic}`);
      missedTopicsBySubject.set(s.subjectId, arr);
    }
  }

  const boostedSubjects = subjects.map((sub) => {
    const extra = missedTopicsBySubject.get(sub.id) ?? [];
    return {
      ...sub,
      weight: extra.length > 0 ? Math.min(5, sub.weight + 1) : sub.weight,
      topics: [...extra, ...sub.topics],
    };
  });

  const base = generateSchedule(boostedSubjects, settings, sessions, new Date(`${todayIso}T00:00:00`));
  return base.map((item) => {
    const prev = sessions.find((p) => p.id === item.id);
    if (prev?.status === "done") return prev;
    return { ...item, status: "pending" };
  });
}