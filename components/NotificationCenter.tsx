"use client";

import React from "react";
import {
  Alert,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import { LangCode, NotificationEntry } from "@/lib/types";
import { PushStatus } from "@/lib/push";
import { t } from "@/lib/i18n";

interface Props {
  open: boolean;
  onClose: () => void;
  lang: LangCode;
  items: NotificationEntry[];
  permission: PushStatus;
  onRequestPermission: () => void;
  onSendTest: () => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
}

export function NotificationCenter({
  open,
  onClose,
  lang,
  items,
  permission,
  onRequestPermission,
  onSendTest,
  onMarkAllRead,
  onClearAll,
}: Props) {
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{ sx: { width: { xs: "100%", sm: 380 } } }}
    >
      <Box sx={{ p: 2, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Typography variant="h6" fontWeight={700}>
          {t(lang, "notifications")}
        </Typography>
        <IconButton onClick={onClose} aria-label="Close notifications">
          <CloseIcon />
        </IconButton>
      </Box>
      <Divider />
      <Box sx={{ p: 2 }}>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {permission === "default" && (
            <Button
              size="small"
              variant="contained"
              startIcon={<NotificationsActiveIcon />}
              onClick={onRequestPermission}
            >
              {t(lang, "enablePush")}
            </Button>
          )}
          <Button size="small" variant="outlined" onClick={onSendTest}>
            {t(lang, "testPush")}
          </Button>
          <Button size="small" onClick={onMarkAllRead}>
            {t(lang, "markAllRead")}
          </Button>
          <Button size="small" color="error" onClick={onClearAll}>
            {t(lang, "clearAll")}
          </Button>
        </Stack>

        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
          OS Push status: {permission}
        </Typography>

        {permission === "insecure-context" && (
          <Alert severity="warning" sx={{ mt: 1.5 }}>
            OS Push requires HTTPS or localhost. In-app alerts still work offline.
          </Alert>
        )}

        {permission === "denied" && (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            Blocked in browser. Android Chrome: Site settings → Notifications → Allow.
          </Alert>
        )}
      </Box>
      <Divider />
      <List sx={{ flex: 1, overflowY: "auto" }}>
        {items.length === 0 ? (
          <ListItem>
            <ListItemText primary={t(lang, "noNotifs")} />
          </ListItem>
        ) : (
          items.map((n) => (
            <ListItem key={n.id} divider sx={{ bgcolor: n.read ? "transparent" : "action.hover" }}>
              <ListItemText
                primary={n.title}
                secondary={
                  <>
                    <Typography variant="body2" component="span" display="block">
                      {n.body}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {new Date(n.createdAt).toLocaleString()}
                    </Typography>
                  </>
                }
              />
            </ListItem>
          ))
        )}
      </List>
    </Drawer>
  );
}