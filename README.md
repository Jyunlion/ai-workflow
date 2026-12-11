# ai-workflow

讓所有專案不論用 **Claude Code、Codex 或 Gemini CLI**（以及 Cursor、Copilot 等支援 `AGENTS.md` 的工具）開發，都遵循同一套 AI 工作流程。日常操作方式見[使用指南](docs/guide.md)。

## 快速開始

| 情境 | 做法 | 電腦要安裝東西嗎？ |
|------|------|------------------|
| **開新專案**（最常用） | GitHub「New repository」→「Repository template」選 `project-template`，clone 下來就能開始 | 不用 |
| 既有專案導入 | 執行 `bootstrap.sh`，見[導入既有專案](#2-既有專案導入工作流程) | 要 clone 本 repo |
| 共用規則改了，同步到舊專案 | 重跑 `bootstrap.sh`，見[更新](#3-更新已導入的專案) | 要 clone 本 repo |
| 在**沒導入**的專案也想套用規則 | 安裝全域預設，見[選用：全域預設](#4-選用電腦全域預設) | 要（每台電腦一次） |

> 規則存在專案自己的 `AGENTS.md` 和 `.agents/skills/` 裡，任何電腦或雲端環境打開專案都會讀到，所以用範本建立的專案不需要在電腦上安裝任何東西。

## 運作原理

| 原則 | 做法 |
|------|------|
| **單一事實來源** | 所有 AI 共用規則只寫在 `AGENTS.md`（跨工具標準），各工具的專屬檔案只「指向」它 |
| **共用技能** | 工作流程每個步驟封裝成 [Agent Skills](https://agentskills.io)（`SKILL.md` 開放標準），放在 `.agents/skills/` |
| **可更新** | 共用規則包在 `ai-workflow:core` 標記區塊中，重跑 bootstrap 就能更新，不會動到你寫的專案內容 |

| 工具 | 專案指令 | Skills |
|------|----------|--------|
| Claude Code | `CLAUDE.md` 第一行 `@AGENTS.md` 匯入 | `.claude/skills/<name>` → 符號連結到 `.agents/skills/<name>` |
| Codex | 原生讀 `AGENTS.md` | 原生讀 `.agents/skills/` |
| Gemini CLI | `.gemini/settings.json` 設定 `context.fileName` 包含 `AGENTS.md` | 讀 `.agents/skills/`（`AGENTS.md` 也有指示 AI 去讀） |
| Cursor / Copilot 等 | 原生讀 `AGENTS.md` | 依工具支援程度 |

> 新版 Claude Code 在沒有 `CLAUDE.md` 時也會直接讀 `AGENTS.md`，但保留 `CLAUDE.md` + `@AGENTS.md` 是官方建議、相容舊版，也方便放 Claude 專屬設定。

## 共用規則摘要

完整內容在 [`template/AGENTS.md`](template/AGENTS.md)（給 AI 看，英文）。

| 規則 | 內容 |
|------|------|
| **語言** | 給人看的（對話、計畫、設計文件、README、commit、PR）用台灣繁體中文；給 AI 看的（指令檔、skill、程式碼）用英文 |
| **程式語言** | 只用 Rust 或 Go（預設 Go；效能關鍵、底層或 WASM 用 Rust）。既有專案沿用原本的技術 |
| **介面** | 一律 React + TypeScript + shadcn/ui + Tailwind。網頁採前後端分離（`frontend/` + `backend/`）；桌面／手機 App 用 Tauri（Rust，預設，也支援手機）或 Wails（Go，桌面）；終端機程式用 Bubble Tea（Go）或 Ratatui（Rust） |
| **套件** | 需要的套件與工具可直接安裝，最後列出裝了什麼、為什麼 |
| **設計方向** | 有介面的任務，先依專案內容參考設計網站、比較方案，再把配色、字體、版面與原則寫進 `docs/design.md`，之後的功能都沿用 |
| **程式碼不寫註解** | 靠命名與結構自我說明，說明寫在計畫、commit 或 PR；只保留工具運作必要的註解 |
| **Git** | 見下方[分支與發布](#分支與發布)；分支名稱 `<類型>/<英文描述>`，看名字就知道改了什麼（例如 `feat/short-url-expiry`）；commit 採 Conventional Commits，類型英文、摘要繁中 |

## 工作流程

```
探索 → 文件整理 → 計畫（有介面時先定設計方向）→ 實作 → 驗證 → 審查 → 文件同步 → 交付說明 → 交付（進 develop）
                                                                          你說「上線」時 → 發布（進 main）
```

| 階段 | Skill | 說明 |
|------|-------|------|
| 文件整理 | `wf-docs`（模式 A） | 寫計畫前，對照程式碼修正過時內容、移除重複、精簡文件，維護 `docs/README.md` 索引 |
| 設計 | `wf-design` + `frontend-design` | 有介面時：分析需求 → 參考設計網站 → 比較方案 → 寫入 `docs/design.md`；實作時避免「AI 味」 |
| 計畫 | `wf-plan` | 較大的變更先寫繁中計畫到 `docs/plans/`，標註狀態與對應 PR |
| 驗證 | `wf-verify` | 實際執行測試、lint、型別檢查、建置與套件稽核，誠實回報結果 |
| 審查 | `wf-review` | 以資深工程師角度審查自己的 diff：正確性、資安、資料安全、測試、範圍 |
| 文件同步 | `wf-docs`（模式 B） | 更新受變更影響的文件、結案計畫檔 |
| 交付說明 | `wf-explain` | 用繁中完整說明流程與商業邏輯，附程式碼位置與測試 |
| 交付 | `wf-ship` | 本機跑完整檢查 → 開 PR 到 `develop`（附檢查結果）→ AI 自己合併並刪除分支 → 測試站自動更新 |
| 發布 | `wf-release` | 你說「上線」時：從 `develop` 切 `release/YYYY-MM-DD` → 開 PR 到 `main` → 你確認後合併 |
| 研究 | `wf-research` | 每週排程上網研究競品、使用者回饋與技術趨勢，把建議寫進 `docs/research-updates.md` |
| 自主開發 | `wf-autopilot` | 你說開始，AI 自己發想需求、依類別平行開發，一直做到你說結束 |

AI 會依流程自動使用這些 skill，不需要你指定。小變更（例如修錯字）會自動縮短流程。

## 參與模式與必問事項

**預設是全授權**：開發、開 PR、合併進 `develop` 都由 AI 依評估直接執行，不會先問你要用哪種模式。

| | 全授權（預設） | 參與 | 自主開發 |
|---|---|---|---|
| 怎麼開始 | 直接說需求 | 說「我要看計畫」或「參與模式」 | 說「開始自主開發」，可以附上優先方向 |
| 需求從哪來 | 你 | 你 | AI 自己發想 |
| 計畫、交付說明 | 照寫，不等待 | 停下來等你核准 | 照寫，不等待 |
| 問題與決策 | 不問，照 AI 建議處理並記在 PR | 問你（附建議答案） | 同全授權，另記在 `docs/autopilot.md` |
| 合併進 `develop` | AI 自己合併 | 你核准交付說明後，AI 自己合併 | AI 自己合併 |

**不論哪種模式，這三件事一定先問你：**

1. 上線到 `main`（正式站）
2. 會花錢的事
3. 動到正式資料或金鑰

全授權與自主開發遇到這些時，AI 會做到執行前一步，跳過該動作，列在交付說明與 PR 的「需要你執行或核准」，然後繼續做其他事。各模式的詳細運作與提示詞範例見[使用指南](docs/guide.md#四參與模式與必問事項)。

## 分支與發布

```
main（正式站）──► develop（測試站）──► feat/xxx ──PR──► develop （AI 本機檢查通過後合併，並刪除 feat/xxx）
你說「上線」：develop ──► release/YYYY-MM-DD ──PR──► main （完整 CI 通過，你確認後合併）
```

- `develop` 每次更新都會自動部署測試站；`develop` 不存在時，AI 會從 `main` 建立
- 發布 PR 用暫時的 `release/YYYY-MM-DD` 分支，合併後被刪除的是 release 分支，`develop` 會保留
- 發布 PR 合併後，AI 會把 `main` 同步回 `develop`
- 合併發布 PR 時請選「Create a merge commit」，不要用 squash
- GitHub 免費方案的私人 repo 不會強制執行 Rulesets 與分支保護，不能靠保護規則防止 `develop` 被刪。用 release 分支發布就不會刪到 `develop`，所以「Automatically delete head branches」可以放心開啟

## CI（節省 Actions 額度）

AI 建立或修改 GitHub Actions 時會照以下規則：

| 情況 | CI |
|------|----|
| 功能 PR（→ `develop`） | 不在 GitHub 跑。AI 合併前在本機跑完整的測試、lint、typecheck、build 和套件稽核，結果寫在 PR 裡 |
| 發布 PR（→ `main`） | 跑完整 CI，包含漏洞掃描（`govulncheck` 等）和 Docker 建置 |
| 只改文件 | 不跑 CI，也不部署 |
| 同一分支有新的 push | 用 `concurrency` 取消舊的 run |

## 專案文件

| 文件 | 用途 |
|------|------|
| `docs/README.md` | 文件索引，說明每份文件的用途 |
| `docs/plans/` | 較大變更的計畫，每份都標狀態和對應的 PR |
| `docs/design.md` | 介面設計規範 |
| `docs/autopilot.md` | 自主開發的需求清單、重大決策與紀錄 |
| `docs/research-updates.md` | 每週排程上網研究後提出的產品建議 |

## 使用方式

### 1. 開新專案

GitHub「New repository」→「Repository template」選 `project-template` → clone → 開始開發。第一次可以對 AI 說：

> 這是一個 ___ 的專案，請補完 AGENTS.md 的 Project 區塊

### 2. 既有專案：導入工作流程

先 clone 本 repo（只需一次），再對專案執行：

```bash
git clone https://github.com/Jyunlion/ai-workflow.git ~/ai-workflow
```

```bash
~/ai-workflow/scripts/bootstrap.sh /path/to/your-project
```

接著在專案中對 AI 說：

> 請依照專案內容補完 AGENTS.md 的 Project 區塊，並執行 .agents/doctor.sh 確認設定

最後提交：

```bash
git add AGENTS.md CLAUDE.md .agents .claude .gemini docs && git commit -m "chore: 導入 ai-workflow"
```

導入後專案會多出：

```
AGENTS.md                 # 共用指令（Project 區塊由你填，core 區塊由套件管理）
CLAUDE.md                 # @AGENTS.md
.gemini/settings.json     # 讓 Gemini CLI 讀 AGENTS.md
.agents/skills/           # wf-* 工作流程 skills 與 frontend-design（+ 你自己的 skills）
.agents/doctor.sh         # 設定檢查
.claude/skills/           # 符號連結到 .agents/skills
docs/README.md            # 文件索引
docs/plans/               # AI 寫的實作計畫（繁中）
```

AI 之後會視需要建立其他文件，見[專案文件](#專案文件)。

既有檔案的處理方式：

- `AGENTS.md`：保留原內容，在最後附加共用規則區塊
- `CLAUDE.md`：保留原內容，在開頭加入 `@AGENTS.md`（建議之後把共用內容搬進 `AGENTS.md`）
- `.gemini/settings.json`：保留其他設定，只合併 `context.fileName`
- 想先預覽不寫入：加 `--dry-run`

### 3. 更新已導入的專案

範本只在建立 repo 時複製一次，**修改共用規則後，舊專案不會自動更新**。之前導入的專案若 `AGENTS.md` 還是舊預設 `Involvement default: ask`，重跑時會自動改成 `autonomous`；你自己改過的值不會動。在專案中對 AI 說「請用 ai-workflow 的 bootstrap.sh 更新這個專案的規則」，或自己執行（沒有變更就不會動任何檔案）：

```bash
cd ~/ai-workflow && git pull && ./scripts/bootstrap.sh /path/to/your-project
```

### 4. 選用：電腦全域預設

只有在**沒導入本套件的專案**（例如還沒處理的舊 repo、臨時資料夾）也想讓 AI 遵守語言、技術選型與基本流程時才需要。只影響這台電腦本機執行的 Claude Code、Codex、Gemini CLI；雲端環境（如 claude.ai 網頁版）不會讀取。

macOS / Linux 用終端機，Windows 用 Git Bash：

```bash
git clone https://github.com/Jyunlion/ai-workflow.git ~/ai-workflow
```

```bash
~/ai-workflow/scripts/install-global.sh
```

它不會安裝程式，只會在 `~/.claude/CLAUDE.md`、`~/.codex/AGENTS.md`、`~/.gemini/GEMINI.md` 加入一段標記區塊（保留原本內容，並備份成 `.bak`）。

| 動作 | 指令 |
|------|------|
| 確認安裝（三個檔案都要列出） | `grep -l "ai-workflow:global" ~/.claude/CLAUDE.md ~/.codex/AGENTS.md ~/.gemini/GEMINI.md` |
| 規則更新 | `cd ~/ai-workflow && git pull && ./scripts/install-global.sh` |
| 移除 | `~/ai-workflow/scripts/install-global.sh --uninstall` |

## 自訂與維護

| 想做的事 | 做法 |
|---------|------|
| 修改所有專案共用的規則 | 改 `template/AGENTS.md` 的 core 區塊或 `template/.agents/skills/`，推上去後在各專案重跑 `bootstrap.sh` |
| 修改個人全域預設 | 改 `global/global-rules.md`，再執行 `install-global.sh` |
| 只改某個專案的規則 | 直接改該專案 `AGENTS.md` 的 Project 區塊 |
| 新增專案專屬 skill | 建立 `.agents/skills/<名稱>/SKILL.md`（名稱只能用小寫英數與 `-`，內容用英文），重跑 `bootstrap.sh` 自動連結給 Claude Code |

也可以直接請 AI 代勞，例如在本 repo 中說：「在共用規則加一條：所有 API 都要有 rate limit」。

**Windows**：請用 Git Bash 執行。無法建立符號連結時，bootstrap 會自動改用複製模式（也可手動加 `--copy`）；複製模式下只修改 `.agents/skills/`，改完重跑 bootstrap 同步。

## 檢查與測試

```bash
.agents/doctor.sh          # 在專案中檢查設定是否完整
```

```bash
~/ai-workflow/scripts/test.sh   # 套件本身的端對端測試（CI 會在 Linux 與 macOS 執行）
```

## 第三方內容

`template/.agents/skills/frontend-design/` 取自 [anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/frontend-design)，依 Apache License 2.0 授權，未經修改，授權全文見同資料夾的 `LICENSE.txt`。
