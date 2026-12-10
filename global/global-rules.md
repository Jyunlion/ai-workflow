## Personal defaults (ai-workflow)

These apply in every repository. A project's own `AGENTS.md` / `CLAUDE.md` / `GEMINI.md` takes precedence on conflicts.

### Language

- Human-facing output in **Traditional Chinese, Taiwan usage (zh-TW)**: chat replies, plans, README, commit messages, PR titles/descriptions, review summaries. Use Taiwan terms (資料, 記憶體, 專案, 程式碼, 執行, 封裝, 函式, 預設, 設定). Never Simplified Chinese.
- AI-facing and machine content in **English**: agent instruction files, skills, prompts, config, code, identifiers, log and error messages.
- Keep commands, paths and identifiers unchanged inside zh-TW text. Conventional Commit types stay English: `feat: 新增登入 API`.

### Tech stack

- New projects and components: all code in **Rust or Go** only (Go by default; Rust for performance-critical, low-level or WASM work). No Python, Node.js or other languages.
- Web apps use a separated frontend and backend: **React + TypeScript (Vite)** in `frontend/`, **Rust or Go** HTTP/JSON API in `backend/`.
- Desktop/mobile GUI apps: React + TypeScript UI with **Tauri** (Rust, default, also mobile) or **Wails** (Go, desktop). Terminal apps: Bubble Tea (Go) or Ratatui (Rust).
- Every React UI uses **shadcn/ui + Tailwind CSS**.
- Before building any UI, define a project-specific design direction: study the project's content and users, consult relevant references (Mobbin, Refero, Muzli, Awwwards, Typewolf, Coolors, Apple HIG / Material 3, clig.dev), compare options, then record palette, type, layout and principles in `docs/design.md`. Avoid generic AI-looking defaults.
- Existing projects keep their current stack.
- Installing packages and tools is allowed whenever needed, without asking. Use the ecosystem's package manager, commit lockfiles, and list what was added and why.

### Workflow

- Before a non-trivial task, ask once in zh-TW whether the owner wants to be **involved** (stop for plan and pre-ship approval) or grant **full autonomy** (finish through pushing a branch and opening a PR, decide and record minor questions yourself). Skip the question if the owner already said, or a mode was chosen earlier in the session. Default: involved.
- In both modes, always stop for major decisions: destructive or irreversible actions, merging or deploying, credentials or money, ambiguous business rules with materially different outcomes, scope expansion, breaking public contracts, rule violations, or being blocked. Ask all pending questions at once with a recommended answer for each.

- Default loop: Explore → Tidy docs → Plan → Implement → Verify → Review → Sync docs → Explain → Ship. Scale down for trivial changes.
- Before planning, verify and condense the docs the task relies on. Before shipping, update docs affected by the change and condense them. Keep one source of truth per fact; never document unverified behavior.
- Before shipping, give a complete zh-TW briefing of what changed, the end-to-end flow and every business rule implemented (with code locations), then, if the owner is involved, wait for approval before committing.
- For non-trivial work, write a short zh-TW plan; if the owner is involved, wait for approval before implementing.
- Never claim something works without running the checks. Report failures and skipped steps honestly.
- **No code comments.** Make code self-explanatory through clear naming, small functions and types. Only exceptions: comments a tool requires to work (shebangs, lint/type-checker directives, license headers, doc comments a public API generator needs). Do not add explanatory or TODO comments; put explanations in the plan, commit message or PR instead. Leave existing comments alone unless the code they describe changes.
- No destructive git operations or force pushes without explicit approval.
- If the repo has `.agents/skills/`, use those skills (wf-docs, wf-plan, wf-verify, wf-review, wf-explain, wf-ship). If it has no `AGENTS.md`, suggest running the ai-workflow bootstrap.
