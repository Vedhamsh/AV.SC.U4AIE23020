/**
 * lib/api.js
 * Centralised API utility for fetching and scoring notifications.
 */

// Use local proxy to avoid CORS issues in the browser
const API_BASE = "/api/notifications";

const TYPE_WEIGHT = {
  Placement: 3,
  Result: 2,
  Event: 1,
};

/**
 * Fetch notifications from our Next.js proxy route.
 */
export async function fetchNotifications() {
  const res = await fetch(API_BASE, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  return data.notifications || [];
}

/**
 * Score a notification by type weight + recency.
 */
function scoreNotification(notif, minTs, maxTs) {
  const weight = TYPE_WEIGHT[notif.Type] ?? 0;
  const ts = new Date(notif.Timestamp).getTime();
  const recency = maxTs === minTs ? 1 : (ts - minTs) / (maxTs - minTs);
  return weight * 0.7 + recency * 0.3;
}

/**
 * Get top N priority notifications from a list.
 * Priority = type importance (Placement > Result > Event) + recency.
 */
export function getTopNPriority(notifications, n = 10) {
  if (!notifications?.length) return [];

  const timestamps = notifications.map((n) => new Date(n.Timestamp).getTime());
  const minTs = Math.min(...timestamps);
  const maxTs = Math.max(...timestamps);

  const scored = notifications.map((notif) => ({
    ...notif,
    _score: scoreNotification(notif, minTs, maxTs),
  }));

  scored.sort((a, b) => b._score - a._score);

  return scored.slice(0, n);
}

/**
 * Map API notification to a normalised shape used throughout the app.
 */
export function normaliseNotification(notif) {
  return {
    id: notif.ID,
    type: notif.Type,
    message: notif.Message,
    timestamp: notif.Timestamp,
    score: notif._score ?? null,
  };
}
