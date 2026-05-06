/**
 * Stage 6 — Priority Inbox
 * 
 * Fetches notifications from the Afford Medical evaluation API,
 * scores them by priority (weight + recency), and returns the top N.
 *
 * Priority rule:
 *   - Placement = weight 3  (highest)
 *   - Result    = weight 2
 *   - Event     = weight 1  (lowest)
 *   - Recency   = normalised score in [0, 1] based on timestamp
 *
 * Final score = (typeWeight * 0.7) + (recencyScore * 0.3)
 * This biases heavily toward type but still breaks ties by recency.
 */

const API_URL = "http://20.207.122.201/evaluation-service/notifications";

// Replace with the actual token provided in the Pre-Test Setup
const AUTH_TOKEN = process.env.NOTIFICATION_API_TOKEN || "YOUR_AUTH_TOKEN_HERE";

const TYPE_WEIGHT = {
  Placement: 3,
  Result: 2,
  Event: 1,
};

/**
 * Fetches all notifications from the evaluation API.
 * The API is a protected route — Authorization header is required.
 */
async function fetchAllNotifications() {
  const response = await fetch(API_URL, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${AUTH_TOKEN}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return data.notifications; // array of { ID, Type, Message, Timestamp }
}

/**
 * Computes a priority score for a single notification.
 *
 * @param {object} notification - { ID, Type, Message, Timestamp }
 * @param {number} minTs - minimum timestamp in the dataset (ms)
 * @param {number} maxTs - maximum timestamp in the dataset (ms)
 * @returns {number} priority score in [0, 3]
 */
function computeScore(notification, minTs, maxTs) {
  const typeWeight = TYPE_WEIGHT[notification.Type] ?? 0;

  // Normalise recency: newer = closer to 1
  const ts = new Date(notification.Timestamp).getTime();
  const recencyScore =
    maxTs === minTs ? 1 : (ts - minTs) / (maxTs - minTs);

  // Weighted combination: 70% type importance, 30% recency
  return typeWeight * 0.7 + recencyScore * 0.3;
}

/**
 * Returns the top N priority notifications.
 * Maintains efficiency using a min-heap concept via sorted slice.
 * For large N or streaming data, replace with a proper min-heap.
 *
 * @param {object[]} notifications - raw notifications from API
 * @param {number} n - how many top notifications to return
 * @returns {object[]} scored and ranked notifications
 */
function getTopNPriorityNotifications(notifications, n = 10) {
  if (!notifications || notifications.length === 0) return [];

  // Compute timestamp range for recency normalisation
  const timestamps = notifications.map((notif) =>
    new Date(notif.Timestamp).getTime()
  );
  const minTs = Math.min(...timestamps);
  const maxTs = Math.max(...timestamps);

  // Score every notification
  const scored = notifications.map((notif) => ({
    ...notif,
    _score: computeScore(notif, minTs, maxTs),
  }));

  // Sort descending by score, take top N
  scored.sort((a, b) => b._score - a._score);

  return scored.slice(0, n).map(({ _score, ...notif }) => ({
    id: notif.ID,
    type: notif.Type,
    message: notif.Message,
    timestamp: notif.Timestamp,
    priorityScore: parseFloat(_score.toFixed(4)),
  }));
}

/**
 * Main entry point.
 * Fetches notifications and prints the top 10 priority ones.
 */
async function main() {
  console.log("Fetching notifications from API...\n");

  let notifications;
  try {
    notifications = await fetchAllNotifications();
    console.log(`Total notifications fetched: ${notifications.length}\n`);
  } catch (err) {
    console.error("Failed to fetch notifications:", err.message);
    process.exit(1);
  }

  const top10 = getTopNPriorityNotifications(notifications, 10);

  console.log("=== Top 10 Priority Notifications ===\n");
  top10.forEach((notif, idx) => {
    console.log(`#${idx + 1}`);
    console.log(`  ID        : ${notif.id}`);
    console.log(`  Type      : ${notif.type}`);
    console.log(`  Message   : ${notif.message}`);
    console.log(`  Timestamp : ${notif.timestamp}`);
    console.log(`  Score     : ${notif.priorityScore}`);
    console.log();
  });
}

main();

// Export for use in Stage 7 frontend
module.exports = { getTopNPriorityNotifications, fetchAllNotifications };
