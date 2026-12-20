"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CircularProgress, Grow, Slide } from "@mui/material";
import { StaggerItem, TabTransition } from "@/components/MotionPrimitives";
import {
  AppBar,
  Badge,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Toolbar,
  Typography,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import NotificationsIcon from "@mui/icons-material/Notifications";
import TodayIcon from "@mui/icons-material/Today";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import TimerIcon from "@mui/icons-material/Timer";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditIcon from "@mui/icons-material/Edit";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { ThemeRegistry } from "@/components/ThemeRegistry";
import { NotificationCenter } from "@/components/NotificationCenter";
import { PomodoroView } from "@/components/PomodoroView";
import { ExportsView } from "@/components/ExportsView";
import {
  AppSettings,
  Difficulty,
  LangCode,
  NotificationEntry,
  PomodoroLog,
  StudySession,
  SubjectItem,
} from "@/lib/types";
import {
  createSampleSubjects,
  DEFAULT_SETTINGS,
  loadPersistedState,
  savePersistedState,
} from "@/lib/storage";
import { generateSchedule, rebalanceMissedSessions, toIsoDate } from "@/lib/scheduler";
import { t } from "@/lib/i18n";

type NavTab = "today" | "schedule" | "subjects" | "timer" | "exports";

export default function ExamPilotPage() {
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<NavTab>("today");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [notifications, setNotifications] = useState<NotificationEntry[]>([]);
  const [pomodoroLogs, setPomodoroLogs] = useState<PomodoroLog[]>([]);
  const [lastTriggeredWindow, setLastTriggeredWindow] = useState("");

  // New subject form
  const [subName, setSubName] = useState("");
  const [examDate, setExamDate] = useState("");
  const [todayIso, setTodayIso] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [weight, setWeight] = useState(3);
  const [topicsText, setTopicsText] = useState("Chapter 1, Chapter 2, Past Paper");

  // Edit subject modal state
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editSubName, setEditSubName] = useState("");
  const [editExamDate, setEditExamDate] = useState("");
  const [editDifficulty, setEditDifficulty] = useState<Difficulty>("medium");
  const [editWeight, setEditWeight] = useState(3);
  const [editTopicsText, setEditTopicsText] = useState("");

  // Edit session modal state
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);

  useEffect(() => {
    const now = new Date();
    setTodayIso(toIsoDate(now));

    const defaultExamDate = new Date(now);
    defaultExamDate.setDate(defaultExamDate.getDate() + 14);
    setExamDate(toIsoDate(defaultExamDate));
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if ("Notification" in window) {
        setPermission(Notification.permission);
      } else {
        setPermission("unsupported");
      }
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => { });
      }
    }

    let cancelled = false;

    loadPersistedState()
      .then((saved) => {
        if (cancelled) return;

        if (saved) {
          setSettings({ ...DEFAULT_SETTINGS, ...saved.settings });
          setSubjects(saved.subjects ?? []);
          setSessions(saved.sessions ?? []);
          setNotifications(saved.notifications ?? []);
          setPomodoroLogs(saved.pomodoroLogs ?? []);
          setLastTriggeredWindow(saved.lastTriggeredWindow ?? "");
        } else {
          const sample = createSampleSubjects();
          const generated = generateSchedule(sample, DEFAULT_SETTINGS);
          setSubjects(sample);
          setSessions(generated);
        }
      })
      .catch((error) => {
        console.error("Failed to load saved ExamPilot data:", error);
        if (!cancelled) {
          const sample = createSampleSubjects();
          setSubjects(sample);
          setSessions(generateSchedule(sample, DEFAULT_SETTINGS));
        }
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void savePersistedState({
      subjects,
      sessions,
      settings,
      notifications,
      pomodoroLogs,
      lastTriggeredWindow,
    }).catch((error) => {
      console.error("Failed to save ExamPilot data:", error);
    });
  }, [hydrated, subjects, sessions, settings, notifications, pomodoroLogs, lastTriggeredWindow]);

  const emitAlert = useCallback(async (title: string, body: string, kind: NotificationEntry["kind"]) => {
    const entry: NotificationEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      body,
      createdAt: new Date().toISOString(),
      read: false,
      kind,
    };
    setNotifications((prev) => [entry, ...prev]);

    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      try {
        if ("serviceWorker" in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.showNotification(title, { body, tag: kind });
            return;
          }
        }
        new Notification(title, { body });
      } catch (error) {
        console.error("Unable to display notification:", error);
      }
    }
  }, []);

  useEffect(() => {
    if (!hydrated || !todayIso) return;
    const checkWindow = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const todayBlocks = sessions.filter((s) => s.date === todayIso);
      const firstBlock = todayBlocks[0];
      const summary = firstBlock
        ? `${firstBlock.subjectName} — ${firstBlock.topic} (${firstBlock.minutes}m)`
        : "Review your upcoming exam topics.";

      if (hhmm >= settings.morningTime && hhmm < "12:00") {
        const key = `${todayIso}-morning`;
        if (lastTriggeredWindow !== key) {
          setLastTriggeredWindow(key);
          void emitAlert(t(settings.lang, "alertMorning"), summary, "morning");
        }
      } else if (hhmm >= settings.eveningTime) {
        const key = `${todayIso}-evening`;
        if (lastTriggeredWindow !== key) {
          setLastTriggeredWindow(key);
          void emitAlert(t(settings.lang, "alertEvening"), summary, "evening");
        }
      }
    };
    checkWindow();
    const id = window.setInterval(checkWindow, 60_000);
    return () => window.clearInterval(id);
  }, [hydrated, sessions, settings, todayIso, lastTriggeredWindow, emitAlert]);

  const requestPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const res = await Notification.requestPermission();
    setPermission(res);
  };

  const todaySessions = useMemo(
    () => sessions.filter((s) => s.date === todayIso),
    [sessions, todayIso]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const addSubject = () => {
    if (!subName.trim() || !examDate || (todayIso && examDate < todayIso)) return;
    const item: SubjectItem = {
      id: `sub-${Date.now()}`,
      name: subName.trim(),
      examDate,
      difficulty,
      weight: Math.min(5, Math.max(1, weight)),
      topics: topicsText
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    };
    const updated = [...subjects, item];
    setSubjects(updated);
    setSessions(generateSchedule(updated, settings, sessions));
    setSubName("");
    setTopicsText("");
  };

  const startEditSubject = (sub: SubjectItem) => {
    setEditingSubjectId(sub.id);
    setEditSubName(sub.name);
    setEditExamDate(sub.examDate);
    setEditDifficulty(sub.difficulty);
    setEditWeight(sub.weight);
    setEditTopicsText(sub.topics.join(", "));
  };

  const saveEditSubject = (regenerate: boolean) => {
    if (!editingSubjectId || !editSubName.trim()) return;

    const updatedSubjects = subjects.map((sub) =>
      sub.id === editingSubjectId
        ? {
          ...sub,
          name: editSubName.trim(),
          examDate: editExamDate || sub.examDate,
          difficulty: editDifficulty,
          weight: Math.min(5, Math.max(1, editWeight)),
          topics: editTopicsText
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        }
        : sub
    );

    const edited = updatedSubjects.find((s) => s.id === editingSubjectId);
    setSubjects(updatedSubjects);

    if (regenerate) {
      setSessions(generateSchedule(updatedSubjects, settings, sessions));
    } else if (edited) {
      setSessions((prev) =>
        prev.map((session) =>
          session.subjectId === edited.id ? { ...session, subjectName: edited.name } : session
        )
      );
    }

    setEditingSubjectId(null);
  };

  const removeSubject = (id: string) => {
    const updatedSubjects = subjects.filter((s) => s.id !== id);
    const remainingSessions = sessions.filter((s) => s.subjectId !== id);
    setSubjects(updatedSubjects);
    setSessions(remainingSessions);
    if (editingSubjectId === id) setEditingSubjectId(null);
  };

  const saveEditSession = () => {
    if (!editingSession) return;
    setSessions((prev) =>
      prev.map((item) =>
        item.id === editingSession.id
          ? {
            ...editingSession,
            topic: editingSession.topic.trim() || "Study Block",
            minutes: Math.max(10, Number(editingSession.minutes) || 30),
          }
          : item
      )
    );
    setEditingSession(null);
  };

  const deleteSession = (sessionId: string) => {
    setSessions((prev) => prev.filter((item) => item.id !== sessionId));
    setEditingSession((prev) => (prev?.id === sessionId ? null : prev));
  };

  const clearSchedule = () => {
    setSessions([]);
    setEditingSession(null);
  };

  const setSessionStatus = (id: string, status: StudySession["status"]) => {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
  };

  const handleRegenerate = () => {
    setSessions(generateSchedule(subjects, settings, sessions));
  };

  const handleRebalance = () => {
    const next = rebalanceMissedSessions(subjects, sessions, settings);
    setSessions(next);
    void emitAlert(
      t(settings.lang, "rebalance"),
      "Pending topics redistributed across remaining days.",
      "rebalance"
    );
  };

  const handleLoadSample = () => {
    const sample = createSampleSubjects();
    setSubjects(sample);
    setSessions(generateSchedule(sample, settings));
  };

  const handlePomodoroLog = useCallback(
    (minutes: number, subjectName: string, sessionId?: string) => {
      setPomodoroLogs((prev) => [
        {
          id: `pom-${Date.now()}`,
          date: todayIso,
          subjectName,
          minutes,
          completedAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      if (sessionId) {
        setSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, status: "done" } : s)));
      }
    },
    [todayIso]
  );

  const bottomValue = tab === "exports" ? "today" : tab;

  if (!hydrated) {
    return (
      <Box
        sx={{
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 2.5,
          bgcolor: settings.darkMode ? "#0F172A" : "#F4F5F7",
          color: settings.darkMode ? "#F8FAFC" : "#1E293B",
          p: 3,
        }}
      >
        <Box
          className="ep-splash-logo"
          sx={{
            width: 64,
            height: 64,
            borderRadius: 3,
            bgcolor: "#1E293B",
            color: "#FFFFFF",
            display: "grid",
            placeItems: "center",
            fontWeight: 800,
            fontSize: 22,
            letterSpacing: 1,
          }}

        >
          EP
        </Box>
        <Box sx={{ textAlign: "center" }}>
          <Typography variant="h6" fontWeight={800}>
            ExamPilot
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.7 }}>
            Offline Study Planner
          </Typography>
        </Box>
        <CircularProgress size={26} thickness={4} sx={{ color: "#0F766E" }} />
      </Box>
    );
  }

  return (
    <ThemeRegistry darkMode={settings.darkMode} lang={settings.lang}>
      <Box sx={{ minHeight: "100dvh", display: "flex", flexDirection: "column", pb: { xs: 8, md: 2 } }}>
        {/* Top App Bar */}
        <AppBar
          position="sticky"
          color="inherit"
          elevation={0}
          className="no-print"
          sx={{ borderBottom: "1px solid", borderColor: "divider" }}
        >
          <Toolbar>
            <IconButton edge="start" onClick={() => setDrawerOpen(true)} aria-label="Open drawer" sx={{ mr: 1 }}>
              <MenuIcon />
            </IconButton>
            <Typography variant="h6" fontWeight={800} sx={{ flexGrow: 1 }}>
              {t(settings.lang, "appName")}
            </Typography>
            <Chip
              size="small"
              label={t(settings.lang, "offlineReady")}
              sx={{ mr: 1, display: { xs: "none", sm: "inline-flex" } }}
            />
            <IconButton onClick={() => setNotifOpen(true)} aria-label="Notifications">
              <Badge badgeContent={unreadCount} color="error">
                <NotificationsIcon />
              </Badge>
            </IconButton>
          </Toolbar>
        </AppBar>

        {/* Navigation Drawer */}
        <Drawer transitionDuration={{ enter: 260, exit: 200 }} open={drawerOpen} onClose={() => setDrawerOpen(false)} PaperProps={{ sx: { width: 290 } }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="h6" fontWeight={800}>
              {t(settings.lang, "appName")}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {t(settings.lang, "savedLocally")} · IndexedDB
            </Typography>
          </Box>
          <Divider />
          <List>
            <ListItemButton selected={tab === "today"} onClick={() => { setTab("today"); setDrawerOpen(false); }}>
              <ListItemIcon><TodayIcon /></ListItemIcon>
              <ListItemText primary={t(settings.lang, "today")} />
            </ListItemButton>
            <ListItemButton selected={tab === "schedule"} onClick={() => { setTab("schedule"); setDrawerOpen(false); }}>
              <ListItemIcon><CalendarMonthIcon /></ListItemIcon>
              <ListItemText primary={t(settings.lang, "schedule")} />
            </ListItemButton>
            <ListItemButton selected={tab === "subjects"} onClick={() => { setTab("subjects"); setDrawerOpen(false); }}>
              <ListItemIcon><MenuBookIcon /></ListItemIcon>
              <ListItemText primary={t(settings.lang, "subjects")} />
            </ListItemButton>
            <ListItemButton selected={tab === "timer"} onClick={() => { setTab("timer"); setDrawerOpen(false); }}>
              <ListItemIcon><TimerIcon /></ListItemIcon>
              <ListItemText primary={t(settings.lang, "timer")} />
            </ListItemButton>
            <ListItemButton selected={tab === "exports"} onClick={() => { setTab("exports"); setDrawerOpen(false); }}>
              <ListItemIcon><PictureAsPdfIcon /></ListItemIcon>
              <ListItemText primary={t(settings.lang, "exports")} />
            </ListItemButton>
          </List>
          <Divider />
          <Box sx={{ p: 2 }}>
            <FormControl fullWidth size="small" sx={{ mb: 2 }}>
              <InputLabel>{t(settings.lang, "language")}</InputLabel>
              <Select
                label={t(settings.lang, "language")}
                value={settings.lang}
                onChange={(e) => setSettings((s) => ({ ...s, lang: e.target.value as LangCode }))}
              >
                <MenuItem value="en">English</MenuItem>
                <MenuItem value="ur">اردو (RTL)</MenuItem>
                <MenuItem value="roman">Roman Urdu</MenuItem>
              </Select>
            </FormControl>
            <FormControlLabel
              control={
                <Switch
                  checked={settings.darkMode}
                  onChange={(e) => setSettings((s) => ({ ...s, darkMode: e.target.checked }))}
                />
              }
              label={t(settings.lang, "darkTheme")}
            />
          </Box>
        </Drawer>

        {/* Notification Center */}
        <NotificationCenter
          open={notifOpen}
          onClose={() => setNotifOpen(false)}
          lang={settings.lang}
          items={notifications}
          permission={permission}
          onRequestPermission={requestPermission}
          onSendTest={() =>
            void emitAlert(
              t(settings.lang, "alertMorning"),
              todaySessions[0] ? `${todaySessions[0].subjectName} — ${todaySessions[0].topic}` : "Test offline alert",
              "system"
            )
          }
          onMarkAllRead={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
          onClearAll={() => setNotifications([])}
        />

        {/* Main Content */}
     <Container maxWidth="md" sx={{ py: 2.5, flex: 1 }}>
          <TabTransition tabKey={tab}>
            {tab === "today" && (
              <Stack spacing={2}>
                <Paper sx={{ p: 2 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                    <Box>
                      <Typography variant="subtitle2" color="text.secondary">{todayIso}</Typography>
                      <Typography variant="h6" fontWeight={700}>
                        {t(settings.lang, "today")} ({todaySessions.length})
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1} className="no-print">
                      <Button size="small" variant="outlined" startIcon={<AutorenewIcon />} onClick={handleRebalance}>
                        {t(settings.lang, "rebalance")}
                      </Button>
                      <Button size="small" onClick={handleLoadSample}>
                        {t(settings.lang, "loadSample")}
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>

                {todaySessions.length === 0 ? (
                  <Paper sx={{ p: 3 }}>
                    <Typography color="text.secondary">{t(settings.lang, "noSessions")}</Typography>
                  </Paper>
                ) : (
                  todaySessions.map((block, idx) => (
                    <StaggerItem key={block.id} index={idx}>
                      <Paper
                        sx={{
                          p: 2,
                          transition: "transform 160ms ease, border-color 160ms ease",
                          "&:active": { transform: "scale(0.99)" },
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1.5} flexWrap="wrap">
                          <Box>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Chip size="small" label={t(settings.lang, block.slot)} color="secondary" variant="outlined" />
                              <Typography fontWeight={700}>{block.subjectName}</Typography>
                              <Typography variant="caption" color="text.secondary">{block.minutes}m</Typography>
                            </Stack>
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                              {block.topic}
                            </Typography>
                          </Box>
                          <Stack direction="row" spacing={1} className="no-print">
                            <Button
                              size="small"
                              variant={block.status === "done" ? "contained" : "outlined"}
                              color="success"
                              startIcon={<CheckCircleIcon />}
                              onClick={() => setSessionStatus(block.id, "done")}
                            >
                              {t(settings.lang, "markDone")}
                            </Button>
                            <Button
                              size="small"
                              variant={block.status === "missed" ? "contained" : "outlined"}
                              color="warning"
                              onClick={() => setSessionStatus(block.id, "missed")}
                            >
                              {t(settings.lang, "markMissed")}
                            </Button>
                          </Stack>
                        </Stack>
                      </Paper>
                    </StaggerItem>
                  ))
                )}
              </Stack>
            )}

            {tab === "schedule" && (
              <Stack spacing={2}>
                <Paper sx={{ p: 2, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                  <Typography variant="h6" fontWeight={700}>
                    {t(settings.lang, "schedule")} ({sessions.length})
                  </Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" className="no-print">
                    <Button variant="contained" onClick={handleRegenerate}>{t(settings.lang, "generateSchedule")}</Button>
                    <Button variant="outlined" color="error" onClick={clearSchedule}>Clear All</Button>
                    <Button variant="outlined" onClick={() => setTab("exports")}>{t(settings.lang, "printPdf")}</Button>
                  </Stack>
                </Paper>

                {sessions.slice(0, 60).map((s, idx) => (
                  <StaggerItem key={s.id} index={idx}>
                    <Paper sx={{ p: 1.5, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                      <Box>
                        <Typography variant="caption" color="text.secondary">
                          {s.date} · {t(settings.lang, s.slot)} · {s.minutes}m
                        </Typography>
                        <Typography fontWeight={700}>{s.subjectName} — {s.topic}</Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5} alignItems="center" className="no-print">
                        <Chip size="small" label={s.status} />
                        <IconButton aria-label={`Edit ${s.topic}`} onClick={() => setEditingSession({ ...s })}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                        <IconButton color="error" aria-label={`Delete ${s.topic}`} onClick={() => deleteSession(s.id)}>
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    </Paper>
                  </StaggerItem>
                ))}

                <Dialog
                  open={Boolean(editingSession)}
                  onClose={() => setEditingSession(null)}
                  TransitionComponent={Grow}
                  transitionDuration={220}
                  fullWidth
                  maxWidth="sm"
                >
                  <DialogTitle>Edit Study Session</DialogTitle>
                  {editingSession && (
                    <DialogContent sx={{ display: "grid", gap: 1.5, pt: "12px !important" }}>
                      <TextField
                        size="small"
                        type="date"
                        label="Date"
                        InputLabelProps={{ shrink: true }}
                        value={editingSession.date}
                        onChange={(e) => setEditingSession({ ...editingSession, date: e.target.value })}
                      />
                      <FormControl size="small">
                        <InputLabel>Slot</InputLabel>
                        <Select
                          label="Slot"
                          value={editingSession.slot}
                          onChange={(e) =>
                            setEditingSession({
                              ...editingSession,
                              slot: e.target.value as StudySession["slot"],
                            })
                          }
                        >
                          <MenuItem value="morning">{t(settings.lang, "morning")}</MenuItem>
                          <MenuItem value="evening">{t(settings.lang, "evening")}</MenuItem>
                          <MenuItem value="revision">{t(settings.lang, "revision")}</MenuItem>
                        </Select>
                      </FormControl>
                      <TextField
                        size="small"
                        label="Topic"
                        value={editingSession.topic}
                        onChange={(e) => setEditingSession({ ...editingSession, topic: e.target.value })}
                      />
                      <TextField
                        size="small"
                        type="number"
                        label="Minutes"
                        value={editingSession.minutes}
                        onChange={(e) =>
                          setEditingSession({ ...editingSession, minutes: Number(e.target.value) || 30 })
                        }
                      />
                      <FormControl size="small">
                        <InputLabel>Status</InputLabel>
                        <Select
                          label="Status"
                          value={editingSession.status}
                          onChange={(e) =>
                            setEditingSession({
                              ...editingSession,
                              status: e.target.value as StudySession["status"],
                            })
                          }
                        >
                          <MenuItem value="pending">pending</MenuItem>
                          <MenuItem value="done">done</MenuItem>
                          <MenuItem value="missed">missed</MenuItem>
                        </Select>
                      </FormControl>
                    </DialogContent>
                  )}
                  <DialogActions>
                    {editingSession && (
                      <Button color="error" onClick={() => deleteSession(editingSession.id)} sx={{ mr: "auto" }}>
                        Delete
                      </Button>
                    )}
                    <Button onClick={() => setEditingSession(null)}>Cancel</Button>
                    <Button variant="contained" onClick={saveEditSession}>Save</Button>
                  </DialogActions>
                </Dialog>
              </Stack>
            )}

            {tab === "subjects" && (
              <Stack spacing={2.5}>
                <Paper sx={{ p: 2.5 }}>
                  <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>
                    {t(settings.lang, "subjects")}
                  </Typography>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
                      gap: 1.5,
                    }}
                  >
                    <TextField
                      fullWidth
                      size="small"
                      label="Subject Name"
                      value={subName}
                      onChange={(e) => setSubName(e.target.value)}
                      required
                    />
                    <TextField
                      fullWidth
                      size="small"
                      type="date"
                      label="Exam Date"
                      InputLabelProps={{ shrink: true }}
                      inputProps={{ min: todayIso || undefined }}
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      required
                    />
                    <FormControl fullWidth size="small">
                      <InputLabel id="difficulty-label">Difficulty</InputLabel>
                      <Select
                        labelId="difficulty-label"
                        label="Difficulty"
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                      >
                        <MenuItem value="easy">Easy</MenuItem>
                        <MenuItem value="medium">Medium</MenuItem>
                        <MenuItem value="hard">Hard</MenuItem>
                      </Select>
                    </FormControl>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Weight (1-5)"
                      inputProps={{ min: 1, max: 5 }}
                      value={weight}
                      onChange={(e) => setWeight(Math.min(5, Math.max(1, Number(e.target.value) || 1)))}
                    />
                    <TextField
                      fullWidth
                      size="small"
                      label="Topics (comma separated)"
                      value={topicsText}
                      onChange={(e) => setTopicsText(e.target.value)}
                      sx={{ gridColumn: { sm: "1 / -1" } }}
                    />
                  </Box>
                  <Button variant="contained" sx={{ mt: 2 }} onClick={addSubject}>
                    + Add &amp; {t(settings.lang, "generateSchedule")}
                  </Button>
                </Paper>

                <Paper sx={{ p: 2.5 }}>
                  <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
                    Daily Time &amp; Alerts
                  </Typography>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" },
                      gap: 1.5,
                    }}
                  >
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Weekday Hrs"
                      value={settings.weekdayHours}
                      onChange={(e) => setSettings((s) => ({ ...s, weekdayHours: Number(e.target.value) || 2 }))}
                    />
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Weekend Hrs"
                      value={settings.weekendHours}
                      onChange={(e) => setSettings((s) => ({ ...s, weekendHours: Number(e.target.value) || 4 }))}
                    />
                    <TextField
                      fullWidth
                      size="small"
                      type="time"
                      label="Morning Alert"
                      InputLabelProps={{ shrink: true }}
                      value={settings.morningTime}
                      onChange={(e) => setSettings((s) => ({ ...s, morningTime: e.target.value }))}
                    />
                    <TextField
                      fullWidth
                      size="small"
                      type="time"
                      label="Evening Alert"
                      InputLabelProps={{ shrink: true }}
                      value={settings.eveningTime}
                      onChange={(e) => setSettings((s) => ({ ...s, eveningTime: e.target.value }))}
                    />
                  </Box>
                  <Button variant="outlined" sx={{ mt: 2 }} onClick={handleRegenerate}>
                    {t(settings.lang, "generateSchedule")}
                  </Button>
                </Paper>

                {subjects.map((sub, idx) => (
                  <StaggerItem key={sub.id} index={idx}>
                    <Paper sx={{ p: 2, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                      <Box>
                        <Typography fontWeight={700}>{sub.name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          Exam: {sub.examDate} · {sub.difficulty} · Weight {sub.weight}/5
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={0.5}>
                        <IconButton aria-label={`Edit ${sub.name}`} onClick={() => startEditSubject(sub)}>
                          <EditIcon />
                        </IconButton>
                        <IconButton color="error" aria-label={`Delete ${sub.name}`} onClick={() => removeSubject(sub.id)}>
                          <DeleteOutlineIcon />
                        </IconButton>
                      </Stack>
                    </Paper>
                  </StaggerItem>
                ))}

                <Dialog
                  open={Boolean(editingSubjectId)}
                  onClose={() => setEditingSubjectId(null)}
                  TransitionComponent={Grow}
                  transitionDuration={220}
                  fullWidth
                  maxWidth="sm"
                >
                  <DialogTitle>Edit Subject</DialogTitle>
                  <DialogContent sx={{ display: "grid", gap: 1.5, pt: "12px !important" }}>
                    <TextField
                      size="small"
                      label="Subject Name"
                      value={editSubName}
                      onChange={(e) => setEditSubName(e.target.value)}
                    />
                    <TextField
                      size="small"
                      type="date"
                      label="Exam Date"
                      InputLabelProps={{ shrink: true }}
                      value={editExamDate}
                      onChange={(e) => setEditExamDate(e.target.value)}
                    />
                    <FormControl size="small">
                      <InputLabel>Difficulty</InputLabel>
                      <Select
                        label="Difficulty"
                        value={editDifficulty}
                        onChange={(e) => setEditDifficulty(e.target.value as Difficulty)}
                      >
                        <MenuItem value="easy">Easy</MenuItem>
                        <MenuItem value="medium">Medium</MenuItem>
                        <MenuItem value="hard">Hard</MenuItem>
                      </Select>
                    </FormControl>
                    <TextField
                      size="small"
                      type="number"
                      label="Weight (1-5)"
                      inputProps={{ min: 1, max: 5 }}
                      value={editWeight}
                      onChange={(e) => setEditWeight(Number(e.target.value) || 3)}
                    />
                    <TextField
                      size="small"
                      label="Topics (comma separated)"
                      value={editTopicsText}
                      onChange={(e) => setEditTopicsText(e.target.value)}
                    />
                  </DialogContent>
                  <DialogActions>
                    <Button onClick={() => setEditingSubjectId(null)}>Cancel</Button>
                    <Button variant="outlined" onClick={() => saveEditSubject(false)}>
                      Save Name Only
                    </Button>
                    <Button variant="contained" onClick={() => saveEditSubject(true)}>
                      Save &amp; Regenerate
                    </Button>
                  </DialogActions>
                </Dialog>
              </Stack>
            )}

            {tab === "timer" && (
              <Stack spacing={2}>
                <PomodoroView settings={settings} activeSession={todaySessions[0]} onLogComplete={handlePomodoroLog} />
                <Paper sx={{ p: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700}>
                    Pomodoro Logs ({pomodoroLogs.length})
                  </Typography>
                </Paper>
              </Stack>
            )}

            {tab === "exports" && (
              <ExportsView settings={settings} subjects={subjects} sessions={sessions} todayIso={todayIso} />
            )}
          </TabTransition>
        </Container>

     {/* Native Android-style Bottom Navigation */}
        <Paper
          elevation={3}
          className="no-print"
          sx={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 1200,
            pb: "env(safe-area-inset-bottom)",
            display: { md: "none" },
          }}
        >
          <BottomNavigation
            showLabels
            value={bottomValue}
            onChange={(_, next) => setTab(next as NavTab)}
            sx={{
              "& .MuiBottomNavigationAction-root": {
                transition: "transform 180ms cubic-bezier(0.2, 0.9, 0.3, 1)",
              },
              "& .Mui-selected": {
                transform: "translateY(-2px)",
              },
            }}
          >
            <BottomNavigationAction value="today" label={t(settings.lang, "today")} icon={<TodayIcon />} />
            <BottomNavigationAction value="schedule" label={t(settings.lang, "schedule")} icon={<CalendarMonthIcon />} />
            <BottomNavigationAction value="subjects" label={t(settings.lang, "subjects")} icon={<MenuBookIcon />} />
            <BottomNavigationAction value="timer" label={t(settings.lang, "timer")} icon={<TimerIcon />} />
          </BottomNavigation>
        </Paper>
      </Box>
    </ThemeRegistry>
  );
}