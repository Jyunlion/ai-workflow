# ai-workflow

讓所有專案不論用 **Claude Code、Codex 或 Gemini CLI**（以及 Cursor、Copilot 等支援 `AGENTS.md` 的工具）開發，都遵循同一套 AI 工作流程。這份 README 說明安裝與維護；日常怎麼下指令、AI 怎麼運作，見[使用指南](docs/guide.md)。

## 快速開始

| 情境 | 做法 | 電腦要安裝東西嗎？ |
|------|------|------------------|
| **開新專案**（最常用） | GitHub「New repository」→「Repository template」選 `project-template` | 不用 |
| 既有專案導入 | 對 AI 說一句話，見[導入既有專案](#2-既有專案導入工作流程) | 不用 |
| 共用規則改了，同步到舊專案 | 對 AI 說「更新 AI 工作流程」，見[更新](#3-更新已導入的專案) | 不用 |
| 在**沒導入**的專案也想套用規則 | 安裝全域預設，見[選用：全域預設](#4-選用電腦全域預設) | 要（每台電腦一次） |

規則存在專案自己的 `AGENTS.md` 和 `.agents/skills/` 裡，任何電腦或雲端環境打開專案都會讀到。

## 運作原理

| 原則 | 做法 |
|------|------|
| **單一事實來源** | 所有 AI 共用規則只寫在 `AGENTS.md`（跨工具標準），各工具的專屬檔案只「指向」它 |
| **共用技能** | 只在特定時候需要的流程封裝成 [Agent Skills](https://agentskills.io)（`SKILL.md` 開放標準），放在 `.agents/skills/`，平常只載入名稱與描述；只有部分情況才用得到的範本與清單放在 `references/`，需要時才讀 |
| **可更新** | 共用規則包在 `ai-workflow:core` 標記區塊中，說「更新 AI 工作流程」就能更新，不會動到你寫的專案內容 |

| 工具 | 專案指令 | Skills |
|------|----------|--------|
| Claude Code | `CLAUDE.md` 第一行 `@AGENTS.md` 匯入 | `.claude/skills/<name>` → 符號連結到 `.agents/skills/<name>` |
| Codex | 原生讀 `AGENTS.md` | 原生讀 `.agents/skills/` |
| Gemini CLI | `.gemini/settings.json` 設定 `context.fileName` 包含 `AGENTS.md` | 讀 `.agents/skills/`（`AGENTS.md` 也有指示 AI 去讀） |
| Cursor / Copilot 等 | 原生讀 `AGENTS.md` | 依工具支援程度 |

AI 每次啟動會自動載入：專案的 `AGENTS.md`（Project 區塊由你或 AI 填寫，core 區塊由套件管理）、skills 的名稱與描述（用到才讀全文），以及選用的個人全域預設（與專案規則衝突時以專案為準）。規則內容摘要見[使用指南](docs/guide.md#一共用規則摘要)。

## Skills

AI 會依流程自動使用，不需要你指定；只有 `wf-ui-check`、`wf-code-check`、`wf-usage`、`wf-release`、`wf-autopilot` 和 `wf-update` 是你要求時才執行。

### 你說什麼，會執行哪個 skill

意思相近就會觸發，不必一字不差。更多說法與寫法見[提示詞範例](docs/guide.md#三提示詞範例)。

| 你說 | 執行的 skill |
|------|--------------|
| **開發** | |
| 「這是一個 ___ 的專案，請幫我初始化」 | `wf-kickoff` → `wf-init` |
| 「重新確認專案方向：…」 | `wf-kickoff` |
| 「新增 ___ 功能」 | `wf-docs` → `wf-plan`（有介面加 `wf-design`，動到結構、資料表或 API 加 `wf-architecture`）→ 實作 → `wf-verify` → `wf-review` → `wf-docs` → `wf-explain` → `wf-ship` |
| 「我要看計畫：新增 ___」 | 同上，計畫和交付說明完成後各停下來等你核准 |
| 「先幫我規劃 ___，只寫計畫」 | `wf-docs` → `wf-plan`，寫完就停 |
| 「把按鈕文字改成 ___」等小修改 | 直接改 → `wf-verify` → `wf-docs` → `wf-ship` |
| 「上線」「發布」 | `wf-release` |
| **自主開發** | |
| 「開始自主開發」「繼續自主開發」 | `wf-autopilot`，還沒選過方向會先執行 `wf-kickoff` |
| 「結束」「收尾」「先上線結束」「立刻停止」 | `wf-autopilot` 收尾；「先上線結束」再加 `wf-usertest` 與 `wf-release` |
| **檢查，只回報不修改** | |
| 「檢查畫面」「有沒有跑版」「檢查直覺性」 | `wf-ui-check` |
| 「檢查程式碼」「完整檢查程式碼」「檢查資安」 | `wf-code-check` |
| 「檢查用量」「檢查 AI 工作效率」 | `wf-usage` |
| **單獨使用** | |
| 「整理目前所有文件」「檢查文件和程式碼有沒有一致」 | `wf-docs` |
| 「幫這個專案定設計方向」 | `wf-design` |
| 「整理這個專案的架構」 | `wf-architecture` |
| 「說明 ___ 的流程與商業邏輯」 | `wf-explain` |
| 「幫我 review ___ 分支」 | `wf-review` |
| 「幫我做一輪使用者測試」「試用看看」 | `wf-usertest` |
| 「執行每週研究」 | `wf-research` |
| 「幫我設定 CI 與部署」 | `wf-ci` |
| 「更新 AI 工作流程」 | `wf-update` |

### 各 skill 的用途

| Skill | 用途 |
|-------|------|
| `wf-kickoff` | 每個新專案開頭問一次方向：提出 2～3 個方向並附畫面示意或情境，再用選擇題確認大方向，以及要不要採用現成的 skill 或開源專案，寫進 `docs/product.md` |
| `wf-init` | 新專案初始化：選定技術、建立骨架、安裝你同意採用的 skill 與開源專案、補完 Project 區塊、建立 `develop` 與 CI |
| `wf-docs` | 計畫前整理精簡文件（模式 A）；每個項目完成時評估相關文件是否需要更新、整理或精簡（模式 B）；你要求時整理整個專案的文件，並找出漏寫、矛盾與失效連結（模式 C）；整理時，描述有對應的專有名詞就直接改用；維護 `docs/README.md` 索引 |
| `wf-design` + `frontend-design` | 有介面時先大量參考外部資源，定出專案自己的使用體驗與視覺設計，讓第一次使用的人不看說明就能完成主要任務；實作時避免「AI 味」 |
| `wf-architecture` | 參考官方與業界指南，定出專案自己的資料夾結構、模組依賴、資料庫與 API 規範，並記錄架構決策 |
| `wf-plan` | 較大的變更先寫繁中計畫到 `docs/plans/` |
| `wf-verify` | 實際執行和改動相關的測試、lint、型別檢查、建置，有介面時實際走一遍流程（完整檢查交給 CI） |
| `wf-review` | 對照驗收條件、商業規則、資安與架構審查一次自己的 diff，有介面時也檢查使用體驗、視覺引導，並刪掉多餘的說明文字 |
| `wf-ui-check` | 你說「檢查畫面」時，用瀏覽器量測並看截圖，檢查版面、不同裝置、載入與狀態、好不好用、功能、內容與品質共 21 項；說「檢查直覺性」時，改以新手身分走完主要任務（認知走查），找出卡在哪一步與原因。只回報、不改程式碼 |
| `wf-code-check` | 你說「檢查程式碼」時，健檢整個專案（前後端一起）：執行測試與掃描工具（不碰你的開發資料庫）、在全部檔案搜尋危險寫法，再讀高風險的程式碼並抽樣其餘部分（說「完整檢查程式碼」就全部讀過），檢查權限與資安、外洩的金鑰（含 Git 歷史）、資料一致性、穩定性、效能、架構、重複與沒用的程式碼、測試。每個問題附位置與證據，只回報、不改程式碼 |
| `wf-usage` | 你說「檢查用量」時，讀本機的 Claude Code 與 Codex 對話紀錄，只分析目前這個專案（含 worktree 與子代理）：token 花在哪、哪些工具輸出最占空間、實際用了哪些 skill、有沒有重複或空等、暫停太久或壓縮後重寫了多少快取、子代理是否真的並行。只回報、不修改 |
| `wf-explain` | 用繁中完整說明流程與商業邏輯 |
| `wf-ship` | 相關檢查 → PR 到 `develop` → CI 通過後合併並刪除分支 |
| `wf-release` | 你說「上線」時，開 `release/YYYY-MM-DD` → `main` 的 PR |
| `wf-ci` | 建立或修改 GitHub Actions（附範本），較重的檢查只在發布時跑 |
| `wf-research` | 每週上網研究，把產品建議寫進 `docs/research-updates.md` |
| `wf-usertest` | 模擬使用者：不看程式碼、實際試用，回饋後和產品負責人討論，結論寫進 `docs/user-feedback.md` |
| `wf-autopilot` | 自主開發：AI 自己發想需求、依類別在背景並行開發、分批合併，直到你說結束 |
| `wf-update` | 你說「更新 AI 工作流程」時，把共用規則與 skills 更新到最新版，保留專案自己的內容 |

## 使用方式

### 1. 開新專案

GitHub「New repository」→「Repository template」選 `project-template` → clone → 開始開發。第一次對 AI 說：

> 這是一個 ___ 的專案，請幫我初始化

AI 會先用 `wf-kickoff` 請你選方向（可以直接回「照建議」），再用 `wf-init` 選定技術、建立專案骨架、補完 `AGENTS.md` 的 Project 區塊、建立 `develop` 與 CI。

### 2. 既有專案：導入工作流程

在專案中對 AI 說：

> 請把 https://github.com/Jyunlion/ai-workflow clone 到暫存目錄，照裡面的 template/.agents/skills/wf-update/SKILL.md 更新這個專案

AI 會套用規則、補完 `AGENTS.md` 的 Project 區塊，並開 PR 合併進 `develop`。

想自己執行的話，先 clone 本 repo（只需一次），再對專案執行 `bootstrap.sh`，後續步驟會印在最後（加 `--dry-run` 可以先預覽，不寫入檔案）：

```bash
git clone https://github.com/Jyunlion/ai-workflow.git ~/ai-workflow
```

```bash
~/ai-workflow/scripts/bootstrap.sh /path/to/your-project
```

導入後專案會多出：

```
AGENTS.md                 # 共用指令（Project 區塊由你或 AI 填，core 區塊由套件管理）
CLAUDE.md                 # @AGENTS.md
.gemini/settings.json     # 讓 Gemini CLI 讀 AGENTS.md
.agents/skills/           # wf-* 工作流程 skills 與 frontend-design（+ 你自己的 skills）
.agents/doctor.sh         # 設定檢查
.agents/.ai-workflow-version  # 目前同步到的版本，更新時用來比對，不要刪
.claude/skills/           # 符號連結到 .agents/skills
docs/README.md            # 文件索引
docs/plans/               # AI 寫的實作計畫（繁中）
```

AI 之後會視需要建立其他文件，見[使用指南的專案文件](docs/guide.md#七專案文件)。

既有檔案的處理方式：

- `AGENTS.md`：保留原內容，在最後附加待填寫的 Project 區塊與共用規則區塊；舊預設 `Involvement default: ask` 會改成 `autonomous`，你自己改過的值不會動
- `CLAUDE.md`：保留原內容，在開頭加入 `@AGENTS.md`（建議之後把共用內容搬進 `AGENTS.md`）
- `.gemini/settings.json`：保留其他設定，只合併 `context.fileName`

### 3. 更新已導入的專案

範本只在建立 repo 時複製一次，**修改共用規則後，舊專案不會自動更新**。在專案中對 AI 說：

> 更新 AI 工作流程

AI 會用 `wf-update` 抓最新版、保留專案自己改過的內容、開 PR 合併進 `develop`，再告訴你改了哪些規則。專案裡還沒有 `wf-update` 的話，第一次改用[導入既有專案](#2-既有專案導入工作流程)的那句話。

也可以自己執行（沒有變更就不會動任何檔案；既有的 `CLAUDE.md`、Project 區塊與 `docs/` 不會更新，要自己對照）：

```bash
cd ~/ai-workflow && git pull && ./scripts/bootstrap.sh /path/to/your-project
```

### 4. 選用：電腦全域預設

只有在**沒導入本套件的專案**（例如還沒處理的舊 repo、臨時資料夾）也想讓 AI 遵守語言、技術選型與基本流程時才需要。只影響這台電腦本機執行的 Claude Code、Codex、Gemini CLI；雲端環境（如 claude.ai 網頁版）不會讀取。

先照[第 2 節](#2-既有專案導入工作流程) clone 本 repo，再執行（Windows 用 Git Bash）：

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
| 修改所有專案共用的規則 | 改 `template/AGENTS.md` 的 core 區塊或 `template/.agents/skills/`，推上去後先同步 `project-template`（見下方），再到各專案對 AI 說「更新 AI 工作流程」 |
| 修改個人全域預設 | 改 `global/global-rules.md`，再執行 `install-global.sh` |
| 只改某個專案的規則 | 直接改該專案 `AGENTS.md` 的 Project 區塊 |
| 新增專案專屬 skill | 建立 `.agents/skills/<名稱>/SKILL.md`（名稱只能用小寫英數與 `-`，不要用 `wf-` 開頭或 `frontend-design`，更新時會被覆蓋；內容用英文），再連結到 `.claude/skills/` 給 Claude Code（可以請 AI 做，或重跑 `bootstrap.sh` 自動連結） |

**同步 `project-template`**：它不會自動更新，沒同步的話，新專案拿到的還是舊規則。兩個 repo 放在同一層資料夾，在 `project-template` 裡執行後 commit 並推上 `main`（`CLAUDE.md`、Project 區塊與 `docs/` 有改時要自己對照）：

```bash
../ai-workflow/scripts/bootstrap.sh .
```

也可以直接請 AI 代勞，例如在本 repo 中說：「在共用規則加一條：所有 API 都要有 rate limit，並同步 project-template」。

**Windows**：請用 Git Bash 執行。無法建立符號連結時，bootstrap 會自動改用複製模式（也可手動加 `--copy`）；複製模式下只修改 `.agents/skills/`，改完重跑 bootstrap 同步。

## 檢查與測試

```bash
.agents/doctor.sh          # 在專案中檢查設定是否完整
```

```bash
~/ai-workflow/scripts/test.sh   # 套件本身的端對端測試（CI 在 Linux 執行，只改 README 或 docs/ 時不跑；macOS 只在 scripts/ 或 CI 設定有改時與每週一執行）
```

## 第三方內容

`template/.agents/skills/frontend-design/` 取自 [anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/frontend-design)，依 Apache License 2.0 授權，未經修改，授權全文見同資料夾的 `LICENSE.txt`。
