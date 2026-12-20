"use client";

import React from "react";
import { Box, Fade } from "@mui/material";

interface TabTransitionProps {
  tabKey: string;
  children: React.ReactNode;
}

export function TabTransition({ tabKey, children }: TabTransitionProps) {
  return (
    <Fade key={tabKey} in timeout={240}>
      <Box sx={{ width: "100%" }}>{children}</Box>
    </Fade>
  );
}

interface StaggerItemProps {
  index: number;
  children: React.ReactNode;
}

export function StaggerItem({ index, children }: StaggerItemProps) {
  const delayMs = Math.min(index, 8) * 35;
  return (
    <Box
      className="ep-card-enter"
      sx={{ animationDelay: `${delayMs}ms` }}
    >
      {children}
    </Box>
  );
}