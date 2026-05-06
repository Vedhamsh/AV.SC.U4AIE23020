# Campus Notification Platform — System Design

---

## Stage 1

### REST API Design

The campus notification platform exposes the following REST endpoints. All endpoints assume pre-authorised access (no login/registration required per evaluation constraints).

#### Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/notifications` | Fetch all notifications for the current student |
| GET | `/api/notifications/:id` | Fetch a single notification by ID |
| PUT | `/api/notifications/:id/read` | Mark a specific notification as read |
| PUT | `/api/notifications/read-all` | Mark all notifications as read |
| POST | `/api/notifications` | Create a new notification (admin/system use) |
| DELETE | `/api/notifications/:id` | Delete a notification by ID |

---

#### GET `/api/notifications`

**Request Headers:**
```json
{
  "Authorization": "Bearer <token>",
  "Content-Type": "application/json"
}
```

**Query Parameters:**
- `page` (int, default: 1) — page number
- `limit` (int, default: 20) — notifications per page
- `notification_type` (string, optional) — filter: `"Event"`, `"Result"`, `"Placement"`
- `is_read` (boolean, optional) — filter by read status

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "id": "d146095a-0d86-4a34-9e69-3900a14576bc",
        "studentId": "student_1042",
        "type": "Result",
        "message": "mid-sem results are out",
        "isRead": false,
        "createdAt": "2026-04-22T17:51:30Z"
      }
    ],
    "pagination": {
      "currentPage": 1,
      "totalPages": 5,
      "totalCount": 87,
      "limit": 20
    }
  }
}
```

---

#### GET `/api/notifications/:id`

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "d146095a-0d86-4a34-9e69-3900a14576bc",
    "studentId": "student_1042",
    "type": "Placement",
    "message": "CSX Corporation hiring",
    "isRead": false,
    "createdAt": "2026-04-22T17:51:18Z"
  }
}
```

**Response (404 Not Found):**
```json
{
  "success": false,
  "error": "Notification not found"
}
```

---

#### PUT `/api/notifications/:id/read`

**Request Body:** _(empty)_

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Notification marked as read"
}
```

---

#### PUT `/api/notifications/read-all`

**Response (200 OK):**
```json
{
  "success": true,
  "message": "All notifications marked as read"
}
```

---

#### POST `/api/notifications`

**Request Body:**
```json
{
  "studentIds": ["student_1042", "student_2010"],
  "type": "Placement",
  "message": "Amazon SDE hiring — apply by May 30"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Notifications queued for delivery",
  "jobId": "job_8f3a2c"
}
```

---

#### DELETE `/api/notifications/:id`

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Notification deleted"
}
```

---

### Real-Time Notification Mechanism

For real-time delivery, **Server-Sent Events (SSE)** is recommended over WebSockets for this use case:

- Notifications are one-directional (server → client), so SSE is sufficient and simpler
- SSE automatically reconnects on connection drop
- Works natively in browsers without extra libraries

**Endpoint:** `GET /api/notifications/stream` — client subscribes to this SSE endpoint on login. The server pushes events as they arrive.

**Alternative:** If bi-directional communication is ever needed (e.g., student sending acknowledgements), upgrade to **WebSockets** using a library like `socket.io`.

---

## Stage 2

### Persistent Storage — Database Choice

**Chosen DB: PostgreSQL**

**Reasons:**
- Notifications are inherently relational: each notification belongs to a student, has a type, and has read-state metadata
- PostgreSQL supports ACID transactions, which is critical when saving notifications and triggering emails atomically
- Robust support for partial indexes, composite indexes, and `ENUM` types — all essential for this schema
- Mature ecosystem with excellent Go/Node.js drivers

---

### Database Schema

```sql
-- Students table
CREATE TABLE students (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(255) NOT NULL,
    email       VARCHAR(255) UNIQUE NOT NULL,
    created_at  TIMESTAMP DEFAULT NOW()
);

-- Notification type enum
CREATE TYPE notification_type AS ENUM ('Event', 'Result', 'Placement');

-- Notifications table
CREATE TABLE notifications (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id          UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    notification_type   notification_type NOT NULL,
    message             TEXT NOT NULL,
    is_read             BOOLEAN NOT NULL DEFAULT false,
    created_at          TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Index for fast unread fetch per student (used in the primary notification API)
CREATE INDEX idx_notif_student_read_created
    ON notifications(student_id, is_read, created_at DESC);
```

---

### Scaling Problems & Solutions

| Problem | Root Cause | Solution |
|---------|-----------|----------|
| Full table scans on large datasets | No indexes on `student_id` + `is_read` | Composite index (see Stage 3) |
| Read-heavy load crushes DB | Every page load queries DB directly | Redis caching layer (see Stage 4) |
| Write bottleneck at 50K notifications | Sequential inserts | Bulk insert + message queue |
| Table grows to hundreds of millions of rows | No archiving | Partition by `created_at` (monthly), archive old data to cold storage |
| Single point of failure | No read replicas | Add PostgreSQL read replicas; route all SELECT queries to replicas |

**Partitioning Strategy:**
```sql
-- Partition notifications by month
CREATE TABLE notifications_2026_04
    PARTITION OF notifications
    FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
```

**SQL Queries based on the API design:**

Fetch all unread notifications for a student, paginated:
```sql
SELECT id, notification_type, message, is_read, created_at
FROM notifications
WHERE student_id = $1
  AND is_read = false
ORDER BY created_at DESC
LIMIT $2 OFFSET $3;
```

Fetch all notifications (read + unread), paginated:
```sql
SELECT id, notification_type, message, is_read, created_at
FROM notifications
WHERE student_id = $1
ORDER BY created_at DESC
LIMIT $2 OFFSET $3;
```

---

## Stage 3

### Query Analysis

**The original slow query:**
```sql
SELECT * FROM notifications
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt ASC;
```

**Is this query correct?**

Functionally it retrieves the right rows, but `SELECT *` is a poor practice — it fetches all columns including potentially large `message` fields. The query should explicitly name needed columns.

**Why is it slow?**

With 50,000 students and 5,000,000 notifications (~100 notifications/student on average), this query triggers a full sequential scan if no composite index exists on `(studentID, isRead, createdAt)`. A sequential scan on 5M rows is O(N) — extremely costly.

**Fix: Composite Index**
```sql
-- Drop any existing single-column index on studentID if present
CREATE INDEX idx_notif_student_unread
    ON notifications(studentID, isRead, createdAt ASC);
```

With this index the database can use an **Index Scan** directly to:
1. Jump to all rows for `studentID = 1042` — O(log N) via B-tree
2. Filter `isRead = false` within that student's partition
3. Return results already sorted by `createdAt` — no additional sort step

**Improved query:**
```sql
SELECT id, notification_type, message, is_read, created_at
FROM notifications
WHERE student_id = $1
  AND is_read = false
ORDER BY created_at ASC;
```

**Estimated cost before index:** ~5,000,000 rows scanned → O(N)

**Estimated cost after index:** ~100–500 rows accessed via index → O(log N + K) where K is the result set size

---

### Is indexing every column a good idea?

**No — this is bad advice.**

Adding an index on every column causes:
- **Write slowdown**: every `INSERT`, `UPDATE`, and `DELETE` must update all indexes, not just the table. With 5M rows and frequent writes, this can be 5–10× slower.
- **Storage bloat**: each index is a separate B-tree data structure consuming disk space proportional to the table size.
- **Query planner confusion**: with many indexes, the PostgreSQL query planner may choose a suboptimal execution plan.

**Best practice:** Index only the columns that appear in `WHERE`, `ORDER BY`, or `JOIN` clauses in your most frequent queries. Use `EXPLAIN ANALYZE` to verify index usage.

---

### Query: Students who received a Placement notification in the last 7 days

```sql
SELECT DISTINCT s.id, s.name, s.email
FROM students s
INNER JOIN notifications n ON n.student_id = s.id
WHERE n.notification_type = 'Placement'
  AND n.created_at >= NOW() - INTERVAL '7 days';
```

**Supporting index for this query:**
```sql
CREATE INDEX idx_notif_type_created
    ON notifications(notification_type, created_at DESC);
```

---

## Stage 4

### Problem

Notifications are fetched from the database on every single page load. At 50,000 students, even 1 request/minute/student = 50,000 DB queries per minute, which will overwhelm any reasonably-sized PostgreSQL instance.

---

### Proposed Solution: Redis Caching with Write-Through Invalidation

**Strategy:**

1. **Cache per student**: Store each student's notification list in Redis with key `notifications:<student_id>` and a TTL of 60 seconds.
2. **Read path**: On page load, check Redis first. On cache hit, return immediately (sub-millisecond). On cache miss, query PostgreSQL and populate Redis.
3. **Invalidation**: When a new notification is created for a student, delete that student's Redis key so the next request repopulates with fresh data.
4. **Pagination**: Cache each page separately with keys like `notifications:<student_id>:page:<n>:limit:<l>`.

**Pseudocode:**
```
function get_notifications(student_id, page, limit):
    cache_key = f"notifications:{student_id}:page:{page}:limit:{limit}"
    cached = redis.get(cache_key)
    if cached:
        return parse(cached)
    
    result = db.query("SELECT ... FROM notifications WHERE student_id = $1 ...", student_id)
    redis.set(cache_key, serialize(result), ttl=60)
    return result

function on_new_notification(student_id):
    redis.delete_pattern(f"notifications:{student_id}:*")
```

---

### Strategy Comparison & Tradeoffs

| Strategy | Benefit | Tradeoff |
|----------|---------|----------|
| **Redis Cache (chosen)** | Sub-ms reads, massive DB load reduction | Stale data up to TTL; requires Redis infra |
| **DB Read Replicas** | Scales reads, data always fresh | Higher infrastructure cost, replication lag |
| **Pagination only** | Simple, no extra infra | Still hits DB every load; doesn't scale beyond ~10K users |
| **Client-side caching (HTTP Cache-Control)** | Zero server load for repeat views | Complex to invalidate; users see stale data |

**Recommended:** Redis cache + pagination + read replica for a production system. For this evaluation, Redis cache + pagination is sufficient.

---

## Stage 5

### Problem Analysis with the Given Implementation

**Given pseudocode:**
```
function notify_all(student_ids: array, message: string):
    for student_id in student_ids:
        send_email(student_id, message)   # calls Email API
        save_to_db(student_id, message)   # DB insert
        push_to_app(student_id, message)  # real-time push
```

**Shortcomings:**

1. **Sequential processing**: 50,000 students × 3 operations = 150,000 sequential calls. Even at 10ms per operation, this takes ~25 minutes. Unacceptable.

2. **No atomicity / error recovery**: If `send_email` fails at student #201, emails 1–200 were sent but nothing was saved to DB. The system has no record of who was notified. A retry would re-notify the first 200 students.

3. **Single point of failure**: If the email API goes down mid-loop, the entire batch halts with no way to resume from where it stopped.

4. **No retry logic**: `send_email` failures are silently ignored.

---

### Should DB save and email happen together?

**No — they should not be tightly coupled.** Email delivery is an external, unreliable operation. A database transaction must not be held open waiting for an external HTTP call. The correct pattern is:

1. **Save to DB first** (DB is the source of truth — this is fast and reliable)
2. **Enqueue** email and push jobs to a message queue asynchronously
3. Workers process the queue with **retry logic**

This way, even if the email API goes down, the notification is already persisted in DB and the job remains in the queue to be retried.

---

### Revised Pseudocode

```
function notify_all(student_ids: array, message: string):
    // Step 1: Bulk save all notifications to DB atomically
    // If this fails, nothing was sent — clean failure
    batch_save_to_db(student_ids, message)  

    // Step 2: Split into chunks and enqueue jobs
    for chunk in split_into_chunks(student_ids, size=500):
        job_queue.enqueue("send_notifications", {
            student_ids: chunk,
            message: message
        })
    
    log("Notification batch enqueued", count=len(student_ids))


// Worker: processes jobs from the queue
function send_notifications_worker(student_ids: array, message: string):
    failed = []
    
    for student_id in student_ids:
        // Push to app (best-effort, non-critical)
        try:
            push_to_app(student_id, message)
        catch err:
            log.warn("Push failed", student_id, err)
        
        // Send email with retry
        success = false
        for attempt in 1..3:
            result = send_email(student_id, message)
            if result.ok:
                success = true
                break
            wait(exponential_backoff(attempt))  // 1s, 2s, 4s
        
        if not success:
            failed.append(student_id)
            log.error("Email failed after retries", student_id)
    
    // Re-enqueue permanently failed students for manual review
    if len(failed) > 0:
        dead_letter_queue.enqueue("email_failures", {
            student_ids: failed,
            message: message,
            timestamp: now()
        })
```

**Key improvements:**
- DB save happens first, atomically for the whole batch
- Email/push are decoupled from DB — failures don't corrupt DB state
- 3 retries with exponential backoff for email
- Failed deliveries go to a dead-letter queue for manual intervention or replay
- Chunks of 500 allow parallel processing by multiple workers
```
