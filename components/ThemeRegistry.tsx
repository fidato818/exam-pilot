"use client";

import React, { useMemo } from "react";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import { LangCode } from "@/lib/types";

interface Props {
  darkMode: boolean;
  lang: LangCode;
  children: React.ReactNode;
}

export function ThemeRegistry({ darkMode, lang, children }: Props) {
  const dir = lang === "ur" ? "rtl" : "ltr";

  const theme = useMemo(
    () =>
      createTheme({
        direction: dir,
        palette: {
          mode: darkMode ? "dark" : "light",
          primary: { main: darkMode ? "#93C5FD" : "#1E293B" },
          secondary: { main: "#0F766E" },
          background: {
            default: darkMode ? "#0F172A" : "#F4F5F7",
            paper: darkMode ? "#1E293B" : "#FFFFFF",
          },
        },
        shape: { borderRadius: 12 },
        typography: {
          fontFamily:
            lang === "ur"
              ? '"Noto Nastaliq Urdu", "Segoe UI", sans-serif'
              : '"Inter", "Roboto", sans-serif',
        },
        components: {
          MuiPaper: {
            styleOverrides: {
              root: {
                backgroundImage: "none",
                border: "1px solid",
                borderColor: darkMode ? "rgba(148,163,184,0.18)" : "rgba(15,23,42,0.12)",
              },
            },
          },
        },
      }),
    [darkMode, dir, lang]
  );

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <div dir={dir}>{children}</div>
    </ThemeProvider>
  );
}