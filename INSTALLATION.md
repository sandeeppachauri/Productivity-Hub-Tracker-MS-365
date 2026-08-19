# ⚡ Installation Guide — Clone & Run

This is the fastest way to install the MS365 Productivity Hub: clone the repo directly into place instead of downloading and copying individual files. Everything else (SSL cert, Claude Desktop MCP config, Cowork scheduler) is exactly the same as `SETUP.md` — this file just replaces the "copy files manually" step with a `git clone`.

Repo: **https://github.com/sandeeppachauri/Productivity-Hub-Tracker-MS-365**

---

## 📋 Prerequisites

| Requirement | Check |
|---|---|
| Git | `git --version` |
| Node.js v18+ | `node --version` |
| npm v8+ | `npm --version` |
| Claude Desktop | Latest version from https://claude.ai/download |
| MS365 Account | Outlook, Teams, Calendar access |
| Administrator access | Required for certificate installation |

**Install Git if needed:**
- Windows: https://git-scm.com/download/win
- Mac: `brew install git` or https://git-scm.com/download/mac

**Install Node.js if needed:**
- Windows: https://nodejs.org (download LTS)
- Mac: `brew install node` or https://nodejs.org

---

## 🪟 WINDOWS — Clone Install

```powershell
# Run in PowerShell
git clone https://github.com/sandeeppachauri/Productivity-Hub-Tracker-MS-365.git "D:\Claude\productivity"
cd "D:\Claude\productivity"

# Create the folders the app expects (git doesn't track empty folders)
New-Item -ItemType Directory -Force -Path "D:\Claude\productivity\briefs" | Out-Null
New-Item -ItemType Directory -Force -Path "D:\Claude\productivity\logs" | Out-Null
New-Item -ItemType Directory -Force -Path "D:\Claude\productivity\certs" | Out-Null

# Install dependencies (node-forge, selfsigned)
npm install --prefix "D:\Claude\productivity"

# Generate your own SSL certificate
node gen-cert.js
```

**Trust the certificate (run PowerShell as Administrator):**
```powershell
Import-Certificate -FilePath "D:\Claude\productivity\certs\cert.pem" -CertStoreLocation "Cert:\LocalMachine\Root"
```

**Start the server:**
```powershell
powershell -ExecutionPolicy Bypass -File "D:\Claude\productivity\start-background.ps1"
```

Then open `https://localhost:4243` in your browser (click "Advanced → Proceed" on the first visit).

**Register auto-start on login (run as Administrator, optional):**
```powershell
powershell -ExecutionPolicy Bypass -File "D:\Claude\productivity\register-autostart.ps1"
```

> If you'd rather install to a different folder than `D:\Claude\productivity`, clone to that path instead, then edit the `DATA_DIR` constant near the top of `server.js` and `gen-cert.js` to match.

---

## 🍎 MAC — Clone Install

```bash
git clone https://github.com/sandeeppachauri/Productivity-Hub-Tracker-MS-365.git ~/Claude/productivity
cd ~/Claude/productivity

# Create the folders the app expects
mkdir -p ~/Claude/productivity/briefs
mkdir -p ~/Claude/productivity/logs
mkdir -p ~/Claude/productivity/certs

# Install dependencies
npm install --prefix ~/Claude/productivity

# Make the scripts executable
chmod +x ~/Claude/productivity/start-background.sh
chmod +x ~/Claude/productivity/stop-servers.sh

# Generate your own SSL certificate
node gen-cert.js
```

**Trust the certificate:**
```bash
sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain ~/Claude/productivity/certs/cert.pem
```

**Start the server:**
```bash
bash ~/Claude/productivity/start-background.sh
```

Then open `https://localhost:4243` in your browser.

**Auto-start on login (optional):** follow the LaunchAgent steps in `SETUP.md` Phase 6 (Mac section) — same steps regardless of install method.

---

## 🔧 After cloning: the parts that are identical to a manual install

Everything below is unchanged from `SETUP.md` — cloning only replaces how the files get onto your machine, not what you do with them afterward:

1. **Claude Desktop filesystem MCP config** — point it at your cloned folder (`SETUP.md` Phase 3, both OS sections).
2. **Cowork scheduled task** — create it in Claude Desktop (Cowork → Scheduled Tasks), and paste the contents of `HOURLY-SYNC-SKILL.md` as the prompt. Before pasting, replace the placeholders inside it: `<YOUR NAME>`, `<YOUR MS365 CONNECTOR ID>` (find yours under Cowork → Connectors → MS365), your own email, your own key vendor/client domains, and file paths if you installed somewhere other than the defaults above.
3. **Verification checklist** — same as `SETUP.md`'s: hub loads at `https://localhost:4243`, all 6 tabs render, marking a task done in one browser shows as done in another (confirms server-side `state.json` persistence is working), and `notes.json` gets an entry after the scheduler's first run.

---

## ⚠️ Important — before you make any commits back to this repo

If you plan to `git commit`/`git push` changes back (rather than just cloning and running locally), be careful not to commit anything personal:

- **Never commit `certs/`** — each person must generate their own SSL certificate; committing yours would let anyone who clones the repo impersonate your local server.
- **Never commit your populated `sync.json`, `tasks.json`, `notes.json`, or `state.json`** once the scheduler starts writing real data — these ship as empty templates intentionally.
- **Never commit `node_modules/`** or `logs/`.
- **Put your own MS365 connector ID** only in your local Cowork scheduled task prompt — never paste it into a file you intend to commit.

There is currently no `.gitignore` in this repo, so none of the above is blocked automatically — check `git status` before every commit, or add one:

```
node_modules/
certs/
logs/
*.pem
sync.json
tasks.json
notes.json
state.json
```

(If you add that `.gitignore`, keep the four JSON files' empty-template versions in the repo's initial commit so a fresh clone still has something to start from — the ignore rule only stops *future* changes to those files from being tracked, via `git update-index --assume-unchanged <file>` or by removing them from tracking with `git rm --cached <file>` first.)

---

## 🔍 Troubleshooting clone-specific issues

| Issue | Solution |
|---|---|
| `git clone` fails with "destination path already exists and is not empty" | Choose an empty target folder, or clone to a temp folder and copy contents into place |
| Folders like `briefs/`, `logs/`, `certs/` are missing after clone | Git doesn't track empty folders — create them manually with the commands above |
| `npm install` fails | Confirm Node.js v18+ is installed (`node --version`) and you're running the command from inside the cloned folder |
| Want to update to the latest version later | `cd` into the folder and run `git pull` — this won't touch your `certs/`, `state.json`, etc. as long as you haven't manually edited the tracked template files in a conflicting way |

For everything else — SSL warnings, MCP not connecting, scheduler not syncing — see the Troubleshooting table in `SETUP.md`.
