# ai-workflow

讓所有專案不論用 **Claude Code、Codex 或 Gemini CLI**（以及 Cursor、Copilot 等支援 `AGENTS.md` 的工具）開發，都遵循同一套 AI 工作流程。這份 README 說明安裝與維護；日常怎麼下指令、AI 怎麼運作，見[使用指南](docs/guide.md)。

## 快速開始

| 情境 | 做法 | 電腦要安裝東西嗎？ |
|------|------|------------------|
| **開新專案**（最常用） | GitHub「New repository」→「Repository template」選 `project-template` | 不用 |
| 既有專案導入 | 執行 `bootstrap.sh`，見[導入既有專案](#2-既有專案導入工作流程) | 要 clone 本 repo |
| 共用規則改了，同步到舊專案 | 重跑 `bootstrap.sh`，見[更新](#3-更新已導入的專案) | 要 clone 本 repo |
| 在**沒導入**的專案也想套用規則 | 安裝全域預設，見[選用：全域預設](#4-選用電腦全域預設) | 要（每台電腦一次） |

規則存在專案自己的 `AGENTS.md` 和 `.agents/skills/` 裡，任何電腦或雲端環境打開專案都會讀到。

## 運作原理

| 原則 | 做法 |
|------|------|
| **單一事實來源** | 所有 AI 共用規則只寫在 `AGENTS.md`（跨工具標準），各工具的專屬檔案只「指向」它 |
| **共用技能** | 只在特定時候需要的流程封裝成 [Agent Skills](https://agentskills.io)（`SKILL.md` 開放標準），放在 `.agents/skills/`，平常只載入名稱與描述 |
| **可更新** | 共用規則包在 `ai-workflow:core` 標記區塊中，重跑 bootstrap 就能更新，不會動到你寫的專案內容 |

| 工具 | 專案指令 | Skills |
|------|----------|--------|
| Claude Code | `CLAUDE.md` 第一行 `@AGENTS.md` 匯入 | `.claude/skills/<name>` → 符號連結到 `.agents/skills/<name>` |
| Codex | 原生讀 `AGENTS.md` | 原生讀 `.agents/skills/` |
| Gemini CLI | `.gemini/settings.json` 設定 `context.fileName` 包含 `AGENTS.md` | 讀 `.agents/skills/`（`AGENTS.md` 也有指示 AI 去讀） |
| Cursor / Copilot 等 | 原生讀 `AGENTS.md` | 依工具支援程度 |

## 共用規則摘要

完整內容在 [`template/AGENTS.md`](template/AGENTS.md)（給 AI 看，英文）。

| 規則 | 內容 |
|------|------|
| **語言** | 給人看的（對話、`docs/`、README、commit、PR）用台灣繁體中文；給 AI 看的（指令檔、skill、程式碼）用英文 |
| **參與模式** | 預設全授權：開發、開 PR、合併進 `develop` 都由 AI 依評估執行。說「我要看計畫」改用參與模式；說「開始自主開發」由 AI 自己發想並持續開發 |
| **必問事項** | 上線到 `main`、會花錢的事、動到正式資料或金鑰，一定先問你 |
| **分支** | `main` 正式站、`develop` 測試站。功能分支 → 本機完整檢查 → PR 到 `develop` → AI 合併；你說「上線」才從 `develop` 切 `release/YYYY-MM-DD` 開 PR 到 `main`，由你合併 |
| **CI** | 功能 PR 不跑 CI；發布 PR 跑完整 CI（含漏洞掃描、Docker 建置）；只改文件不跑也不部署 |
| **程式語言** | 只用 Rust 或 Go（預設 Go）；介面一律 React + TypeScript + shadcn/ui + Tailwind。既有專案沿用原本的技術 |
| **程式碼** | 不寫註解，靠命名與結構自我說明；每個行為變更都要有測試；需要的套件直接安裝 |
| **設計** | 有介面時先依專案內容參考設計網站、比較方案，寫進 `docs/design.md` |

細節見使用指南的[參與模式與必問事項](docs/guide.md#四參與模式與必問事項)與[分支、發布與 CI](docs/guide.md#五分支發布與-ci)。

## Skills

AI 會依流程自動使用，不需要你指定。

| Skill | 用途 |
|-------|------|
| `wf-init` | 新專案初始化：選定技術、建立骨架、補完 Project 區塊、建立 `develop` 與 CI |
| `wf-docs` | 計畫前整理精簡文件（模式 A），交付前同步文件（模式 B），維護 `docs/README.md` 索引 |
| `wf-design` + `frontend-design` | 有介面時定設計方向、實作時避免「AI 味」 |
| `wf-plan` | 較大的變更先寫繁中計畫到 `docs/plans/` |
| `wf-verify` | 實際執行測試、lint、型別檢查、建置與套件稽核 |
| `wf-review` | 以資深工程師角度審查自己的 diff |
| `wf-explain` | 用繁中完整說明流程與商業邏輯 |
| `wf-ship` | 本機完整檢查 → PR 到 `develop` → 合併並刪除分支 |
| `wf-release` | 你說「上線」時，開 `release/YYYY-MM-DD` → `main` 的 PR |
| `wf-ci` | 建立或修改 GitHub Actions（附範本），節省 Actions 額度 |
| `wf-research` | 每週上網研究，把產品建議寫進 `docs/research-updates.md` |
| `wf-usertest` | 模擬使用者：不看程式碼、實際試用，回饋後和產品負責人討論，結論寫進 `docs/user-feedback.md` |
| `wf-autopilot` | 自主開發：AI 自己發想需求、依類別平行開發，直到你說結束 |

## 使用方式

### 1. 開新專案

GitHub「New repository」→「Repository template」選 `project-template` → clone → 開始開發。第一次對 AI 說：

> 這是一個 ___ 的專案，請幫我初始化

AI 會用 `wf-init` 選定技術、建立專案骨架、補完 `AGENTS.md` 的 Project 區塊、建立 `develop` 與 CI。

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

AI 之後會視需要建立其他文件，見[使用指南的專案文件](docs/guide.md#七專案文件)。

既有檔案的處理方式：

- `AGENTS.md`：保留原內容，在最後附加共用規則區塊
- `CLAUDE.md`：保留原內容，在開頭加入 `@AGENTS.md`（建議之後把共用內容搬進 `AGENTS.md`）
- `.gemini/settings.json`：保留其他設定，只合併 `context.fileName`
- 想先預覽不寫入：加 `--dry-run`

### 3. 更新已導入的專案

範本只在建立 repo 時複製一次，**修改共用規則後，舊專案不會自動更新**。在專案中對 AI 說「請用 ai-workflow 的 bootstrap.sh 更新這個專案的規則」，或自己執行（沒有變更就不會動任何檔案）：

```bash
cd ~/ai-workflow && git pull && ./scripts/bootstrap.sh /path/to/your-project
```

舊專案 `AGENTS.md` 的 `Involvement default: ask` 會自動改成新預設 `autonomous`；你自己改過的值不會動。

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
