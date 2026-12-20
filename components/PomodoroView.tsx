"use client";

import React, { useEffect, useState } from "react";
import { Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import { AppSettings, StudySession } from "@/lib/types";
import { t } from "@/lib/i18n";

interface Props {
  settings: AppSettings;
  activeSession?: StudySession;
  onLogComplete: (minutes: number, subjectName: string, sessionId?: string) => void;
}

export function PomodoroView({ settings, activeSession, onLogComplete }: Props) {
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [secondsLeft, setSecondsLeft] = useState(settings.pomodoroFocusMin * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    setRunning(false);
    setMode("focus");
    setSecondsLeft(settings.pomodoroFocusMin * 60);
  }, [settings.pomodoroFocusMin]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (mode === "focus") {
            onLogComplete(
              settings.pomodoroFocusMin,
              activeSession?.subjectName ?? "General Study",
              activeSession?.id
            );
            setMode("break");
            return settings.pomodoroBreakMin * 60;
          }
          setMode("focus");
          return settings.pomodoroFocusMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, settings, activeSession, onLogComplete]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <Paper sx={{ p: 3, textAlign: "center" }}>
      <Stack direction="row" justifyContent="center" spacing={1} sx={{ mb: 2 }}>
        <Chip
          label={t(settings.lang, "focus")}
          color={mode === "focus" ? "primary" : "default"}
          onClick={() => {
            setRunning(false);
            setMode("focus");
            setSecondsLeft(settings.pomodoroFocusMin * 60);
          }}
        />
        <Chip
          label={t(settings.lang, "breakTime")}
          color={mode === "break" ? "secondary" : "default"}
          onClick={() => {
            setRunning(false);
            setMode("break");
            setSecondsLeft(settings.pomodoroBreakMin * 60);
          }}
        />
      </Stack>

      <Typography variant="h2" fontWeight={800} sx={{ fontVariantNumeric: "tabular-nums" }}>
        {mins}:{secs}
      </Typography>

      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        {activeSession ? `${activeSession.subjectName} — ${activeSession.topic}` : "Free Study Session"}
      </Typography>

      <Box sx={{ mt: 3, display: "flex", justifyContent: "center", gap: 1.5 }}>
        <Button
          variant="contained"
          startIcon={running ? <PauseIcon /> : <PlayArrowIcon />}
          onClick={() => setRunning((r) => !r)}
        >
          {running ? t(settings.lang, "pause") : t(settings.lang, "start")}
        </Button>
        <Button
          variant="outlined"
          startIcon={<RestartAltIcon />}
          onClick={() => {
            setRunning(false);
            setSecondsLeft((mode === "focus" ? settings.pomodoroFocusMin : settings.pomodoroBreakMin) * 60);
          }}
        >
          {t(settings.lang, "reset")}
        </Button>
      </Box>
    </Paper>
  );
}