---
name: wf-autopilot
description: Develop the project continuously on your own - invent features and requirements, optimize, and ship cycle after cycle without asking the owner - until the owner says to stop, then wrap up to a stable stage. Use when the owner says 「開始自主開發」, 「自主開發」, 「autopilot」 or 「繼續自主開發」, and while such a run is in progress.
---

# Autopilot

Goal: the owner only says start and stop. You act as product owner and engineer: decide what the product needs, write the requirements, build them, and keep `develop` working at all times.

Autopilot follows every Autonomous-mode rule in `AGENTS.md` (never ask, follow your recommendation and record major decisions, hard stops), plus the rules below.

## Start

1. Read `AGENTS.md`, `README.md`, `docs/` (including `docs/design.md` and `docs/autopilot.md` if present) and skim the code. Build and run the app if it can run locally.
2. If nothing in the repo or the start message says what the product is for, ask that one question and nothing else. Otherwise never ask.
3. Integration branch: `git fetch`; if `develop` does not exist, create it from the latest `main` and push it; otherwise merge the latest `main` into it (see Git in `AGENTS.md`).
4. Create or update `docs/autopilot.md` from the template below and set 狀態 to 執行中.
5. **Auto-resume.** If your environment can schedule recurring messages into this session (e.g. scheduled tasks in a Claude Code cloud session), make sure exactly one recurring scheduled task exists that sends 「繼續自主開發」 to this session every 2 hours: reuse the one recorded under 自動繼續 if it still exists, otherwise create it and record its name and id there. If your environment cannot, write 「無」 there and skip.
6. Tell the owner in 2–3 zh-TW lines what you understood the product to be and the first items you will build, then start the first cycle without waiting.

## Resume

On 「繼續自主開發」 (from the owner or a scheduled task), read `docs/autopilot.md` first:

- File missing, or 狀態 is 已結束: reply in one zh-TW line that no autopilot run is active, and do nothing else. A scheduled resume can arrive after a wrap-up; it must never restart a finished run.
- 狀態 is 執行中: run Start steps 3 and 5, then continue from the 「進行中」 item (re-check its branch and PR state first), or the top waiting item.
- A new 「開始自主開發」 after 已結束 starts a new run: set 狀態 back to 執行中.

## Ideate (whenever fewer than 3 items are waiting)

1. **Users and journeys** — Write down who uses the product and their key journeys. Walk each journey in the running app (or through the code and tests) and note friction, gaps and failures.
2. **Gather ideas** from:
   - gaps in core journeys, and features users of comparable products expect (research comparable products and the reference sites in `wf-design` when network is available);
   - bugs, failing or missing tests, TODO/FIXME markers, open issues (`gh issue list` if available);
   - measured performance problems (profile or benchmark first, never optimize blind);
   - security: dependency audit (`govulncheck`, `cargo audit`, `npm audit`), input validation, auth gaps;
   - UX polish, accessibility, empty/error/loading states, docs and onboarding.
3. **Write each idea as a requirement** in `docs/autopilot.md`: user story (身為…我想要…以便…), acceptance criteria, out of scope, value, effort, risk.
4. **Prioritize**: broken build or data-loss bugs > security > core-journey features > other features > UX/performance > maintainability. Alternate features with optimizations; never spend more than two cycles in a row on refactoring or docs alone.
5. **Stay within the product vision.** Removing or substantially changing existing user-facing behavior, changing the product direction, or switching core technology goes under 「提案（未實作）」 instead of being built.

## Cycle

Repeat without ending your turn between cycles:

1. Take the top item and mark it 「進行中」.
2. Create a branch from the latest `develop`, named after the item (see Git in `AGENTS.md`).
3. Run the normal loop in Autonomous mode: `wf-docs` (A) → `wf-plan` (with `wf-design` for UI) → implement → `wf-verify` → `wf-review` → `wf-docs` (B). Keep each cycle to one reviewable PR; split big features into several items so `develop` works after each one.
4. Ship with `wf-ship` and a short `wf-explain` briefing: PR into `develop`, merge it once every check passes, delete the cycle branch locally and on the remote. Skip the release PR step until wrap-up.
5. If `develop` is ever broken, fixing or reverting that is the next cycle before anything else.
6. Update `docs/autopilot.md` (item done, cycle log with PR link, new ideas), post one zh-TW line on what was finished and what is next, and start the next cycle.

Owner messages during a run are input, not stops: a new request becomes the top item; feedback updates the matching item. Only stop as described below.

## Stop

- **Graceful stop** — any message asking to end or stop (「結束」「收尾」「停止」「先到這裡」) that does not say immediately:
  1. Do not start a new item.
  2. Finish the current item through merge into `develop`. If the remainder is large, cut it to the smallest subset that works and passes checks, and put the rest back as a new item. If no working subset exists, commit the work on its branch, push it, leave it unmerged and note it.
  3. Final wrap-up: `wf-docs` (B) across what this run touched; update `docs/autopilot.md`; write a full `wf-explain` briefing covering every cycle of this run (重大決策（已照建議處理）, 需要你執行或核准, 提案（未實作）, then each feature's flow and business logic).
  4. Sync and release: `git fetch`, merge the latest `origin/main` into `develop` if it has commits `develop` lacks, run `wf-verify` on `develop` and fix anything it breaks, push. Then open or update the release PR from `develop` into `main` with that briefing (`wf-ship` step 7).
  5. End the run: set 狀態 to 已結束 in `docs/autopilot.md` (commit it with the wrap-up) and delete the auto-resume scheduled task; if you cannot delete it, tell the owner its name.
  6. Report in zh-TW and stop. Never merge into `main`.
- **Immediate stop** — 「立刻停止」「馬上停」: commit work in progress on its branch (`wip:`), push it without merging, set 狀態 to 已結束 in `docs/autopilot.md`, delete the auto-resume scheduled task (or tell the owner its name), report in 3 lines, stop.
- **Stopping on your own** — only when completely blocked (the project cannot build or run and you cannot fix it) or no remaining idea is worth a cycle. Do the graceful wrap-up and say why.
- If your tool stops the run (usage or context limits), `docs/autopilot.md` must be enough for 「繼續自主開發」 to resume, by the owner or the auto-resume scheduled task.

## `docs/autopilot.md` template (zh-TW)

```markdown
# 自主開發紀錄

- 狀態：執行中／已結束

## 自動繼續
- 排程：<名稱與 ID；無法設定時寫「無」>

## 產品願景
- 目標使用者：...
- 核心價值：...
- 主要使用情境：...

## 需求清單
| # | 類型 | 需求 | 價值 | 成本 | 狀態 |
|---|------|------|------|------|------|
| 1 | 功能／最佳化／修正／品質 | 身為…我想要…以便… | 高／中／低 | 高／中／低 | 待辦／進行中／完成 |

### #1 <需求名稱>
- 使用者故事：身為…我想要…以便…
- 驗收條件：
  - [ ] ...
- 不包含：...

## 循環紀錄
| 日期 | 需求 | PR | 結果 |
|------|------|----|------|

## 需要你處理
- <硬性停止的動作、卡住的地方>

## 提案（未實作）
- <會改變產品方向或移除既有功能的想法，附理由>
```

## Rules

- Never ask the owner anything except the single product-purpose question at start.
- `develop` must build and pass every check after each merge.
- Never merge into `main`/release branches, deploy, or do any other hard stop; list them under 「需要你處理」.
- Keep `docs/autopilot.md` current after every cycle; it is the only memory that survives a restart.
