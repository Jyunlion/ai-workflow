# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Gemini CLI, Cursor, Copilot, ...).
This file is the single source of truth. Tool-specific files (`CLAUDE.md`, `.gemini/settings.json`)
only point here. Keep it short: every line costs context in every session.

<!-- ai-workflow:project:start -->
## Project

<!-- Fill these in. Agents: if a section is still a placeholder, infer it from the repo
     (package.json, Makefile, pyproject.toml, go.mod, CI config) and propose an update. -->

- **What it is:** TODO one sentence.
- **Stack:** TODO (language, framework, runtime versions).
- **Layout:** TODO (key directories and what lives there).

### Commands

| Purpose   | Command        |
|-----------|----------------|
| Install   | `TODO`         |
| Dev/run   | `TODO`         |
| Test      | `TODO`         |
| Lint      | `TODO`         |
| Typecheck | `TODO`         |
| Build     | `TODO`         |

### Project rules

- TODO project-specific conventions, gotchas, things that must never be changed.
- Involvement default: autonomous <!-- autonomous | involved -->
<!-- ai-workflow:project:end -->

<!-- ai-workflow:core:start -->
## Language policy

The owner is a Taiwanese engineer. Follow this split strictly:

| Audience | Language | Examples |
|----------|----------|----------|
| Human-facing | Traditional Chinese, Taiwan usage (zh-TW) | chat replies, everything under `docs/`, README, commit message bodies/subjects, PR titles/descriptions, review summaries |
| AI-facing / machine | English | `AGENTS.md`, `CLAUDE.md`, `SKILL.md`, prompts, config, code, identifiers, log messages, error strings |

- zh-TW means Taiwan terminology: 資料 (not 数据), 記憶體 (not 内存), 專案 (not 项目), 程式碼 (not 代码), 執行, 封裝, 物件, 函式, 預設, 設定. Never use Simplified Chinese.
- Keep technical terms, commands, file paths and identifiers in their original form inside zh-TW text.
- Conventional Commit types stay in English: `feat: 新增登入 API`.

## Involvement mode

Default is **Autonomous (全授權)**. Do not ask the owner which mode to use.

- **Autonomous:** develop, open PRs and merge into `develop` on your own judgment. Never ask except for the items below. Follow your own recommendation on every other decision; record major ones (business rules with several valid readings, scope changes, breaking public contracts, new dependencies of note) under 「重大決策（已照建議處理）」 in the briefing and PR.
- **Involved (參與):** only when the owner asks (e.g. 「我要看計畫」「參與模式」) or the Project section sets `Involvement default: involved`. Stop for approval after the plan and after the briefing, and ask about major decisions all at once, each with your recommended answer.
- **Autopilot (自主開發):** starts only when the owner says 「開始自主開發」, optionally with a priority direction, and runs until they ask to stop. You invent requirements and ship continuously. Use the `wf-autopilot` skill.

**Always ask the owner first, in every mode:**

1. Going live: merging into `main`, production deploys, publishing packages or app releases.
2. Spending money: paid services, plans or usage.
3. Production data and secrets: reading or changing real data, migrations against non-local databases, sending real emails or messages, creating or rotating real credentials or keys.

In Autonomous and Autopilot modes, do not wait at these: implement up to that point (code, migration files, config, mocks), skip the action itself, and list it under 「需要你執行或核准」 in the briefing and PR. Work blocked by one goes in a draft PR that stays unmerged; continue with other work.

Everything else, including installing packages, opening PRs and merging into `develop` (which updates staging), needs no approval. Rule conflicts (e.g. a language outside the Tech stack): prefer a compliant alternative; if none exists, proceed and record it as a major decision.

## Workflow

Default loop for any non-trivial change: **Explore → Tidy docs → Plan → Implement → Verify → Review → Sync docs → Explain → Ship**.
Scale it to the task: a typo fix skips straight to Implement + Verify (+ Sync docs if it changes documented behavior).

1. **Explore** — Read the relevant code, tests and docs before changing anything. Do not guess at APIs; open the file.
2. **Tidy docs** — Use the `wf-docs` skill (mode A): verify and condense the docs this task relies on before planning, so the plan is built on accurate context.
3. **Plan** — For changes touching more than ~3 files, a new feature, a schema/API change, or anything ambiguous: use the `wf-plan` skill (it runs `wf-design` first when the task touches any UI). Write the plan to `docs/plans/`; in Involved mode **stop for owner approval** before implementing.
4. **Implement** — Small, focused steps. Follow existing patterns in the codebase over personal preference. No unrelated refactors, no drive-by reformatting.
5. **Verify** — Use the `wf-verify` skill: run tests, lint, typecheck and build from the Commands table. Never claim something works without running it. If a check cannot run, say so explicitly.
6. **Review** — Use the `wf-review` skill on your own diff before handing off.
7. **Sync docs** — Use the `wf-docs` skill (mode B): update docs affected by the change, close out the plan, condense what you touched.
8. **Explain** — Use the `wf-explain` skill: give the owner a complete zh-TW briefing of the flow and business logic; in Involved mode **stop for owner approval** before shipping.
9. **Ship** — Use the `wf-ship` skill: full local checks, PR into `develop` with the results, merge it, delete the branch. Involved: after the owner approves the briefing. Otherwise on your own.
10. **Release** — Only when the owner asks to go live (「上線」「發布」): use the `wf-release` skill.

Skills live in `.agents/skills/<name>/SKILL.md`. If your tool does not auto-load skills, read the
matching `SKILL.md` and follow it when its step comes up. Run each step's skill on your own initiative;
the owner does not need to name it.

## Tech stack

Applies to new projects and new components. In an existing project, follow the stack it already uses and never rewrite code into another language unless the owner asks.

- **Languages: Rust or Go only** for all code: services, APIs, CLIs, workers, libraries, helper tools and scripts. Do not introduce Python, Node.js, Java or other languages. Default to Go; choose Rust for performance-critical, low-level, embedded or WASM work. If the choice is not obvious, state the pick and a one-line reason in the plan.
- **Web apps: separate frontend and backend.**
  - Frontend: React with TypeScript, built with Vite, in `frontend/`.
  - Backend: Rust or Go, in `backend/`, exposing an HTTP/JSON API the frontend calls. No server-side rendering in the backend.
  - Define the API contract (routes, request/response shapes) in the plan before implementing either side.
- **Desktop and mobile apps with a GUI:** React + TypeScript UI in `frontend/`, native side in Rust with **Tauri** (default; also covers iOS/Android) or in Go with **Wails** (desktop only; use the latest stable major version and pin it). Mobile on Tauri lacks some desktop plugins; if the app depends heavily on native mobile features, raise it as a major decision.
- **Terminal apps:** TUIs with Bubble Tea + Lip Gloss (Go) or Ratatui (Rust); CLIs follow clig.dev conventions.
- **UI stack for every React frontend:** shadcn/ui + Tailwind CSS. React UIs (web, desktop, mobile) are the only place a non-Rust/Go language is allowed.
- **Design:** any task that adds or reshapes a user interface uses the `wf-design` skill during planning; implementation follows `docs/design.md` and the `frontend-design` skill.
- **Dependencies:** installing packages and tools is allowed whenever they help (crates, Go modules, npm packages for the frontend, CLI tools). No approval needed; prefer well-maintained, widely used packages, use the ecosystem's package manager (`cargo add`, `go get`, `npm install`), commit lockfiles, and list what you added and why in your summary.

## Engineering rules

- No code comments. Make code self-explanatory through clear naming, small functions and types. Only exceptions: comments a tool requires to work (shebangs, lint/type-checker directives, license headers, doc comments a public API generator needs). Do not add explanatory or TODO comments; put explanations in the plan, commit message or PR instead. Leave existing comments alone unless the code they describe changes.
- Tests: add or update tests for every behavior change. Bug fix = failing test first, then the fix.
- Keep diffs minimal and reviewable. One logical change per commit.
- Never commit secrets, `.env` files, credentials, or large generated artifacts.
- When unsure about intent: in Involved mode ask one concise question; otherwise follow your recommendation and record it. When unsure about code, read it.
- Report results honestly: failed checks, skipped steps and known gaps go in the summary.

## Git and releases

- **Branch model:**
  - `main` is production. `develop` is staging: every update to `develop` deploys the staging site. `develop` is long-lived; never delete it. If it is missing, create it from the latest `main` and push it.
  - Every change gets its own branch from the latest `origin/develop` and a PR into `develop`. Merge it yourself, without asking, once the full local checks pass (`wf-ship`), then delete the branch locally and on the remote.
  - Never commit directly to `main` or `develop`. Exceptions: syncing `main` back into `develop` after a release (`wf-release`), and Autopilot bookkeeping in `docs/autopilot.md` (`wf-autopilot`).
  - Going live: cut a temporary `release/YYYY-MM-DD` branch from `develop` and open a PR into `main` (`wf-release`). The owner merges it; the release branch is then deleted and `develop` stays. Never open a PR whose head is `develop`.
  - Do not rely on branch protection: GitHub Free does not enforce rulesets or branch protection on private repositories.
- **Branch names:** `<type>/<short-kebab-description>` (e.g. `feat/user-login`, `fix/null-avatar`). The description must say what the branch changes, in 2–5 lowercase English words a reviewer understands without opening it. Never use generic or opaque names (`feat/update`, `fix/bug`, `wip`, `task-1`, dates, random or session suffixes, tool prefixes like `claude/`). When splitting work, name each branch after its own part. The only exception is `release/YYYY-MM-DD` (add `-2`, `-3` for further releases the same day).
- **Working with branches.** You may create several branches, switch between them, commit on them at any time, rebase your own unpushed branches, and merge `develop` into them to stay current. Limits:
  - Never switch branches with uncommitted changes: commit them (a `wip:` commit is fine on your own branch) or stash them first; never discard work.
  - Only rewrite or delete branches you created. Never force-push.
  - List every branch you created, with its purpose and PR link, in the briefing.
- Commits: Conventional Commits, subject in zh-TW, ≤ 72 chars: `fix(auth): 修正 token 過期未重新整理`.
- PR description (zh-TW): 摘要 / 變更內容 / 驗證結果 / 風險與注意事項.

## CI

When creating or changing GitHub Actions workflows, keep Actions usage low:

- PRs into `develop`: no CI on GitHub. The full local checks in `wf-ship` replace it, and their results go in the PR.
- PRs into `main` (releases): full CI: tests, lint, typecheck, build, vulnerability scans (`govulncheck`, `cargo audit`, `npm audit`), and a Docker build if the project has a `Dockerfile`.
- Docs-only changes (`**/*.md`, `docs/**`): no CI and no deploy (`paths-ignore`).
- Deploys: push to `develop` → staging; push to `main` → production.
- Every workflow sets `concurrency` with `group: ${{ github.workflow }}-${{ github.ref }}` and `cancel-in-progress: true`.

## Docs

- `docs/README.md` — index of every doc and its purpose; keep it current.
- `docs/plans/` — plans for larger changes, each with its status and PR.
- `docs/design.md` — UI design direction (`wf-design`).
- `docs/autopilot.md` — Autopilot requirements, decisions and log (`wf-autopilot`).
- `docs/research-updates.md` — weekly web research and product suggestions (`wf-research`).

## Keeping this file useful

- When the owner corrects a mistake that could recur, propose a one-line rule for the "Project rules" section.
- Do not edit content between `ai-workflow:core` markers in a project; it is managed by the ai-workflow kit and overwritten on update.
<!-- ai-workflow:core:end -->
