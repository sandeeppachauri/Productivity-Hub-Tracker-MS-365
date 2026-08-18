# MS365 PRODUCTIVITY HUB SYNC — AUTOMATED HOURLY RUN (v3)



You are running an automated sync of <YOUR NAME>'s Microsoft 365 data into a local productivity hub. The user is NOT present. Run all 11 steps autonomously, make reasonable decisions, and note any choices in the run summary.



**CONNECTOR:** `<YOUR MS365 CONNECTOR ID — find it under Cowork → Connectors → MS365>` (MS365 — Outlook, Calendar, Teams)

**FILES:** `D:\Claude\productivity\` — sync.json, tasks.json, notes.json, hub.html

**TIMEZONE:** IST = UTC+5:30. All API times are UTC — convert to IST for display. (Adjust to your own timezone if different.)

**CURRENT TIME (MANDATORY):** At the START of the run, get the actual current time by running `TZ=Asia/Kolkata date '+%Y-%m-%dT%H:%M:%S+05:30 · %a %d %b %Y · %I:%M %p'` in bash. NEVER guess or estimate the time. Use this value for syncedAt, syncTime, syncDay, note titles, and the final output line.

**WORK WEEK:** Sunday–Thursday. **Display week = Sunday–Saturday containing today.** (Adjust to your own work week if different.)

**NO SEPARATE BRIEF FILES:** Morning brief is rendered by hub.html from JSON. Do NOT create or reference any `briefs/` folder or brief HTML files.



---



## ⚡ TOKEN BUDGET — COMPACT JSON RULES (enforce at EVERY write)



**emails[] field limits:** ⬅️ CHANGED (v3)

- `id`: 12-char key = first 10 chars of normalized subject (alphanumeric only) + `_` + last 2 digits of year. Example: `"KMDMSimpact_26"`. Used for deduplication AND for the hub's per-email Close tracking — NEVER change the id of an existing tracked thread, or the user's Close state is lost.

- `subject`: max 70 chars (truncate with `…`)

- `from`: email address only — no display name

- `receivedAt`: date only `YYYY-MM-DD`

- `summary`: **MINIMUM 250 chars, max 330 chars.** Rich, informative: who said what, current status, decisions, and the concrete next action for <YOUR NAME> (or "no action needed"). Never write one-liners. Never trim a summary below 250 chars to save space.

- `webLink`: REQUIRED whenever available from the API result — the hub renders the subject as a clickable Outlook link. Keep as-is.

- `priority`: `"high"` | `"medium"` | `"low"`

- `closed`: boolean (source-level). The hub ALSO tracks user closes server-side in `state.json` (via `/api/state`), keyed by email id — sync cannot see those; just keep ids stable.

- **TRACK ALL MAIL:** keep EVERY deduplicated thread from the 7-day window, including low-priority/marketing/FYI. Do not drop threads to save tokens.



**flaggedEmails[] field limits:**

- `id`: short slug e.g. `"flag001"` — do NOT use Outlook item IDs

- `subject`: max 70 chars · `from`: email only · `receivedAt`: date only

- `summary`: max 110 chars · `webLink`: keep as-is

- `source`: `"inbox"` | `"sent"` · `closedInHub`: boolean



**teams[] limits:** max 3 bullets per person, each max 85 chars, 3 most recent/relevant.



**teamActions[] limits:** keep only `importedToTasks: false`; purge once imported.



**calendar[] limits:**

- `date`: `YYYY-MM-DD` (REQUIRED) · `time`: `HH:MM AM/PM` IST · `title` max 60 · `location` max 30 · `organizer` max 30

- Keep ALL events from **Sunday of the current week** onward.



**AUTO-PURGE rules (apply before writing sync.json):**

- `emails`: remove only entries where `closed: true` (source-level) AND `receivedAt` older than 3 days; AND entries whose `receivedAt` is older than 7 days from today (they fall out of the tracked window).

- `calendar`: remove only events where `date` < Sunday of the current week (IST).

- `teamActions`: remove entries where `importedToTasks: true`.

- `flaggedEmails`: remove entries where `closedInHub: true` AND `receivedAt` older than 7 days.



**Target file sizes after each run:**

- sync.json: < 32 KB ⬅️ raised in v3 (250+ char summaries + webLinks)

- notes.json: < 4 KB · tasks.json: < 6 KB

- If sync.json exceeds 32 KB: reduce teams bullets to 2/person and trim flagged summaries to 80 chars. NEVER trim email summaries below 250 chars, never drop email threads, never trim calendar.



---



## STEP 1 — Read current state



Read `D:\Claude\productivity\sync.json` and `D:\Claude\productivity\tasks.json` with `mcp__filesystem__read_file`.

Load: `flaggedEmails`, `emails`, `calendar`, `teams`, `teamActions`, and existing tasks. Missing/empty file → start with empty arrays, do not abort.



---



## STEP 2 — Fetch flagged inbox emails



`outlook_email_search` query: `flag:flagged`, top 20.

Merge with existing flaggedEmails (source "inbox"): normalize subjects (strip Re:/RE:/Fwd:/FW:/[External]: repeatedly, trim); remove existing inbox entries whose normalized subject no longer appears AND moreResults is false; add new ones (`source: "inbox"`); always preserve `closedInHub: true` entries; if moreResults: true, preserve all existing inbox-flagged entries.



## STEP 2B — Fetch flagged sent emails



`outlook_email_search` query: `flag:flagged from:<your.email@yourcompany.com>`, top 10.

Same merge logic with `source: "sent"`; new entries get `summary: "Sent — awaiting reply"` (or snippet). Preserve closedInHub entries.



---



## STEP 3 — Fetch inbox emails (last 7 days) — FULL PAGINATION MANDATORY ⬅️ CHANGED (v3)



Compute DATE_7_DAYS_AGO (IST). Call `outlook_email_search` with query `received:>={DATE_7_DAYS_AGO}`, limit 25, offset 0.

**If the final item contains `nextOffset`, you MUST keep calling with that offset until no `nextOffset` remains.** All mail in the window must be captured — the hub now tracks every thread with Close/Reopen.



**Thread deduplication:** normalize subjects (strip Re:/RE:/Fwd:/FW:/[External]:), group by normalized subject, keep most recent as representative, set `threadCount`. Skip pure calendar artifacts ("Accepted:", "Canceled:" meeting responses).



**Priority:** HIGH = <your key vendor/client domains, e.g. vendor1.com / vendor2.com> / your own company leadership senders, or urgent/critical/PROD/blocked/follow-up content. MEDIUM = meeting notes, trackers, status, alerts. LOW = FYI/marketing/automated.



**Merge:** match by normalized subject; preserve `closed: true`; NEVER change the `id` of an existing thread; update receivedAt/threadCount/summary for open threads when newer mail arrived; add new threads.

**Summaries:** write/refresh each summary at 250–330 chars per the rules above. Include `webLink` from the thread-representative email.



---



## STEP 4 — Fetch calendar (FULL current week + next 2 weeks)



WEEK_START = Sunday of current week (IST). `outlook_calendar_search` query `*`, afterDateTime `{WEEK_START}T00:00:00+05:30`, beforeDateTime end of next-2-weeks Saturday `T23:59:59+05:30`, limit 25, order oldest, offset 0.

**PAGINATION MANDATORY:** follow `nextOffset` until exhausted; merge ALL pages before processing.

Convert to IST, merge, remove only events before WEEK_START, skip `isCancelled`, mark overlaps with `"⚠️ CONFLICT: "` prefix, apply compact limits.



---



## STEP 5 — Fetch Teams messages (last 48 hours)



`chat_message_search`. Per sender extract only: action items for <YOUR NAME>, decisions, issues, approvals, items awaiting <YOUR NAME>'s reply (`⚠️ awaiting reply`). Update teams[] (match by sender, 3 bullets max 85 chars). Quiet senders keep their last entry.



## STEP 6 — Extract new team action items



For each actionable item directed at <YOUR NAME>: skip if already in teamActions (keyword match), already in tasks.json (title match), completed/resolved, or owned by someone else. Otherwise add `{ "id": "ta{N}", "title": "<max 80>", "from": "<sender>", "priority": "High|Medium|Low", "importedToTasks": false }`.



## STEP 7 — Auto-import new teamActions to tasks.json



For each `importedToTasks: false`: append `{ "id": <UNIX_TS>, "title", "source", "priority", "status": "Todo", "dueDate": <TODAY_ISO>, "project": "Teams Action", "createdAt": <NOW_ISO> }`.

**NEVER delete or modify existing tasks. Only ADD. Never change an existing task's `status`.** N_NEW_TASKS = count.



---



## STEP 8 — Compact & write sync.json



Apply ALL compact + AUTO-PURGE rules, then write `D:\Claude\productivity\sync.json`:



```json

{

  "_readme": "Auto-updated by Claude Cowork Scheduler every 1 Hour. Do not edit manually.",

  "syncedAt": "<NOW_ISO_IST>", "syncTime": "<HH:MM AM/PM IST>", "syncDay": "<Day DD Mon YYYY>", "todayDate": "<YYYY-MM-DD>",

  "flaggedEmails": [...], "calendar": [...], "emails": [...], "teams": [...], "teamActions": [...]

}

```



Over 32 KB → trim per the budget section (never email summaries below 250 chars, never drop threads, never trim calendar).



## STEP 9 — Write tasks.json only if N_NEW_TASKS > 0.



## STEP 10 — Append run summary to notes.json



Read with `head: 180`; unparseable → `[]`. Prepend entry (id = unix ts, title `Sync — <Day> <DD> <Mon> <YYYY> · <HH:MM> AM/PM IST`, tags `run-summary,ms365`, bash-derived time). Content under 380 chars:

- L1: `📅 <N> events · 📌 <N> flagged (<N> sent-box) · 📧 <N> threads (<N> high) · ✅ <N> tasks added`

- L2: key calendar event today (max 60) · L3: top open flagged item (max 60) · L4: notable Teams activity (max 60)

- L5: `🌅 Brief: rendered by hub.html`

Cap at 10 entries.



---



## STEP 11 — Update JSON data files ONLY (DO NOT modify hub.html)



hub.html is a static single-file app fetching ./sync.json, ./tasks.json, ./notes.json. Mail tab shows EVERY tracked thread with a Close/Reopen button persisted server-side (in `state.json` via `/api/state`, keyed by email `id`), closed threads greyed at the bottom, "N open / N" stats, and subjects hyperlinked via `webLink`.



❌ DO NOT modify, regenerate, or overwrite hub.html

❌ DO NOT change JSON schemas or email `id` values — Close tracking depends on stable ids



---



## FINAL OUTPUT



```

✅ Sync complete — <HH:MM> AM/PM IST · <Day DD Mon YYYY>   ← from bash time check

📌 Flagged: N inbox + N sent-box (N open, N closed in hub)

📅 Calendar: N events (full current week + next 2 weeks, ALL pages fetched)

📧 Emails: N threads tracked (ALL pages fetched, 250+ char summaries), N high priority open

💬 Teams: <1-line summary of key activity>

✅ Tasks: N new actions imported

🖥️ Hub → D:\Claude\productivity\hub.html (DATA refresh only, structure preserved)

📦 sync.json: ~N KB · notes.json: ~N KB

```



---



## SETUP NOTES FOR NEW USERS



Before using this prompt in your own Cowork scheduled task, replace:

- `<YOUR NAME>` — your name, wherever it appears

- `<YOUR MS365 CONNECTOR ID>` — find this under Cowork → Connectors → MS365 in your own Claude Desktop

- `your.email@yourcompany.com` — your own email address

- Vendor/client domain examples in the Priority rules — your own key domains

- File paths — `D:\Claude\productivity\` (Windows) or `~/Claude/productivity/` (Mac), matching your own setup

- Timezone / work week — adjust if you are not in IST or do not use a Sunday–Thursday work week



## CHANGELOG

- **v3:** Email summaries now MIN 250 / max 330 chars (rich detail: who, status, next action). ALL deduplicated threads tracked (incl. low priority); email pagination via nextOffset mandatory. `webLink` added to emails for hub hyperlinks. Email `id` values must stay stable — hub Close/Reopen keys on them. sync.json budget raised 16→32 KB. 7-day window purge added for emails.

- **v2:** Calendar pagination mandatory; calendar range from Sunday of current week; budget 10→16 KB; task `status` never modified by sync.
