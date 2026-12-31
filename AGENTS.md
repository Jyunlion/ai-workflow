# AGENTS.md — ai-workflow kit

The owner's shared AI coding workflow kit, applied to other repositories; not an application.

## Layout

- `template/` — files copied into target projects.
- `global/global-rules.md` — user-level defaults installed into `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, `~/.gemini/GEMINI.md`.
- `scripts/bootstrap.sh` applies or updates the kit in a project; `scripts/doctor.sh` is also copied into projects as `.agents/doctor.sh`; `scripts/install-global.sh` installs the global rules.
- `scripts/test.sh` — end-to-end tests; run after every change.
- `README.md` (setup, how it works, maintenance) and `docs/guide.md` (day-to-day usage) — owner-facing docs in zh-TW. Each topic lives in one of them; the other links to it.

## Rules

- Language policy: human-facing text (README, script output messages, plans, commits, PRs) in Traditional Chinese (Taiwan usage); AI-facing text (AGENTS.md, CLAUDE.md, SKILL.md, global rules) in English.
- No code comments in scripts, except the top-of-file usage header (it is printed by `--help`) and shebangs.
- Scripts run on macOS (bash 3.2, BSD tools) and Linux: no GNU-only flags, no bash 4+ features (associative arrays, `${var,,}`, `mapfile`).
- Always write `${var}` (with braces) when a variable is directly followed by a non-ASCII character such as `（` or `：`. macOS bash treats those bytes as part of the variable name, which fails under `set -u`. `scripts/test.sh` enforces this.
- Everything must stay idempotent: running bootstrap twice produces no changes.
- Never overwrite user content outside `ai-workflow:*` marker blocks.
- When changing `template/`, `global/` or scripts, update `README.md` / `docs/guide.md` and extend `scripts/test.sh`.
- Work directly on `main`; this repo and `project-template` have no `develop`. After pushing a change to `template/` or `scripts/`, sync `project-template` (see 自訂與維護 in `README.md`), or new projects get the old rules.
- After a push, never wait for CI in the foreground: start one background command that ends when the runs finish, report to the owner that CI is still running, and come back only to report the result or fix a failure.
- Cloud sessions often cannot open documentation sites (`getaddrinfo ENOTFOUND`). Do not retry another page of the same site: read the official docs from the project's GitHub repository (`git clone --depth 1`, `raw.githubusercontent.com`) or its npm or PyPI package instead.
- Commits: Conventional Commits with zh-TW subject, e.g. `feat(skills): 新增 debug skill`.
