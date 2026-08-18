# MS365 Productivity Hub — SYSTEM ARCHITECTURE

## Overview

The MS365 Productivity Hub is a **static HTML + dynamic JSON system** that:
- Never regenerates HTML (scheduler cannot corrupt the UI)
- Fetches fresh data from JSON files on every page load
- Persists user changes server-side (in `state.json`, via the local server's `/api/state` endpoint)
- Runs 100% locally on your Windows/Mac machine

---

## Core Principle

```
┌──────────────────────────────────────────────────────────┐
│                   hub.html (STATIC)                       │
│  • Never modified by scheduler                            │
│  • Fetches sync.json, tasks.json, notes.json on page load │
│  • Renders UI dynamically from JSON data                  │
│  • state.json (via /api/state) persists: closed emails,   │
│    completed tasks, closed flags, active tab              │
└──────────────────────────────────────────────────────────┘
                            ↓ fetches
                ┌───────────────────────┐
                │  sync.json (DYNAMIC)  │
                │  tasks.json (DYNAMIC) │
                │  notes.json (DYNAMIC) │
                │  state.json (DYNAMIC) │
                └───────────────────────┘
                     Updated by:
      sync/tasks/notes → Claude Cowork Scheduler (hourly)
      state            → your own actions in the hub (server-side)
```

---

## Files & Responsibilities

### 1. hub.html — Static HTML Page
- **Location:** `D:\Claude\productivity\hub.html` (Windows) or `~/Claude/productivity/hub.html` (Mac)
- **Behavior:**
  - Runs entirely in the browser
  - On load: fetches sync.json, tasks.json, notes.json, and its own state from `/api/state`
  - Renders email, task, calendar, and Teams data dynamically
  - Auto-refreshes JSON every 60 seconds (or on-demand via the "⟲ Now" button)
  - Never connects to any external server — only to the local server.js on your own machine

### 2. sync.json — Email, Calendar, Teams Data
- **Location:** `D:\Claude\productivity\sync.json`
- **Size:** < 32 KB (compacted)
- **Updated by:** Scheduler (hourly)
- **Contents:**
  ```json
  {
    "syncedAt": "2026-06-10T14:03:04+05:30",
    "flaggedEmails": [...],      // Flagged inbox & sent emails
    "emails": [...],              // Recent inbox threads
    "calendar": [...],            // Today + next 2 weeks events
    "teams": [...],               // Teams messages & action items
    "teamActions": [...]          // Auto-extracted action items
  }
  ```

### 3. tasks.json — Task List
- **Location:** `D:\Claude\productivity\tasks.json`
- **Size:** < 6 KB
- **Updated by:** Scheduler (only when new tasks from Teams) or manually via the hub's "Add Task" form
- **Contents:**
  ```json
  [
    {
      "title": "Task description",
      "priority": "High|Medium",
      "status": "Todo|Done",
      "project": "Teams Action",
      "due": "2026-06-10"
    }
  ]
  ```

### 4. notes.json — Run Summary Log
- **Location:** `D:\Claude\productivity\notes.json`
- **Size:** < 4 KB
- **Updated by:** Scheduler (hourly) or manually via the hub's "Add Note" form
- **Contents:** Last 10 sync runs (plus any manual notes) with timestamps and summary

### 5. state.json — User State
- **Location:** `D:\Claude\productivity\state.json`
- **Updated by:** The hub itself, via `server.js`'s `/api/state` GET/POST endpoint, whenever you close an email, complete a task, close a flag, or switch tabs
- **Contents:** `closedEmails`, `completedTasks`, `closedFlags`/`markedFlagged`, `activeTab`
- **Why server-side, not browser storage:** this makes your state identical across Chrome, Edge, or any other browser pointed at the same server, and it survives clearing browser data.

---

## How the System Works

### Scenario 1: User Opens hub.html

```
1. Browser loads hub.html
2. JavaScript executes init()
3. init() calls loadState() (GET /api/state) and loadJSON() for sync/tasks/notes
4. SYNC/TASKS/NOTES/STATE objects are populated
5. All render functions are called
6. UI displays current emails, tasks, calendar, teams — reflecting your saved state
```

### Scenario 2: Scheduler Runs (Hourly)

```
1. Claude Cowork scheduler triggers
2. Fetches latest MS365 data (Outlook, Teams, Calendar)
3. Processes flagged emails, threads, calendar events
4. Extracts action items from Teams
5. WRITES ONLY: sync.json, tasks.json, notes.json
6. ❌ NEVER modifies hub.html or state.json
7. ✅ Next hub.html page load (or its 60s auto-refresh) fetches fresh data
```

### Scenario 3: User Interacts with Hub

```
1. User closes an email → closedMails Set updated in memory
2. User marks task done → doneSet updated in memory
3. User marks flagged email done → closedFlags Set updated in memory
4. saveState() POSTs the updated sets to /api/state
5. server.js writes state.json
6. State is now identical from any browser hitting this same server
7. User changes NOT overwritten by scheduler (scheduler never touches state.json)
```

---

## Data Flow

### Email Lifecycle

```
MS365 Outlook (server)
        ↓
Scheduler fetches emails
        ↓
Writes to sync.json
        ↓
User's browser auto-refreshes (or user refreshes manually)
        ↓
hub.html fetches sync.json
        ↓
Email appears in UI
        ↓
User clicks "Close" button
        ↓
closedMails Set updated + POSTed to /api/state → state.json
        ↓
UI shows as closed (reduced opacity), consistent across browsers
```

### Task Lifecycle

```
Teams message mentions action
        ↓
Scheduler extracts action item
        ↓
Adds to tasks.json
        ↓
Hub auto-refreshes (or user refreshes)
        ↓
Task appears in Task tab
        ↓
User clicks checkbox
        ↓
doneSet updated + POSTed to /api/state → state.json
        ↓
Task shows as done (checkmark + reduced opacity)
        ↓
Next scheduler run: task still visible (never deleted, only marked)
```

---

## state.json — Server-Side User State Persistence

`state.json` stores the sets the hub cares about:

```json
{
  "closedEmails": ["e1", "e2", "e3"],
  "completedTasks": ["task_Follow up", "task_Review"],
  "closedFlags": ["flag001", "flag002"],
  "activeTab": "today"
}
```

**Behavior:**
- Saved via POST to `/api/state` whenever the user interacts with a button or switches tabs
- Persists across page refreshes AND across different browsers/devices hitting the same server
- NOT overwritten by the scheduler
- User actions are always preserved unless someone manually edits `state.json`

---

## Why This Architecture?

| Problem | Solution | Benefit |
|---------|----------|---------|
| Scheduler was regenerating HTML | Scheduler now updates ONLY JSON | HTML structure always preserved |
| Format conflicts | Separate concerns | Data ≠ Structure |
| User changes lost on sync | Server-side state.json persistence | User edits never overwritten |
| State tied to one browser | state.json served via /api/state | Works identically in any browser hitting the same server |
| No way to refresh data | hub.html fetches JSON on load + auto-refreshes every 60s | Fresh data automatically |
| Scheduler errors corrupting UI | JSON files can't break HTML | Robust, fault-tolerant design |

---

## Verification Checklist

After setup, verify:

- [ ] `D:\Claude\productivity\hub.html` exists
- [ ] `D:\Claude\productivity\sync.json`, `tasks.json`, `notes.json`, `state.json` all exist (even if empty)
- [ ] Open hub.html via `https://localhost:4243` (not as a raw `file://` path — the API calls need the server)
- [ ] Check browser console (F12) for no errors
- [ ] Stat cards show counts (0 is OK if sync hasn't run yet)
- [ ] Close an email → icon changes to "✓ Closed"
- [ ] Refresh page → closed email still shows as closed
- [ ] Open the same URL in a second browser → closed email still shows as closed there too (confirms server-side state, not per-browser)

---

## Debugging

### Problem: hub.html won't load
**Solution:** Check browser console (F12 → Console tab). If fetch fails, verify the server is running (`server.js`) and that sync.json/tasks.json/notes.json exist in the data directory.

### Problem: Data doesn't update
**Solution:** Wait for the 60s auto-refresh or click "⟲ Now". hub.html fetches JSON on every load and on that interval.

### Problem: Changes lost after refresh, or differ between browsers
**Solution:** Check that `/api/state` is reachable (open `https://localhost:4243/api/state` directly — it should return JSON). If it errors, `server.js` isn't running or `state.json` is corrupted.

### Problem: Scheduler didn't update JSON
**Solution:** Check notes.json to see last run. If missing, scheduler hasn't run yet. Set up the hourly scheduled task as per SETUP.md.

---

## Configuration

### Scheduler Skill Location
Use `HOURLY-SYNC-SKILL.md` as the prompt for your Cowork scheduled task — same file for Windows and Mac, just make sure the file paths inside it match your platform (`D:\Claude\productivity\` vs `~/Claude/productivity/`).

### Hub.html Configuration
hub.html ships with a small embedded FALLBACK data object (generic placeholder content) used only if the JSON fetch fails — e.g. when opened directly as a `file://` path instead of through the server. Real data always comes from sync.json/tasks.json/notes.json once the server is running.

### No Configuration Needed
- API keys: Handled by Claude Cowork (MS365 connector)
- Timezones: Scheduler converts UTC → your local timezone automatically (default IST — adjust in HOURLY-SYNC-SKILL.md if different)
- Local HTTPS: gen-cert.js / server.js create a self-signed certificate automatically if one doesn't exist

---

## Limitations & Notes

1. **Requires the local server running:** hub.html needs `server.js` running to fetch JSON and persist state — it won't work correctly opened as a bare file.
2. **No cloud sync:** Everything stays local; no data sent to Anthropic or third parties.
3. **Manual JSON edit:** You CAN manually edit sync.json, but the scheduler will overwrite it on its next run.
4. **No task deletion:** Tasks are never deleted, only marked Done (preserves history).

---

## Support

If something doesn't work:
1. Check browser console (F12)
2. Check notes.json for scheduler errors
3. Verify all files exist in your data directory
4. Check SETUP.md for any missed configuration steps
