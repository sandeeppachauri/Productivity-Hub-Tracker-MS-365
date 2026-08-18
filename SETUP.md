# ⚡ MS365 Productivity Hub — Complete Setup Guide

This guide walks you through setting up the entire Productivity Hub system with Claude Cowork scheduler integration. Follow ALL steps for your platform.

The person setting this up should have received a package of files (listed in **"Files you need"** below) alongside this guide. You are copying those finished files into place — you do **not** need to hand-type any code from this guide.

---

## 🏗️ ARCHITECTURE: Static HTML + Dynamic JSON (CRITICAL)

**KEY PRINCIPLE:** The hub.html file is **STATIC and NEVER modified by the scheduler**. Only JSON data files change.

**How it works:**
1. **hub.html** — Single static file, fetches data from JSON on every page load
2. **sync.json** — Updated hourly by scheduler (flagged emails, pending emails, calendar, teams, actions)
3. **tasks.json** — Updated by scheduler when new tasks are imported from Teams
4. **notes.json** — Updated by scheduler with run summaries (capped at 10 entries)
5. **state.json** — Stores your own actions (closed emails, completed tasks, closed flags, active tab). Persisted **server-side** via `server.js` — not in browser storage — so it's identical across Chrome, Edge, or any other browser/device pointed at the same server.

**Data flow:**
- **Scheduler** updates ONLY: sync.json, tasks.json, notes.json (hourly)
- **hub.html** loads → fetches all JSON files via `fetch()` → renders dynamically
- **User actions** (closed emails, completed tasks, marked flagged, active tab) → sent to `server.js` via `GET/POST /api/state` and written to `state.json`
- Manual task/note entries added in the hub → sent via `POST /save` and written to `tasks.json` / `notes.json`
- `state.json` persists across ALL browsers and devices that hit the same server
- No HTML rebuilding, no format conflicts, no overwrites
- The hub auto-refreshes its JSON every 60 seconds (visible countdown in the header), or click "⟲ Now" to refresh immediately

**Benefits:**
✅ HTML structure always preserved
✅ User changes always persist (server-side, not browser-only)
✅ Fresh data loads automatically every 60s, or on demand
✅ Scheduler can't corrupt the UI

---

## 📋 PREREQUISITES (Both Windows & Mac)

Before starting, ensure you have:

| Requirement | Check |
|-------------|-------|
| Node.js v18+ | `node --version` (should be v18.0.0 or higher) |
| npm v8+ | `npm --version` |
| Claude Desktop | Latest version from https://claude.ai/download |
| MS365 Account | Outlook, Teams, Calendar access |
| Administrator access | Required for certificate installation |

**Install Node.js if needed:**
- Windows: https://nodejs.org (download LTS)
- Mac: `brew install node` or https://nodejs.org

---

## 📦 FILES YOU NEED (share these with the other person)

Give the recipient this exact set of files — see the **"Files to share"** checklist at the bottom of this guide for the full list and why each one is needed. They drop all of them into one folder before starting Phase 1.

---

## 🪟 WINDOWS SETUP (Complete)

### PHASE 1 — Folder & File Structure

#### Step 1.1 — Create directory structure
```powershell
# Run as Administrator in PowerShell
New-Item -ItemType Directory -Force -Path "D:\Claude\productivity\briefs"
New-Item -ItemType Directory -Force -Path "D:\Claude\productivity\logs"
New-Item -ItemType Directory -Force -Path "D:\Claude\productivity\certs"
```

**Verify:** Check D:\Claude\productivity\ exists with three subdirectories

> If you'd rather use a different drive/folder, that's fine — `server.js` and `gen-cert.js` auto-detect the platform and default to `D:\Claude\productivity` on Windows / `~/Claude/productivity` on Mac. If you use a different path, edit the `DATA_DIR` constant near the top of both `server.js` and `gen-cert.js` to match.

#### Step 1.2 — Copy the package files into place
Copy every file from the shared package (see the file checklist below) into `D:\Claude\productivity\`. This includes `hub.html`, `server.js`, `gen-cert.js`, `package.json`, the `.ps1`/`.bat` scripts, and the starter JSON files (`sync.json`, `tasks.json`, `notes.json`, `state.json`) — these already ship as empty templates, so you do not need to create them by hand.

**Verify:** `Get-ChildItem -Path "D:\Claude\productivity" -File` shows all the files listed in the checklist below.

---

### PHASE 2 — Node.js & NPM Configuration

#### Step 2.1 — Install global MCP server
```powershell
npm install -g @modelcontextprotocol/server-filesystem
```

**Verify:** `npm list -g @modelcontextprotocol/server-filesystem`

#### Step 2.2 — Install local dependencies
From the copied `package.json` (which lists `node-forge` and `selfsigned`):
```powershell
npm install --prefix "D:\Claude\productivity"
```

**Verify:** `D:\Claude\productivity\node_modules\node-forge` folder exists

---

### PHASE 3 — Claude Desktop Configuration

#### Step 3.1 — Locate config file
Open: `C:\Users\<YOUR_USERNAME>\AppData\Roaming\Claude\claude_desktop_config.json`

#### Step 3.2 — Update MCP servers section
If the file is empty or missing mcpServers, add this complete config:

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "node",
      "args": [
        "C:\\Users\\<YOUR_USERNAME>\\AppData\\Roaming\\npm\\node_modules\\@modelcontextprotocol\\server-filesystem\\dist\\index.js",
        "D:\\Claude\\productivity"
      ]
    }
  }
}
```

**IMPORTANT:** Replace `<YOUR_USERNAME>` with your actual Windows username (e.g., `JohnDoe`)

#### Step 3.3 — Restart Claude Desktop
Fully quit Claude (system tray → right-click → Quit) and reopen it. Wait 10 seconds for MCP to load.

**Verify:** In Claude Desktop, you should see "filesystem" in the MCP status (usually shown as a connected icon)

---

### PHASE 4 — SSL Certificate Setup

#### Step 4.1 — Generate the certificate
`gen-cert.js` is already in your folder (copied in Phase 1) — it auto-detects the platform data directory and writes into `certs/`.
```powershell
cd D:\Claude\productivity
node gen-cert.js
```

**Verify:** Two files created:
- D:\Claude\productivity\certs\cert.pem
- D:\Claude\productivity\certs\key.pem

#### Step 4.2 — Trust the certificate (Run as Administrator)
```powershell
# Launch PowerShell as Administrator and run:
Import-Certificate -FilePath "D:\Claude\productivity\certs\cert.pem" -CertStoreLocation "Cert:\LocalMachine\Root"
```

**Verify:** Certificate is now trusted (Windows will not show SSL warnings)

> Note: `server.js` will also auto-generate a certificate on first run if one isn't found, so Step 4.1 is a safety net rather than strictly required — but running it explicitly first lets you trust the cert before the server starts serving HTTPS.

---

### PHASE 5 — Background Server Scripts

`start-background.ps1` and `stop-servers.ps1` are already included in your copied package — no need to create them. Notable behavior:
- `start-background.ps1` only stops whatever is already listening on ports 4242/4243 (not all Node processes system-wide), then starts `server.js` in the background and prints a status check for both ports.
- `stop-servers.ps1` stops all local `node` processes — if you run other Node apps on this machine, be aware it will stop those too.

#### Step 5.1 — Test the servers
```powershell
powershell -ExecutionPolicy Bypass -File "D:\Claude\productivity\start-background.ps1"
```

Wait a few seconds — the script itself checks and reports whether ports 4242 and 4243 came up — then open browser to: `https://localhost:4243`

**Verify:** Hub loads (may show SSL warning on first visit, that's normal — click Advanced → Proceed)

> **Quick alternative:** `start-server.bat` is also included for a simple foreground run (double-click it, or run from a terminal). It keeps a console window open showing server logs; closing the window stops the server. Use `start-background.ps1` instead if you want it to run silently in the background.

---

### PHASE 6 — Auto-Start on Windows Login

`register-autostart.ps1` is already included in your package.

#### Step 6.1 — Register auto-start (Run as Administrator)
```powershell
powershell -ExecutionPolicy Bypass -File "D:\Claude\productivity\register-autostart.ps1"
```

This registers a scheduled task named **`ProductivityHubServers`** that runs `start-background.ps1` at login (with automatic restart up to 3 times if it fails), and also starts the server immediately so you don't have to reboot to test it.

**Verify:** Task appears in Windows Task Scheduler as `ProductivityHubServers`

---

### PHASE 7 — Cowork Scheduler Configuration

#### Step 7.1 — Create the scheduled task
In Claude Desktop:
1. Go to **Cowork** → **Scheduled Tasks**
2. Click **+ New Scheduled Task**

#### Step 7.2 — Configure the scheduled task
Fill in:

**Task Name:**
```
MS365 Productivity Hub Sync
```

**Description:**
```
Hourly sync of Outlook emails, calendar, Teams messages, and tasks. Updates D:\Claude\productivity\sync.json, tasks.json, and notes.json automatically.
```

**Schedule:**
```
Every 1 Hour (or Every 15 minutes for more frequent updates)
```

**Prompt:** Copy the entire contents of `HOURLY-SYNC-SKILL.md` (included in your package) into the scheduled task's prompt field. Before pasting, replace the placeholder `<YOUR NAME>`, the MS365 connector ID, and your company's key vendor/client domains in the "Priority" rules with your own values.

#### Step 7.3 — Enable the scheduler
Click **Enable** to activate the scheduler. It will run automatically at the configured interval.

**Verify:**
- Check D:\Claude\productivity\notes.json — it should have entries after first run
- Scheduler shows "Last run" timestamp

---

### PHASE 8 — Final Setup & Testing

#### Step 8.1 — Verify all files exist
```powershell
Get-ChildItem -Path "D:\Claude\productivity" -File
```

Should show all files in the checklist at the bottom of this guide.

#### Step 8.2 — Open the hub
```powershell
Start-Process "https://localhost:4243"
```

**Verify:** Hub loads, shows KPI stat cards, and has all 6 tabs (Today, Week, Tasks, Mail, Teams, Notes)

#### Step 8.3 — Test persistence (cross-browser, server-side)
1. Mark a task as done in **Chrome**
2. Open the hub in **Edge** (or any other browser) pointed at the same `https://localhost:4243`
3. Task should still be marked done — this is read from `state.json` on the server via `/api/state`, not browser storage
4. Close an email in Edge; check Chrome — still closed

**Verify:** Data persists across all browsers because it lives in `state.json` on the server, not in localStorage.

#### Step 8.4 — Restart Claude Desktop
Close and reopen Claude Desktop completely. Wait 10 seconds.

**Verify:** Filesystem MCP status shows as connected

---

## 🍎 MAC SETUP (Complete)

### PHASE 1 — Folder & File Structure

#### Step 1.1 — Create directory structure
```bash
mkdir -p ~/Claude/productivity/briefs
mkdir -p ~/Claude/productivity/logs
mkdir -p ~/Claude/productivity/certs
```

#### Step 1.2 — Copy the package files into place
Copy every file from the shared package (see the checklist below) into `~/Claude/productivity/`. This includes `hub.html`, `server.js`, `gen-cert.js`, `package.json`, the `.sh` scripts, and the starter JSON files — these ship as empty templates already.

```bash
chmod +x ~/Claude/productivity/start-background.sh
chmod +x ~/Claude/productivity/stop-servers.sh
```

**Verify:** `ls -la ~/Claude/productivity/` shows every file in the checklist below.

---

### PHASE 2 — Node.js & NPM Configuration

#### Step 2.1 — Install global MCP server
```bash
npm install -g @modelcontextprotocol/server-filesystem
```

**Verify:** `npm list -g @modelcontextprotocol/server-filesystem`

#### Step 2.2 — Install local dependencies
```bash
npm install --prefix ~/Claude/productivity
```

**Verify:** `ls ~/Claude/productivity/node_modules/node-forge` exists

---

### PHASE 3 — Claude Desktop Configuration

#### Step 3.1 — Locate config file
```bash
open ~/Library/Application\ Support/Claude/claude_desktop_config.json
```

(Or use your editor: `nano` or `vim`)

#### Step 3.2 — Update MCP servers section
Replace entire file with:

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "node",
      "args": [
        "/usr/local/lib/node_modules/@modelcontextprotocol/server-filesystem/dist/index.js",
        "/Users/<YOUR_USERNAME>/Claude/productivity"
      ]
    }
  }
}
```

**NOTE for Apple Silicon (M1/M2/M3):** Use `/opt/homebrew/lib/node_modules/...` instead if the above path doesn't exist.

**IMPORTANT:** Replace `<YOUR_USERNAME>` with your actual Mac username

#### Step 3.3 — Restart Claude Desktop
Fully quit Claude (Cmd+Q) and reopen. Wait 10 seconds for MCP to load.

**Verify:** Filesystem MCP shows as connected

---

### PHASE 4 — SSL Certificate Setup

#### Step 4.1 — Generate the certificate
```bash
cd ~/Claude/productivity
node gen-cert.js
```

**Verify:** Two files created:
- `~/Claude/productivity/certs/cert.pem`
- `~/Claude/productivity/certs/key.pem`

#### Step 4.2 — Trust the certificate
```bash
sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain ~/Claude/productivity/certs/cert.pem
```

Enter your Mac password when prompted.

**Verify:** Certificate is trusted (Safari won't show SSL warnings)

---

### PHASE 5 — Background Server Scripts

`start-background.sh` and `stop-servers.sh` are already in your copied package. Notable behavior:
- `start-background.sh` only kills whatever is listening on ports 4242/4243 (via `lsof`), not all Node processes, then starts `server.js` in the background and reports status for both ports.
- `stop-servers.sh` also only targets ports 4242/4243 (safe to run alongside other Node apps).

#### Step 5.1 — Test the servers
```bash
bash ~/Claude/productivity/start-background.sh
```

The script checks port status itself; once it reports HTTPS running, open: `https://localhost:4243`

**Verify:** Hub loads successfully

---

### PHASE 6 — Auto-Start on Mac Login

#### Step 6.1 — Create LaunchAgent
Create file: `~/Library/LaunchAgents/com.claude.productivity.plist`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.claude.productivity</string>
    <key>Program</key>
    <string>/bin/bash</string>
    <key>ProgramArguments</key>
    <array>
        <string>/bin/bash</string>
        <string>/Users/<YOUR_USERNAME>/Claude/productivity/start-background.sh</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>StandardOutPath</key>
    <string>/Users/<YOUR_USERNAME>/Claude/productivity/logs/launchagent.log</string>
    <key>StandardErrorPath</key>
    <string>/Users/<YOUR_USERNAME>/Claude/productivity/logs/launchagent-error.log</string>
</dict>
</plist>
```

**IMPORTANT:** Replace `<YOUR_USERNAME>` with your actual Mac username

#### Step 6.2 — Load the LaunchAgent
```bash
launchctl load ~/Library/LaunchAgents/com.claude.productivity.plist
```

**Verify:** `launchctl list | grep claude` shows the service

#### Step 6.3 — Test auto-start
Restart your Mac. The server should start automatically within 30 seconds of login.

**Verify:** `https://localhost:4243` loads after restart

---

### PHASE 7 — Cowork Scheduler Configuration

#### Step 7.1 — Create the scheduled task
In Claude Desktop:
1. Go to **Cowork** → **Scheduled Tasks**
2. Click **+ New Scheduled Task**

#### Step 7.2 — Configure the scheduled task
Fill in:

**Task Name:**
```
MS365 Productivity Hub Sync
```

**Description:**
```
Hourly sync of Outlook emails, calendar, Teams messages, and tasks. Updates ~/Claude/productivity/sync.json, tasks.json, and notes.json automatically.
```

**Schedule:**
```
Every 1 Hour (or Every 15 minutes for more frequent updates)
```

**Prompt:** Copy the entire contents of `HOURLY-SYNC-SKILL.md` (paths use `~/Claude/productivity/` instead of `D:\Claude\productivity\` — update the file paths in the copied prompt accordingly, along with your name, connector ID, and vendor domains).

#### Step 7.3 — Enable the scheduler
Click **Enable** to activate. It will run automatically.

**Verify:**
- Check `~/Claude/productivity/notes.json` — should have entries after first run
- Scheduler shows "Last run" timestamp

---

### PHASE 8 — Final Setup & Testing

#### Step 8.1 — Verify all files
```bash
ls -la ~/Claude/productivity/
```

Should show every file in the checklist below.

#### Step 8.2 — Open the hub
```bash
open https://localhost:4243
```

**Verify:** Hub loads with all 6 tabs

#### Step 8.3 — Test persistence (server-side, not localStorage)
1. Mark a task as done
2. Refresh the page (or wait for the 60s auto-refresh)
3. Task should still be marked done — this comes from `state.json` via the server's `/api/state` endpoint

**Verify:** Persistence survives a full page reload and works across different browsers hitting the same server.

#### Step 8.4 — Restart Claude Desktop
Cmd+Q to quit, then reopen. Wait 10 seconds.

**Verify:** Filesystem MCP connected

---

## ✅ COMPLETE FILE STRUCTURE

After all phases, your folder should contain:

```
D:\Claude\productivity\          (Windows) or ~/Claude/productivity/ (Mac)
├── hub.html                     ← The dashboard (open in browser) — STATIC, never modified
├── server.js                    ← HTTP(S) server with /api/state and /save endpoints
├── gen-cert.js                  ← SSL cert generator (auto-detects platform data dir)
├── package.json                 ← Node dependencies (node-forge, selfsigned)
├── start-background.ps1         ← Windows: start servers in background (port-aware)
├── start-background.sh          ← Mac: start servers in background (port-aware)
├── start-server.bat             ← Windows: quick foreground start (double-click)
├── stop-servers.ps1             ← Windows: stop servers
├── stop-servers.sh              ← Mac: stop servers (port-aware)
├── register-autostart.ps1       ← Windows: auto-start setup (Task Scheduler)
├── sync.json                    ← Auto-synced MS365 data (emails, calendar, teams) — starts empty
├── tasks.json                   ← Task list from Teams actions — starts empty
├── notes.json                   ← Scheduler run summaries (last 10 runs) — starts empty
├── state.json                   ← User state (closed emails, completed tasks, flags, active tab) — persists across browsers via server API
├── node_modules/
│   ├── node-forge/              ← SSL library
│   └── selfsigned/              ← SSL fallback library
├── certs/
│   ├── cert.pem                 ← SSL certificate (generated per-machine)
│   ├── key.pem                  ← SSL private key (generated per-machine)
│   └── certs-README.txt         ← Reminder to run gen-cert.js if certs are missing
├── briefs/                      ← Morning brief files (optional, currently unused by hub.html)
└── logs/
    ├── server.log
    └── server-error.log
```

**KEY ARCHITECTURE:**
- `hub.html` is **STATIC** — scheduler NEVER modifies it
- `sync.json`, `tasks.json`, `notes.json` are updated by the scheduler hourly
- `state.json` stores user actions and persists across all browsers/devices via the server's `/api/state` endpoint — **not** browser localStorage
- hub.html fetches all JSON on load and auto-refreshes every 60 seconds
- Manual task/note additions from the hub UI go through `POST /save`

---

## 🔍 TROUBLESHOOTING

| Issue | Windows Solution | Mac Solution |
|-------|------------------|--------------|
| Server won't start | Run `start-background.ps1` as Administrator, or double-click `start-server.bat` for a foreground run with visible logs | Run `bash ~/Claude/productivity/start-background.sh` |
| HTTPS SSL error | Re-run `gen-cert.js` and trust again | Re-run `gen-cert.js` and run security command again |
| Hub shows 404 | Check server.log in logs/ folder | Check server.log in logs/ folder |
| Filesystem MCP not connected | Restart Claude Desktop fully (system tray → Quit) | Cmd+Q to quit Claude, then reopen |
| Scheduler not running | Check Cowork → Scheduled Tasks is enabled | Same as Windows |
| Scheduler not updating files | Check sync.json timestamp, verify MCP is connected | Same as Windows |
| Data not persisting across browsers | Check state.json exists; open `https://localhost:4243/api/state` directly and confirm it returns JSON (not an error) | Same as Windows |
| POST /save returns 403 | The file name isn't in server.js's allowed list (`tasks.json`, `notes.json`, `sync.json`, `state.json`) — check for typos | Same as Windows |
| stop-servers kills unrelated Node apps (Windows) | `stop-servers.ps1` stops ALL `node` processes on the machine — if that's a problem, manually kill only the PIDs on ports 4242/4243 instead | Not an issue on Mac — `stop-servers.sh` only targets those two ports |

---

## 📞 VERIFICATION CHECKLIST

- [ ] Node.js v18+ installed (`node --version`)
- [ ] npm packages installed (`npm list -g @modelcontextprotocol/server-filesystem`)
- [ ] Claude Desktop has filesystem MCP configured
- [ ] SSL certificate generated and trusted
- [ ] Server starts without errors
- [ ] Hub loads at https://localhost:4243
- [ ] Auto-start task registered (Windows Task Scheduler `ProductivityHubServers`, or Mac LaunchAgent)
- [ ] Claude Cowork scheduled task created and enabled, using `HOURLY-SYNC-SKILL.md` as the prompt
- [ ] First sync completed (check notes.json)
- [ ] Task persistence works across browsers (mark task done in one browser, confirm it shows done in another)

---

## 🚀 DAILY USAGE

1. **Servers auto-start** on login (after registering auto-start)
2. **Open hub** in browser: `https://localhost:4243`
3. **Scheduler syncs** automatically every 1 hour
4. **Hub auto-refreshes** its data every 60 seconds (or click "⟲ Now")
5. **Edit tasks/notes** directly in the hub — changes save to the server instantly
6. **Monitor performance** in Cowork → Scheduled Tasks

**That's it!** Your Productivity Hub is now fully set up and running. 🎉

---

## 📤 FILES TO SHARE WITH THE OTHER PERSON

Send exactly these files as one package (a zip of the folder works well). Do **not** include your own `certs/`, `state.json` contents, or populated `sync.json`/`tasks.json`/`notes.json` — each person should start with empty templates and generate their own certificate.

| # | File | Why they need it |
|---|------|-------------------|
| 1 | `hub.html` | The dashboard itself — static, opens in browser |
| 2 | `server.js` | Local HTTPS/HTTP server, serves the hub and the `/api/state` + `/save` endpoints |
| 3 | `gen-cert.js` | Generates their own self-signed SSL certificate |
| 4 | `package.json` | Declares the `node-forge` and `selfsigned` dependencies for `npm install` |
| 5 | `start-background.ps1` | Windows: starts the server hidden in the background |
| 6 | `start-background.sh` | Mac: starts the server in the background |
| 7 | `start-server.bat` | Windows: quick foreground start alternative |
| 8 | `stop-servers.ps1` | Windows: stops the server |
| 9 | `stop-servers.sh` | Mac: stops the server |
| 10 | `register-autostart.ps1` | Windows: registers the server to auto-start on login |
| 11 | `sync.json` (empty template) | Placeholder the scheduler will populate hourly |
| 12 | `tasks.json` (empty template) | Placeholder for the task list |
| 13 | `notes.json` (empty template) | Placeholder for scheduler run summaries |
| 14 | `state.json` (empty template) | Placeholder for their own user state |
| 15 | `certs-README.txt` | One-line reminder to run `gen-cert.js` |
| 16 | `SETUP.md` (this file) | The setup instructions |
| 17 | `README.md` | Package overview / quick start |
| 18 | `ARCHITECTURE.md` | Explains the data flow in depth |
| 19 | `HOURLY-SYNC-SKILL.md` | The prompt they paste into their Claude Cowork scheduled task |

They should **not** need to write or hand-copy any code from this guide — every file above is ready to drop into their `Claude/productivity` folder as-is (aside from the placeholders noted in each phase, like their Windows/Mac username and MS365 connector ID).
