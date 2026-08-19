# MS365 Productivity Hub

A self-hosted, local dashboard that syncs Outlook, Teams, and Calendar data via a Claude Cowork scheduler. Runs entirely on your own machine — no data leaves your device or goes through Anthropic/third-party servers.

Repo: **https://github.com/sandeeppachauri/Productivity-Hub-Tracker-MS-365**

## What's in this package

| File/Folder | Purpose |
|---|---|
| `hub.html` | The dashboard UI. Static — never modified automatically. |
| `server.js` | Local HTTP/HTTPS server that serves the hub and persists your state (`/api/state`) and manual task/note entries (`/save`). |
| `gen-cert.js` | Generates a self-signed SSL certificate (per-machine, run once). |
| `package.json` | Node dependencies (`node-forge`, `selfsigned`). |
| `start-background.ps1` / `.sh` | Starts the server in the background (Windows/Mac); only touches ports 4242/4243. |
| `stop-servers.ps1` / `.sh` | Stops the server. |
| `register-autostart.ps1` | Registers the server to auto-start on Windows login (task name `ProductivityHubServers`). |
| `start-server.bat` | Quick-start batch file for Windows (foreground, visible logs). |
| `sync.json`, `tasks.json`, `notes.json`, `state.json` | Empty data templates — populated by the scheduler and your own usage once set up. |
| `certs-README.txt` | Reminder to run `gen-cert.js` if the `certs/` folder is empty. |
| `INSTALLATION.md` | Fastest install path — `git clone` straight into place. |
| `SETUP.md` | Full step-by-step setup guide for Windows and Mac (manual file copy, plus everything after cloning too). |
| `ARCHITECTURE.md` | How the static-HTML/dynamic-JSON system works. |
| `HOURLY-SYNC-SKILL.md` | Prompt to paste into a Claude Cowork scheduled task for hourly MS365 sync. |
| `briefs/`, `logs/`, `certs/` | Empty folders created for you; populated at runtime (not tracked by git — create them yourself after cloning, see `INSTALLATION.md`). |

## Quick start

**Option A — clone the repo (fastest):**
Follow `INSTALLATION.md` — one `git clone` command puts every file in place, then you install dependencies, generate your cert, and start the server.

**Option B — manual file copy:**
Follow `SETUP.md` for your OS (Windows or Mac) if you received these files as a zip rather than cloning.

Either way, after the files are in place:
1. Read `ARCHITECTURE.md` to understand the data flow before customizing.
2. Set up the Cowork scheduled task using `HOURLY-SYNC-SKILL.md` (replace the placeholders inside it with your own connector ID, email, and vendor domains first).
3. Run the start script for your platform and open `https://localhost:4243`.

## Notes for recipients

- Each person must generate their **own** SSL certificate (`node gen-cert.js`) — do not reuse someone else's `certs/` folder, and never commit your `certs/` folder back to the repo.
- `sync.json`, `tasks.json`, `notes.json`, and `state.json` are intentionally empty templates in this package. They'll populate automatically once your scheduler runs and you start using the hub — don't commit your populated versions back either.
- User state (closed emails, completed tasks, flags) is stored server-side in `state.json` via the server's `/api/state` endpoint — **not** in browser localStorage — so it stays in sync across whatever browser you use.
- All paths in `SETUP.md`/`INSTALLATION.md` assume `D:\Claude\productivity` (Windows) or `~/Claude/productivity` (Mac) — adjust to your own folder location by editing `DATA_DIR` in `server.js` and `gen-cert.js`.
