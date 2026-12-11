# AGENTS.md — ai-workflow kit

This repository is the owner's shared AI coding workflow kit. It is applied to other repositories;
it is not an application.

## Layout

- `template/` — files copied into target projects (`AGENTS.md`, `CLAUDE.md`, `.gemini/settings.json`, `.agents/skills/*`, `docs/README.md`, `docs/plans/`).
- `global/global-rules.md` — user-level defaults installed into `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, `~/.gemini/GEMINI.md`.
- `scripts/bootstrap.sh` — apply/update the kit in a project (idempotent).
- `scripts/doctor.sh` — validate a project's setup; also copied into projects as `.agents/doctor.sh`.
- `scripts/install-global.sh` — install/uninstall the global block.
- `scripts/test.sh` — end-to-end tests. Run it after every change: `scripts/test.sh`.
- `README.md` (setup, how it works, maintenance) and `docs/guide.md` (day-to-day usage) — owner-facing docs in zh-TW. Each topic lives in one of them; the other links to it.

## Rules

- Language policy: human-facing text (README, script output messages, plans, commits, PRs) in Traditional Chinese (Taiwan usage); AI-facing text (AGENTS.md, CLAUDE.md, SKILL.md, global rules) in English.
- No code comments in scripts, except the top-of-file usage header (it is printed by `--help`) and shebangs.
- Scripts must stay POSIX-friendly bash that runs on macOS (bash 3.2, BSD tools) and Linux. No GNU-only flags; no bash 4+ features (associative arrays, `${var,,}`, `mapfile`).
- Always write `${var}` (with braces) when a variable is directly followed by a non-ASCII character such as `（` or `：`. macOS bash treats those bytes as part of the variable name, which fails under `set -u`. `scripts/test.sh` enforces this.
- Everything must stay idempotent: running bootstrap twice produces no changes.
- Never overwrite user content outside `ai-workflow:*` marker blocks.
- When changing `template/`, `global/` or scripts, update `README.md` / `docs/guide.md` and extend `scripts/test.sh`.
- Commits: Conventional Commits with zh-TW subject, e.g. `feat(skills): 新增 debug skill`.
