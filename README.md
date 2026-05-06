# Afford Medical — Campus Hiring Evaluation Submission

## Repository Structure

```
├── notification_system_design.md   # Stages 1–5 design document
├── priority_inbox.js               # Stage 6 — Priority inbox Node.js script
└── campus-notify/                  # Stage 7 — Next.js frontend
    ├── src/
    │   ├── app/
    │   │   ├── layout.js           # MUI theme + root layout
    │   │   ├── page.js             # All Notifications page (/)
    │   │   └── notifications/
    │   │       └── page.js         # Priority Inbox page (/notifications)
    │   ├── components/
    │   │   └── NotificationCard.js # Reusable notification card
    │   └── lib/
    │       └── api.js              # API fetch + priority scoring utility
    ├── .env.local.example
    ├── next.config.js
    └── package.json
```

---

## Stage 1 & 2 — API Design + DB Schema

See `notification_system_design.md` → **Stage 1** and **Stage 2** sections.

---

## Stage 3 — Query Analysis

See `notification_system_design.md` → **Stage 3** section.

---

## Stage 4 — Caching Strategy

See `notification_system_design.md` → **Stage 4** section.

---

## Stage 5 — Reliable Bulk Notification

See `notification_system_design.md` → **Stage 5** section.

---

## Stage 6 — Priority Inbox Script

### Setup
```bash
node priority_inbox.js
```

Set the `NOTIFICATION_API_TOKEN` environment variable to your auth token:
```bash
NOTIFICATION_API_TOKEN=your_token node priority_inbox.js
```

### How it works
1. Fetches all notifications from `http://20.207.122.201/evaluation-service/notifications`
2. Scores each notification: **type weight (70%) + recency (30%)**
   - Placement = 3, Result = 2, Event = 1
3. Returns top 10 sorted by score descending

---

## Stage 7 — Next.js Frontend

### Setup
```bash
cd campus-notify
cp .env.local.example .env.local
# Edit .env.local and add your NOTIFICATION_API_TOKEN
npm install
npm run dev
```

App runs at **http://localhost:3000**

### Pages
| Route | Description |
|-------|-------------|
| `/` | All Notifications — with type filter (Event/Result/Placement), pagination (10/page), new vs viewed distinction |
| `/notifications` | Priority Inbox — adjustable top N slider (5/10/15/20), ranked by Placement > Result > Event + recency |

### Features
- **Material UI** throughout (dark theme)
- **Type filter** — All / Event / Result / Placement
- **New vs Viewed** — Cards highlighted when unread; auto-marked viewed after 1.5s on screen. State persisted in `localStorage` across refreshes.
- **Pagination** — 10 per page on All Notifications
- **Priority Inbox** — Interactive slider to adjust N (5–20); rank medals for top 3
- **Error handling** — API errors shown via Alert component
- **Responsive** — works on mobile and desktop

---

## Demo Videos

- [Desktop Demo](https://drive.google.com/file/d/1my3mGy1mgF8AYMbKqS_0DLVaJMHSPvqi/view?usp=drive_link)
- [Mobile Demo](https://drive.google.com/file/d/1DBa8yPlo_xkYGh9xCNRhm8-kkpoQ4ocG/view?usp=drive_link)
