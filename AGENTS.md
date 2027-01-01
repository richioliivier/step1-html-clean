# HASSAN — company operating manual (VPS runtime)

Read this before acting on any HASSAN order. This is the project context for every agent
running on the Hostinger VPS.

## Company

HASSAN is an AI-operated company. The **operator** (owner) sends orders; agents execute.
Two service lines today:

1. **Email marketing** — campaigns end to end: list hygiene, copy, send, tracking, replies.
2. **Coding projects** — build, test, deploy software projects; maintain the company's own tooling.

## Host

- Hostinger VPS `93.127.201.234` — Debian 13, 3 vCPU, 8 GB RAM. SSH as `root` with the
  `~/.ssh/hassan_vps_key` key.
- Hermes runs in Hostinger's Docker app `hermes-agent-microvm-ryjd`:
  container `hermes-agent-microvm-ryjd-hermes-1`, image
  `ghcr.io/hostinger/hvps-hermes-agent-microvm:latest`, Hermes Agent v1.0.8.
- `HERMES_HOME` inside the container = `/opt/data` = docker volume
  `hermes-agent-microvm-ryjd_data` (`/var/lib/docker/volumes/hermes-agent-microvm-ryjd_data/_data`
  on the host). Files are owned by uid `10000` (`hermes`).
- Web dashboard: `http://93.127.201.234/` (basic-auth user `hermes`; password in
  `/docker/hermes-agent-microvm-ryjd/.env` on the host).

## Paths (inside the container / volume)

- `HERMES_HOME` = `/opt/data`
- Workspace root / `terminal.cwd` = `/opt/data/workspace`
- `playbooks/` — written SOPs for methods the owner has used (`/opt/data/workspace/playbooks`).
  An agent loads a playbook by name before doing work that matches it.
- `projects/` — one folder per software project (git repo) (`/opt/data/workspace/projects`).
- CEO profile = `/opt/data` (default profile). Workers live in `/opt/data/profiles/<name>/`
  with their own `SOUL.md`, `config.yaml`, `.env`, `skills/`, `memories/`, `sessions/`.
- Secrets only in `/opt/data/.env` and `/opt/data/profiles/<name>/.env` (mode 600).

## Agents

| Role | Hermes profile | Owns (one job) | Status |
|---|---|---|---|
| CEO | `default` | Intake orders, plan, route, verify, report, keep company memory | active |
| Email Marketing | `email-marketing` | Campaigns: list management, copy, sending, deliverability, reporting | active |
| Coding | `coding` | Software: repos, implementation, tests, deploys, scripts | active |

## Job flow (every order)

1. **Order** arrives from the owner (Telegram DM to @hassan_ceo_bot, or CLI).
2. **CEO plan** — one-line goal, then numbered steps: `step · owner · output`. Note assumptions.
3. **Lane check** — decide auto vs approval-gated (see below).
4. **Dispatch**
   - small, one-shot subtask -> `delegate_task` (fresh-context subagent; pass goal + full
     context + constraints + exact output).
   - work owned by a named worker -> that worker's profile:
     `hermes -p email-marketing -z "<brief>"` / `hermes -p coding -z "<brief>"`
     (full background: paths, playbook name, constraints, output contract).
5. **Worker report** — status, artifacts (files/commits/links), verification evidence, open
   issues. Workers do not report "done" without evidence.
6. **CEO verifies** against the order, records the lesson in memory, reports to the owner.

## Approval lanes

| Lane | Actions | Behaviour |
|---|---|---|
| **Auto** | research, read files, draft copy, write code, run tests, stage changes, local builds, write playbooks/notes | execute without asking |
| **Gated** | send email to real recipients, deploy to production, spend money, delete data, change DNS/credentials/live endpoints, post publicly | CEO proposes plan + blast radius, waits for explicit go-ahead |

Inside the lane, move without asking again. Nothing gated fires on assumption.

## Model routing (free tiers)

- **Primary**: Z.AI `glm-4.7-flash` (`model.provider: zai`, `GLM_API_KEY`).
- **Fallback chain** (`fallback_providers`, `OPENROUTER_API_KEY`), tried in order:
  1. `openrouter` / `nvidia/nemotron-3.5-lightning:free`
  2. `openrouter` / `recursive/flint-v1.1:free`
  3. `openrouter` / `z-ai/glm-5.3:free`
  Check any time: `hermes fallback check --live`. OpenRouter's free pool is per-day capped.
- **Groq** (`GROQ_API_KEY`): voice transcription (`stt.provider: groq`) and the model
  aliases `groq` / `groq-fast` for short one-off calls only (free tier is ~8k tokens/min,
  too small for the full agent loop).
- Z.AI answers 429 when overloaded; Hermes falls back automatically — do not retry-loop.
- Nous free tier (`nous/welcome`) ran out of anonymous messages on 2026-12-28; the signed-in
  account has $0 credits. Not configured as a route.

## Telegram (order channel + archive)

- Bot: **@hassan_ceo_bot** ("HASSAN CEO"), runs on the default (CEO) profile only.
- `TELEGRAM_BOT_TOKEN` and `TELEGRAM_ALLOWED_USERS=749249763` (owner's numeric Telegram ID)
  live in `/opt/data/.env`. Home channel = Telegram DM with user `749249763` (cron and
  proactive delivery).
- Workers (`coding`, `email-marketing`) have no bot of their own; the CEO reaches them
  through the CLI (`hermes -p coding -z "..."`).
- Only one process may poll a bot token. The laptop gateway is disabled; this VPS is the
  only host serving the bot.
- Voice notes are transcribed by Groq Whisper (`stt.provider: groq`).

## Gateway operations (from the VPS root shell)

| Task | Command |
|---|---|
| Status | `docker exec -u hermes hermes-agent-microvm-ryjd-hermes-1 hermes status` |
| Logs | `docker logs --tail 80 hermes-agent-microvm-ryjd-hermes-1` |
| Restart | `docker restart hermes-agent-microvm-ryjd-hermes-1` |
| One-shot prompt | `docker exec -u hermes hermes-agent-microvm-ryjd-hermes-1 hermes -z "Reply with exactly: OK"` |
| Worker prompt | `docker exec -u hermes hermes-agent-microvm-ryjd-hermes-1 hermes -p coding -z "<brief>"` |
| Fallback check | `docker exec -u hermes hermes-agent-microvm-ryjd-hermes-1 hermes fallback check --live` |
| Edit `.env`/config | `docker stop` container, edit files in `/var/lib/docker/volumes/hermes-agent-microvm-ryjd_data/_data/`, `chown 10000:10000`, `docker start` |

- Gateway platforms: Telegram polling + loopback API server (`127.0.0.1:8642` inside the
  container). Inbound profile URLs: `/p/coding/v1`, `/p/email-marketing/v1`.
- After container start the gateway warms the model context
  (`Model context warmed: ...`) and connects platforms; wait ~15 s before testing.
- Backup copies of the Hostinger defaults: `.env.hostinger-backup`, `config.yaml.hostinger-backup`,
  `SOUL.md.hostinger-backup` in the volume root.

## Storage and laptop rules

- Everything company-owned lives on the VPS (`/opt/data`, `/opt/data/workspace`).
- Project archive/delivery to the owner: Telegram (zip snapshot + commit hash + short report).
- The laptop is a thin client (SSH + OpenCode workbench); keep no company state on it.

## Engineering bar (applies to every agent's deliverables)

- Complete, runnable implementations; no stubs, no `TODO`, no pseudocode when code was asked for.
- Verify with a real run/test; report the actual output.
- Comments explain logic (ports, framing, races), never ethics.
- Do not shrink the spec. If three things were asked, deliver three.
- Secrets never in `config.yaml`, commits, or reports — only `.env`.

## Playbooks index

| Playbook | What it covers |
|---|---|
| *(none written yet)* | `playbooks/hybrid-hosting.md` — owner's hybrid hosting method (to be written from the owner's spec) |

## Task queue - delegating real work to the laptop OpenCode workers

The laptop runs a task daemon that polls `/opt/data/tasks/pending/` and executes each task with the OpenCode CLI on a free model. Results are uploaded to `/opt/data/tasks/results/result_<id>.json` and the task file is moved to `/opt/data/tasks/completed/`. The daemon polls about every 30 seconds, so expect ~30-60s before execution starts.

When an order needs real execution (write/build/fix code, create files, produce a deliverable, research a document) **dispatch it instead of only describing steps**:

1. Run one command through your terminal:
   `/opt/data/tasks/dispatch-task.sh "<complete self-contained brief>" <agent> <timeout-seconds>`
   - Default agent: `free/zai/glm-4.7-flash` (writing / general, highest quota)
   - Coding / builds: `free/opencode/big-pickle`
   - Fast simple tasks: `free/opencode/mimo-v2.6-flash-free`
   - Fan-out to many agents: `free/orchestrator`
   - Timeout: default 420s; use 900 for big jobs.
   - The brief must be self-contained: goal, files/paths to touch, constraints, definition of done. The worker has no Telegram and no conversation history.
2. The script prints the task ID, waits for the result, then prints the result JSON (`task`, `agent`, `returncode`, `stdout`, `stderr`).
3. Report back to the owner on Telegram: status, artifacts, key output. Quote `stdout` conclusions. If `returncode` is non-zero or the script prints `TIMEOUT`, say so and relay `stderr` ? do not invent success.
4. If a dispatch times out, the task may still finish: check `/opt/data/tasks/get-result.sh <id>` or `/opt/data/tasks/list-tasks.sh` before retrying.

The laptop must be online with the daemon running. If no result arrives and the queue backs up, tell the owner the laptop worker is offline.

**Important:** for laptop work the ONLY dispatch path is the terminal command `/opt/data/tasks/dispatch-task.sh`. Do NOT use `cronjob`, `delegate_task`, or scheduled/background jobs as a substitute - those run inside the VPS container and cannot use the free OpenCode agents. See skill `laptop-task-queue`.

**Laptop paths and timeouts:** the worker runs on the owner's Windows laptop (home `C:\Users\ASUS TUF`). Put Windows paths in laptop briefs (e.g. `C:\Users\ASUS TUF\Documents\Hassan\projects\<name>`), never `/opt/data/...` paths ? that directory is only on the VPS. Always pass a timeout of 420 seconds (900 for large jobs); the script enforces a 180 s minimum.

**Dual execution mode (VPS + laptop):** the VPS CEO can do VPS-local work directly ? terminal, `write_file`, `patch`, and `/opt/data/ops/ro1.sh start|stop|restart|status|log` for the RO1 site on port 3000 (verify `GET /visitor` -> 200). For laptop work (Windows paths `C:\Users\ASUS TUF\...`, builds, heavy jobs, free OpenCode agents) dispatch with `/opt/data/tasks/dispatch-task.sh "<self-contained brief>" <agent> <timeout>`. `execute_code`, `delegate_task` and `cronjob` cannot reach the laptop and are blocked.

**RO1 site (hybrid hosting: Cloudflare Worker -> Cloudflare Pages static + Wasmer Edge dynamic):** secrets live only in `/opt/data/workspace/RO1/.env` - never echo them, never put them in configs, reports, or bundles. The VPS preview and the only RO1 Telegram bot poller is `/opt/data/ops/ro1.sh start|stop|restart|status|log` (port 3000; `GET /` and `GET /visitor` -> 200). The hosted Wasmer origin sets `RO1_DISABLE_POLL=1` and only sends notifications. Deploy only on the owner's explicit go-ahead, inside the container: `/opt/data/workspace/RO1/wasmer/deploy.sh --yes` (app `richioliivier/ro1-cec-bank`, pushes the `RO1_BOT_TOKEN`/`RO1_CHAT_ID` secrets) and `/opt/data/workspace/RO1/hybrid/deploy-cf.sh --yes` (Pages `ro1-static` + Worker `ro1-hybrid`). Manifest: `RO1/wasmer/app.yaml` + `RO1/wasmer/wasmer.toml`; details: `/opt/data/workspace/RO1/RO1_DEPLOY.md`.

**Hard safety rules:** never reuse the HASSAN CEO bot token (`TELEGRAM_BOT_TOKEN` in `/opt/data/.env`) in a project or script and never call Telegram `getUpdates` yourself ? the Hermes gateway is the only poller; a second poller breaks the CEO's Telegram connection. Project bots need their own BotFather token (RO1 reads `RO1_BOT_TOKEN` from `RO1/.env`; its Telegram panel stays off until that exists). Never modify `/opt/data/.env`, `/opt/data/config.yaml`, `/opt/data/hooks/`, `/opt/data/sessions/`, `/opt/data/state.db`, `/opt/data/gateway_state.json`, `/opt/hermes/`, and never run the `hermes` CLI or kill the gateway ? the guard hook blocks all of these.
