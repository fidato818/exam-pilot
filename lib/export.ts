import { StudySession, SubjectItem } from "./types";

export function buildWhatsappSummary(
  subjects: SubjectItem[],
  sessions: StudySession[],
  todayIso: string
): string {
  const todayBlocks = sessions.filter((s) => s.date === todayIso);
  const doneCount = sessions.filter((s) => s.status === "done").length;
  const totalCount = Math.max(1, sessions.length);
  const pct = Math.round((doneCount / totalCount) * 100);

  const examLines = subjects
    .slice()
    .sort((a, b) => a.examDate.localeCompare(b.examDate))
    .map((s) => `- ${s.name}: ${s.examDate}`)
    .join("\n");

  const todayLines =
    todayBlocks.length > 0
      ? todayBlocks.map((b) => `- [${b.slot.toUpperCase()}] ${b.subjectName} (${b.topic}, ${b.minutes}m)`).join("\n")
      : "- Rest / Off day";

  return [
    `ExamPilot Study Summary (${todayIso})`,
    `Progress: ${doneCount}/${sessions.length} (${pct}%)`,
    ``,
    `Today's Plan:`,
    todayLines,
    ``,
    `Upcoming Exams:`,
    examLines || "- None added",
  ].join("\n");
}

export function openWhatsappShare(text: string): void {
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}