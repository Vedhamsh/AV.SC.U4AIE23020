"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Box, Container, Typography, ToggleButtonGroup, ToggleButton,
  CircularProgress, Alert, Pagination, Divider, Button, AppBar,
  Toolbar, Stack,
} from "@mui/material";
import { NotificationsActive, Star } from "@mui/icons-material";
import Link from "next/link";
import NotificationCard from "../components/NotificationCard";
import { fetchNotifications, normaliseNotification } from "../lib/api";

const TYPES = ["All", "Event", "Result", "Placement"];
const PAGE_SIZE = 10;

export default function HomePage() {
  const [notifications, setNotifications] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [typeFilter, setTypeFilter] = useState("All");
  const [page, setPage] = useState(1);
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
        setNotifications(raw.map(normaliseNotification));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    const result = typeFilter === "All"
      ? notifications
      : notifications.filter((n) => n.type === typeFilter);
    setFiltered(result);
    setPage(1);
  }, [typeFilter, notifications]);

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar position="sticky" elevation={0} sx={{ bgcolor: "rgba(10,15,30,0.85)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
        <Toolbar sx={{ justifyContent: "space-between" }}>
          <Stack direction="row" alignItems="center" spacing={1.5}>
            <NotificationsActive sx={{ color: "primary.main" }} />
            <Typography variant="h6" sx={{ color: "text.primary" }}>CampusNotify</Typography>
          </Stack>
          <Button component={Link} href="/notifications" startIcon={<Star />} variant="contained" color="primary" size="small">Priority Inbox</Button>
        </Toolbar>
      </AppBar>
      <Container maxWidth="md" sx={{ py: 5 }}>
        <Box mb={4}>
          <Typography variant="h4" gutterBottom>All Notifications</Typography>
          <Typography variant="body2" color="text.secondary">
            {filtered.length} notification{filtered.length !== 1 ? "s" : ""}{typeFilter !== "All" ? ` · filtered by ${typeFilter}` : ""}
          </Typography>
        </Box>
        <ToggleButtonGroup value={typeFilter} exclusive onChange={(_, val) => val && setTypeFilter(val)} sx={{ mb: 4, flexWrap: "wrap", gap: 1 }}>
          {TYPES.map((t) => (
            <ToggleButton key={t} value={t} sx={{ border: "1px solid rgba(255,255,255,0.1) !important", borderRadius: "8px !important", px: 2.5, py: 0.75, color: "text.secondary", "&.Mui-selected": { bgcolor: "primary.main", color: "#000", "&:hover": { bgcolor: "primary.main" } } }}>{t}</ToggleButton>
          ))}
        </ToggleButtonGroup>
        <Divider sx={{ mb: 3, borderColor: "rgba(255,255,255,0.06)" }} />
        {loading && (<Box display="flex" justifyContent="center" py={8}><CircularProgress color="primary" /></Box>)}
        {error && (<Alert severity="error" sx={{ mb: 3 }}>Failed to load notifications: {error}</Alert>)}
        {!loading && !error && paginated.length === 0 && (<Box py={8} textAlign="center"><Typography color="text.secondary">No notifications found.</Typography></Box>)}
        <Stack spacing={1.5}>
          {paginated.map((notif) => (<NotificationCard key={notif.id} notification={notif} isNew={!viewed.has(notif.id)} onView={markViewed} />))}
        </Stack>
        {totalPages > 1 && (<Box display="flex" justifyContent="center" mt={5}><Pagination count={totalPages} page={page} onChange={(_, p) => setPage(p)} color="primary" shape="rounded" /></Box>)}
      </Container>
    </Box>
  );
}
