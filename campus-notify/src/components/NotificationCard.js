"use client";

import { useEffect } from "react";
import {
  Card,
  CardContent,
  Box,
  Typography,
  Chip,
  Stack,
  Tooltip,
} from "@mui/material";
import {
  FiberNew,
  Event,
  School,
  Work,
  EmojiEvents,
} from "@mui/icons-material";

const TYPE_CONFIG = {
  Placement: {
    color: "#FF6B6B",
    bg: "rgba(255,107,107,0.1)",
    border: "rgba(255,107,107,0.3)",
    icon: <Work fontSize="small" />,
  },
  Result: {
    color: "#00C9A7",
    bg: "rgba(0,201,167,0.1)",
    border: "rgba(0,201,167,0.3)",
    icon: <School fontSize="small" />,
  },
  Event: {
    color: "#6495ED",
    bg: "rgba(100,149,237,0.1)",
    border: "rgba(100,149,237,0.3)",
    icon: <Event fontSize="small" />,
  },
};

function formatTimestamp(ts) {
  const date = new Date(ts);
  return date.toLocaleString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function timeAgo(ts) {
  const now = Date.now();
  const then = new Date(ts).getTime();
  const diff = Math.floor((now - then) / 1000);

  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

/**
 * NotificationCard
 *
 * Props:
 * - notification: { id, type, message, timestamp, score? }
 * - isNew: boolean — whether this notification hasn't been viewed yet
 * - onView: function(id) — called when card is clicked
 * - rank: optional number — shown in Priority Inbox
 * - showScore: boolean — whether to show the priority score
 */
export default function NotificationCard({
  notification,
  isNew,
  onView,
  rank,
  showScore = false,
}) {
  const { id, type, message, timestamp, score } = notification;
  const cfg = TYPE_CONFIG[type] || TYPE_CONFIG.Event;

  // Mark as viewed when card mounts (it's visible)
  useEffect(() => {
    if (isNew && onView) {
      const timer = setTimeout(() => onView(id), 1500);
      return () => clearTimeout(timer);
    }
  }, [id, isNew, onView]);

  return (
    <Card
      onClick={() => onView && onView(id)}
      sx={{
        cursor: "pointer",
        transition: "transform 0.15s, box-shadow 0.15s",
        "&:hover": {
          transform: "translateY(-2px)",
          boxShadow: `0 6px 24px rgba(0,0,0,0.4)`,
        },
        border: isNew
          ? `1px solid ${cfg.border}`
          : "1px solid rgba(255,255,255,0.06)",
        bgcolor: isNew ? cfg.bg : "background.paper",
        position: "relative",
        overflow: "visible",
      }}
    >
      {/* NEW badge */}
      {isNew && (
        <Box
          sx={{
            position: "absolute",
            top: -8,
            right: 12,
            bgcolor: cfg.color,
            color: "#000",
            fontSize: "0.65rem",
            fontWeight: 800,
            letterSpacing: "0.06em",
            px: 1,
            py: 0.25,
            borderRadius: 1,
          }}
        >
          NEW
        </Box>
      )}

      <CardContent sx={{ p: "14px 16px !important" }}>
        <Stack direction="row" alignItems="flex-start" spacing={2}>
          {/* Rank badge for Priority Inbox */}
          {rank && (
            <Box
              sx={{
                minWidth: 32,
                height: 32,
                borderRadius: "50%",
                bgcolor:
                  rank === 1
                    ? "#FFD700"
                    : rank === 2
                    ? "#C0C0C0"
                    : rank === 3
                    ? "#CD7F32"
                    : "rgba(255,255,255,0.08)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: rank <= 3 ? "#000" : "text.secondary",
                fontWeight: 700,
                fontSize: "0.8rem",
                mt: 0.25,
              }}
            >
              {rank}
            </Box>
          )}

          <Box flex={1}>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              mb={0.75}
            >
              <Chip
                icon={cfg.icon}
                label={type}
                size="small"
                sx={{
                  bgcolor: cfg.bg,
                  color: cfg.color,
                  border: `1px solid ${cfg.border}`,
                  "& .MuiChip-icon": { color: cfg.color },
                }}
              />
              <Tooltip title={formatTimestamp(timestamp)} placement="top">
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ cursor: "default" }}
                >
                  {timeAgo(timestamp)}
                </Typography>
              </Tooltip>
            </Stack>

            <Typography
              variant="body2"
              sx={{
                color: isNew ? "text.primary" : "text.secondary",
                fontWeight: isNew ? 500 : 400,
                lineHeight: 1.5,
              }}
            >
              {message}
            </Typography>

            {showScore && score != null && (
              <Typography
                variant="caption"
                sx={{ color: "text.secondary", mt: 0.5, display: "block" }}
              >
                Priority score: {score.toFixed(3)}
              </Typography>
            )}
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}
