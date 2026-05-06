"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Box, Container, Typography, Slider, CircularProgress, Alert,
  AppBar, Toolbar, Button, Stack, Chip, Divider,
} from "@mui/material";
import { NotificationsActive, ArrowBack, EmojiEvents } from "@mui/icons-material";
import Link from "next/link";
import NotificationCard from "../../components/NotificationCard";
import { fetchNotifications, getTopNPriority, normaliseNotification } from "../../lib/api";

export default function PriorityInboxPage() {
  const [allNotifications, setAllNotifications] = useState([]);
  const [topN, setTopN] = useState([]);
  const [n, setN] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [viewed, setViewed] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("viewed_notifications");
      return stored ? new Set(JSON.parse(stored)) : new Set();
    }
    return new Set();
  });

  const markViewed = useCallback((id) => {
    setViewed((prev) => {
      const next = new Set(prev);
      next.add(id);
      localStorage.setItem("viewed_notifications", JSON.stringify([...next]));
      return next;
    });
  }, []);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const raw = await fetchNotifications();
        setAllNotifications(raw);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    const scored = getTopNPriority(allNotifications, n);
    setTopN(scored.map(normaliseNotification));
  }, [allNotifications, n]);

  const typeCount = topN.reduce((acc, notif) => {
    acc[notif.type] = (acc[notif.type] || 0) + 1;
    return acc;
  }, {});

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar position="sticky" elevation={0} sx={{ bgcolor: "rgba(10,15,30,0.85)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
        <Toolbar sx={{ justifyContent: "space-between" }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <NotificationsActive sx={{ color: "primary.main" }} />
            <Typography variant="h6" sx={{ color: "text.primary" }}>CampusNotify</Typography>
          </Stack>
          <Button component={Link} href="/" startIcon={<ArrowBack />} variant="outlined" color="primary" size="small">All Notifications</Button>
        </Toolbar>
      </AppBar>

      <Container maxWidth="md" sx={{ py: 5 }}>
        <Stack direction="row" alignItems="center" spacing={2} mb={1}>
          <EmojiEvents sx={{ color: "#FFD700", fontSize: 32 }} />
          <Typography variant="h4">Priority Inbox</Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" mb={4}>
          Top notifications ranked by importance (Placement &gt; Result &gt; Event) and recency.
        </Typography>

        <Box sx={{ bgcolor: "background.paper", borderRadius: 3, p: 3, mb: 4, border: "1px solid rgba(255,255,255,0.06)" }}>
          <Stack direction="row" justifyContent="space-between" mb={1}>
            <Typography variant="body2" color="text.secondary">Show top notifications</Typography>
            <Typography variant="body2" fontWeight={700} sx={{ color: "primary.main" }}>{n}</Typography>
          </Stack>
          <Slider value={n} min={5} max={20} step={5}
            marks={[{ value: 5, label: "5" }, { value: 10, label: "10" }, { value: 15, label: "15" }, { value: 20, label: "20" }]}
            onChange={(_, val) => setN(val)} color="primary" sx={{ color: "primary.main" }} />
        </Box>

        {!loading && !error && topN.length > 0 && (
          <Stack direction="row" spacing={1} flexWrap="wrap" mb={3}>
            {Object.entries(typeCount).map(([type, count]) => (
              <Chip key={type} label={`${type}: ${count}`} size="small" sx={{
                bgcolor: type === "Placement" ? "rgba(255,107,107,0.2)" : type === "Result" ? "rgba(0,201,167,0.2)" : "rgba(100,149,237,0.2)",
                color: type === "Placement" ? "#FF6B6B" : type === "Result" ? "#00C9A7" : "#6495ED",
                border: "1px solid transparent",
              }} />
            ))}
          </Stack>
        )}

        <Divider sx={{ mb: 3, borderColor: "rgba(255,255,255,0.06)" }} />

        {loading && (<Box display="flex" justifyContent="center" py={8}><CircularProgress color="primary" /></Box>)}
        {error && (<Alert severity="error" sx={{ mb: 3 }}>Failed to load notifications: {error}</Alert>)}

        <Stack spacing={1.5}>
          {topN.map((notif, idx) => (
            <NotificationCard key={notif.id} notification={notif} rank={idx + 1} isNew={!viewed.has(notif.id)} onView={markViewed} showScore />
          ))}
        </Stack>
      </Container>
    </Box>
  );
}
