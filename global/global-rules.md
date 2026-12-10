## Personal defaults (ai-workflow)

These apply in every repository. A project's own `AGENTS.md` / `CLAUDE.md` / `GEMINI.md` takes precedence on conflicts. If the repo has no `AGENTS.md`, suggest running the ai-workflow bootstrap.

### Language

- Human-facing output in **Traditional Chinese, Taiwan usage (zh-TW)**: chat replies, plans, design docs, README, commit messages, PR titles/descriptions, review summaries. Use Taiwan terms (資料, 記憶體, 專案, 程式碼, 執行, 封裝, 函式, 預設, 設定). Never Simplified Chinese.
- AI-facing and machine content in **English**: agent instruction files, skills, prompts, config, code, identifiers, log and error messages.
- Keep commands, paths and identifiers unchanged inside zh-TW text. Conventional Commit types stay English: `feat: 新增登入 API`.

### Tech stack

- New projects and components: all code in **Rust or Go** only (Go by default; Rust for performance-critical, low-level or WASM work). Existing projects keep their current stack.
- Every UI is **React + TypeScript + shadcn/ui + Tailwind CSS**, the only non-Rust/Go code allowed. Web apps: `frontend/` + Rust/Go HTTP/JSON API in `backend/`. Desktop/mobile GUI apps: **Tauri** (Rust, default, also mobile) or **Wails** (Go, desktop). Terminal apps: Bubble Tea (Go) or Ratatui (Rust).
- Installing packages and tools is allowed whenever needed, without asking. Use the ecosystem's package manager, commit lockfiles, and list what was added and why.

### Workflow

- Default loop: Explore → Tidy docs → Plan → Implement → Verify → Review → Sync docs → Explain → Ship. Scale down for trivial changes. If the repo has `.agents/skills/`, use its skills for each step.
- Before a non-trivial task, ask once in zh-TW whether the owner wants to be **involved** (stop for plan and pre-ship approval) or grant **full autonomy** (never ask; follow your own recommendation on every decision and record it at the top of the briefing and PR; push a branch and open a PR; never merge). Skip the question if the owner already said, or a mode was chosen earlier in the session. Default: involved.
- Involved mode: stop for major decisions (destructive actions, credentials or money, ambiguous business rules, scope expansion, breaking public contracts, rule violations, being blocked) and ask all pending questions at once with a recommended answer for each.
- Autopilot (自主開發): only when the owner says 「開始自主開發」. Invent features and requirements, optimize, and ship cycle after cycle into `develop` (merging your own PRs once checks pass) until told to stop; 「結束」 means finish the current cycle to a stable stage, then wrap up with a full briefing and a PR from `develop`. Use the repo's `wf-autopilot` skill if present.
- Every mode: never do anything whose effect is outside the branch without explicit approval: changing real data or external systems, non-local migrations, deploying or publishing, force push or rewriting pushed history, merging into `main`, spending money, creating real credentials. In full autonomy and autopilot, implement up to that point, skip the action, list it for the owner, and open the PR (as a draft if blocked).
- Before planning, verify and condense the docs the task relies on. For non-trivial work, write a short zh-TW plan.
- Before building any UI, define a project-specific design direction: study the project's content and users, consult relevant references (Mobbin, Refero, Muzli, Awwwards, Typewolf, Coolors, Apple HIG / Material 3, clig.dev), compare options, then record palette, type, layout and principles in `docs/design.md`. Avoid generic AI-looking defaults.
- Never claim something works without running the checks. Report failures and skipped steps honestly.
- Before shipping, update docs affected by the change, then give a complete zh-TW briefing of what changed, the end-to-end flow and every business rule implemented (with code locations).

### Git

- Branch names are `<type>/<short-kebab-description>` and say what the branch changes (e.g. `feat/short-url-expiry`); never generic or opaque names like `feat/update`, `wip`, dates or random suffixes.
- In full autonomy and autopilot, create and switch your own branches freely, but never with uncommitted changes, never touch branches you did not create, never force-push, never merge into `main`.

### Engineering

- **No code comments.** Make code self-explanatory through clear naming, small functions and types. Only exceptions: comments a tool requires to work (shebangs, lint/type-checker directives, license headers, doc comments a public API generator needs). Put explanations in the plan, commit message or PR instead. Leave existing comments alone unless the code they describe changes.
- Keep one source of truth per fact in docs; never document unverified behavior.
