# ai-workflow

讓所有專案不論用 **Claude Code、Codex 或 Gemini CLI**（以及 Cursor、Copilot 等支援 `AGENTS.md` 的工具）開發，都遵循同一套 AI 工作流程。

## 快速開始

| 情境 | 做法 | 電腦要安裝東西嗎？ |
|------|------|------------------|
| **開新專案**（最常用） | GitHub「New repository」→「Repository template」選 `project-template`，clone 下來就能開始 | 不用 |
| 既有專案導入 | 執行 `bootstrap.sh`，見[導入既有專案](#2-既有專案導入工作流程) | 要 clone 本 repo |
| 共用規則改了，同步到舊專案 | 重跑 `bootstrap.sh`，見[更新](#3-更新已導入的專案) | 要 clone 本 repo |
| 在**沒導入**的專案也想套用規則 | 安裝全域預設，見[選用：全域預設](#4-選用電腦全域預設) | 要（每台電腦一次） |

> 專案的規則都存在專案自己的 `AGENTS.md` 和 `.agents/skills/` 裡，任何電腦或雲端環境打開專案都會讀到，所以用範本建立的專案不需要在電腦上安裝任何東西。

## 設計原則

| 原則 | 做法 |
|------|------|
| **單一事實來源** | 所有 AI 共用規則只寫在 `AGENTS.md`（業界跨工具標準），各工具的專屬檔案只「指向」它 |
| **共用技能** | 工作流程步驟封裝成 [Agent Skills](https://agentskills.io)（`SKILL.md` 開放標準），放在 `.agents/skills/` |
| **語言分流** | 給人看的（對話、計畫、README、commit、PR）用台灣繁體中文；給 AI 看的（指令檔、skill、程式碼）用英文 |
| **技術選型** | 所有程式只用 Rust 或 Go（預設 Go；效能關鍵、底層或 WASM 用 Rust）。介面一律 React + TypeScript + shadcn/ui + Tailwind：網頁採前後端分離（`frontend/` + `backend/`）；桌面／手機 App 用 Tauri（Rust，預設，也支援手機）或 Wails（Go，桌面）；終端機程式用 Bubble Tea（Go）或 Ratatui（Rust）。需要的套件與工具可直接安裝。既有專案沿用原本的技術 |
| **設計方向** | 有介面的任務，先依專案內容與使用者需求參考設計網站（Mobbin、Refero、Awwwards 等）、比較方案，再寫下配色、字體、版面與原則到 `docs/design.md`，之後的功能都沿用 |
| **程式碼不寫註解** | 靠清楚的命名與結構讓程式碼自我說明；說明寫在計畫、commit 或 PR。僅保留工具運作必要的註解（如 shebang、lint 指令、授權標頭） |
| **可更新** | 共用規則包在 `ai-workflow:core` 標記區塊中，重跑 bootstrap 就能更新，不會動到你寫的專案內容 |

### 各工具如何讀到同一份規則

| 工具 | 專案指令 | Skills |
|------|----------|--------|
| Claude Code | `CLAUDE.md` 第一行 `@AGENTS.md` 匯入 | `.claude/skills/<name>` → 符號連結到 `.agents/skills/<name>` |
| Codex | 原生讀 `AGENTS.md` | 原生讀 `.agents/skills/` |
| Gemini CLI | `.gemini/settings.json` 設定 `context.fileName` 包含 `AGENTS.md` | 讀 `.agents/skills/`（`AGENTS.md` 也有指示 AI 去讀） |
| Cursor / Copilot 等 | 原生讀 `AGENTS.md` | 依工具支援程度 |

> 新版 Claude Code 在沒有 `CLAUDE.md` 時也會直接讀 `AGENTS.md`，但保留 `CLAUDE.md` + `@AGENTS.md` 是官方建議、相容舊版，也方便放 Claude 專屬設定。

## 工作流程

```
探索 → 文件整理 → 計畫 → 實作 → 驗證 → 審查 → 文件同步 → 交付說明 → 交付
Explore  Tidy docs  Plan  Implement  Verify  Review  Sync docs  Explain  Ship
```

| 階段 | Skill | 說明 |
|------|-------|------|
| 文件整理 | `wf-docs`（模式 A） | 寫計畫前，對照程式碼修正過時內容、移除重複、精簡文件 |
| 設計 | `wf-design` + `frontend-design` | 有介面的任務：分析需求 → 參考設計網站 → 比較方案 → 寫設計方向到 `docs/design.md`；實作時依 Anthropic 的 frontend-design 原則避免「AI 味」 |
| 計畫 | `wf-plan` | 非瑣碎變更先寫計畫到 `docs/plans/YYYY-MM-DD-*.md`（繁中），**等你核准才開始寫程式** |
| 驗證 | `wf-verify` | 實際執行測試、lint、型別檢查、建置，用表格誠實回報結果 |
| 審查 | `wf-review` | 以資深工程師角度審查自己的 diff：正確性、資安、資料安全、測試、範圍 |
| 文件同步 | `wf-docs`（模式 B） | 更新受變更影響的文件、結案計畫檔、精簡碰到的文件 |
| 交付說明 | `wf-explain` | 用繁中完整說明流程與商業邏輯（附程式碼位置與測試），**等你確認才交付** |
| 交付 | `wf-ship` | Conventional Commits（類型英文、摘要繁中），推送分支，你要求時才開 PR |

小變更（例如修錯字）會自動縮短流程：直接實作 + 驗證，再給你簡短說明確認。

### 參與模式

非瑣碎的任務開始前，AI 會先問你要不要參與：

| | 參與 | 全授權 |
|---|---|---|
| 計畫完成後 | 停下來等你核准 | 繼續做 |
| 小問題 | 問你 | AI 自行決定並記錄在計畫與交付說明 |
| 交付說明 | 停下來等你確認 | 照樣給完整說明，但不等待 |
| 交付 | 你說了才 commit／開 PR | 自動 commit、推送分支、開 PR，**不會合併** |

**兩種模式都一定會停下來問你的重大事項**：刪除資料、合併進 `main`、部署、force push、金鑰或花錢的服務、有多種解讀且結果差很多的商業規則、擴大需求範圍、破壞對外的 API 或資料格式、違反規則、卡關。

可以在需求裡直接說模式，就不會再問，例如「全授權：新增匯出 CSV 功能」。專案也可以在 `AGENTS.md` 的 `Involvement default` 設定預設模式。

AI 會依照流程自動使用這些 skill，你不需要特別指定。想手動呼叫時，Claude Code 可用 `/wf-plan` 等指令，其他工具直接說「用 wf-plan skill」即可。skill 名稱加上 `wf-` 前綴，是為了避免跟 Claude Code、Codex 內建的 `/plan`、`/review` 指令撞名。詳細操作方式見 [使用指南](docs/guide.md)。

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

接著請 AI 幫你補完專案資訊（在專案中對任一個 AI 說）：

> 請依照專案內容補完 AGENTS.md 的 Project 區塊，並執行 .agents/doctor.sh 確認設定

最後提交：

```bash
git add AGENTS.md CLAUDE.md .agents .claude .gemini docs/plans && git commit -m "chore: 導入 ai-workflow"
```

導入後專案會多出：

```
AGENTS.md                 # 共用指令（Project 區塊由你填，core 區塊由套件管理）
CLAUDE.md                 # @AGENTS.md
.gemini/settings.json     # 讓 Gemini CLI 讀 AGENTS.md
.agents/skills/           # wf-docs / wf-design / wf-plan / wf-verify / wf-review / wf-explain / wf-ship / frontend-design（+ 你自己的 skills）
.agents/doctor.sh         # 設定檢查
.claude/skills/           # 符號連結到 .agents/skills
docs/plans/               # AI 寫的實作計畫（繁中）
```

**既有專案的處理方式：**

- 已有 `AGENTS.md`：保留原內容，在最後附加共用規則區塊
- 已有 `CLAUDE.md`：保留原內容，在開頭加入 `@AGENTS.md`（建議之後把共用內容搬進 `AGENTS.md`）
- 已有 `.gemini/settings.json`：保留其他設定，只合併 `context.fileName`
- 先預覽不寫入：加 `--dry-run`

### 3. 更新已導入的專案

範本只在建立 repo 時複製一次，之後各專案獨立，**修改共用規則後，舊專案不會自動更新**。要同步時，在專案中對 AI 說「請用 ai-workflow 的 bootstrap.sh 更新這個專案的規則」，或自己執行（冪等，沒有變更就不會動任何檔案）：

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

它不會安裝程式，只會在以下檔案加入一段標記區塊（保留原本內容，並備份成 `.bak`）：

- `~/.claude/CLAUDE.md`（Claude Code）
- `~/.codex/AGENTS.md`（Codex）
- `~/.gemini/GEMINI.md`（Gemini CLI）

確認安裝：`grep -l "ai-workflow:global" ~/.claude/CLAUDE.md ~/.codex/AGENTS.md ~/.gemini/GEMINI.md`（三個檔案都要列出）
規則更新：`cd ~/ai-workflow && git pull && ./scripts/install-global.sh`
移除：`~/ai-workflow/scripts/install-global.sh --uninstall`

### 新增專案專屬 skill

在專案中建立 `.agents/skills/<名稱>/SKILL.md`（名稱只能用小寫英數與 `-`，內容用英文），然後重跑 bootstrap，就會自動連結給 Claude Code。

### Windows

請用 Git Bash 執行。若無法建立符號連結，bootstrap 會自動改用複製模式（也可手動加 `--copy`）；複製模式下請只修改 `.agents/skills/`，改完重跑 bootstrap 同步，`doctor.sh` 會檢查是否不同步。

## 檢查與測試

```bash
.agents/doctor.sh          # 在專案中檢查設定是否完整
```

```bash
~/ai-workflow/scripts/test.sh   # 套件本身的端對端測試（CI 會在 Linux 與 macOS 執行）
```

## 第三方內容

`template/.agents/skills/frontend-design/` 取自 [anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/frontend-design)，依 Apache License 2.0 授權，未經修改，授權全文見同資料夾的 `LICENSE.txt`。

## 自訂

- 想調整所有專案共用的規則 → 改 `template/AGENTS.md` 的 core 區塊與 `template/.agents/skills/`
- 想調整個人全域預設 → 改 `global/global-rules.md`，再執行 `install-global.sh`
- 給 AI 看的內容一律用英文撰寫；給人看的一律用台灣繁體中文；程式碼不寫註解
