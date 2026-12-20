"use client";

import React, { useState } from "react";
import { Alert, Box, Button, Paper, Stack, Typography } from "@mui/material";
import PrintIcon from "@mui/icons-material/Print";
import ShareIcon from "@mui/icons-material/Share";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { AppSettings, StudySession, SubjectItem } from "@/lib/types";
import { buildWhatsappSummary, openWhatsappShare } from "@/lib/export";
import { t } from "@/lib/i18n";

interface Props {
  settings: AppSettings;
  subjects: SubjectItem[];
  sessions: StudySession[];
  todayIso: string;
}

export function ExportsView({ settings, subjects, sessions, todayIso }: Props) {
  const [copied, setCopied] = useState(false);
  const summary = buildWhatsappSummary(subjects, sessions, todayIso);

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "ExamPilot Summary", text: summary });
        return;
      } catch {
        // fallback to WhatsApp URL
      }
    }
    openWhatsappShare(summary);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Stack spacing={2}>
      <Paper sx={{ p: 2.5 }}>
        <Typography variant="h6" fontWeight={700}>
          {t(settings.lang, "exports")}
        </Typography>
        <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap sx={{ mt: 2 }}>
          <Button variant="contained" startIcon={<PrintIcon />} onClick={() => window.print()}>
            {t(settings.lang, "printPdf")}
          </Button>
          <Button variant="outlined" color="secondary" startIcon={<ShareIcon />} onClick={handleShare}>
            {t(settings.lang, "shareWhatsapp")}
          </Button>
          <Button variant="outlined" startIcon={<ContentCopyIcon />} onClick={handleCopy}>
            {t(settings.lang, "copySummary")}
          </Button>
        </Stack>
        {copied && (
          <Alert severity="success" sx={{ mt: 2 }}>
            Copied!
          </Alert>
        )}
      </Paper>

      <Paper sx={{ p: 2.5 }}>
        <Typography
          component="pre"
          sx={{
            whiteSpace: "pre-wrap",
            fontFamily: "monospace",
            fontSize: 13,
            m: 0,
          }}
        >
          {summary}
        </Typography>
      </Paper>
    </Stack>
  );
}