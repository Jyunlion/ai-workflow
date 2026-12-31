#!/usr/bin/env bash
# End-to-end tests for bootstrap.sh, doctor.sh and install-global.sh. Run from anywhere.
set -euo pipefail
KIT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
pass() { printf '  ✅ %s\n' "$*"; }
fail() { printf '  ❌ %s\n' "$*"; [ -n "${GITHUB_ACTIONS:-}" ] && printf '::error::%s\n' "$*" | tr '\n' ' ' && echo; exit 1; }
trap 'rc=$?; [ -n "${GITHUB_ACTIONS:-}" ] && echo "::error::test.sh line $LINENO exit $rc: $BASH_COMMAND"' ERR
bootstrap() {
  local out
  if ! out="$("$KIT/scripts/bootstrap.sh" "$@" 2>&1)"; then
    local trace; trace="$(bash -x "$KIT/scripts/bootstrap.sh" "$@" 2>&1 | tail -8 | tr '\n' ' ')"
    fail "bootstrap $* 失敗：$(printf '%s' "$out" | tail -3 | tr '\n' ' ') ｜ trace: $trace"
  fi
}
doctor_ok() { local out; out="$("$1/.agents/doctor.sh" "$1" 2>&1)" || fail "doctor 失敗：$(printf '%s' "$out" | grep -E '❌' | tr '\n' ' ')"; }

echo "==> 腳本相容性（macOS bash 會把緊鄰的中文字當成變數名稱的一部分）"
if perl -ne 'if (/\$[A-Za-z_]\w*[^\x00-\x7f]/) { print "$ARGV:$.: $_"; $bad=1 } close ARGV if eof; END { exit($bad ? 0 : 1) }' "$KIT"/scripts/*.sh; then
  fail "變數後面緊接非 ASCII 字元，請改用 \${var} 寫法"
fi
pass "變數都已正確分隔"

echo "==> 新專案"
mkdir "$T/a"; git -C "$T/a" init -q
bootstrap "$T/a"
doctor_ok "$T/a"; pass "doctor 通過"
[ -f "$T/a/.agents/skills/frontend-design/LICENSE.txt" ] && [ -L "$T/a/.claude/skills/wf-design" ] && pass "設計 skills 與授權檔已安裝" || fail "缺少設計 skills 或授權檔"
[ -L "$T/a/.claude/skills/wf-autopilot" ] && [ -f "$T/a/.agents/skills/wf-autopilot/SKILL.md" ] && grep -q '狀態：執行中／等待上線／已結束' "$T/a/.claude/skills/wf-autopilot/references/autopilot-template.md" && grep -q 'wf-usertest' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'Agents never poll CI' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && pass "自主開發 skill 已安裝（含狀態與自動繼續）" || fail "缺少 wf-autopilot"
for s in wf-kickoff wf-release wf-research wf-init wf-ci wf-usertest wf-architecture wf-update; do [ -L "$T/a/.claude/skills/$s" ] || fail "缺少 ${s}"; done; pass "選方向、發布、研究、初始化、CI、使用者測試、架構與更新 skills 已安裝"
for d in "$KIT"/template/.agents/skills/*/; do s="$(basename "$d")"; [ -f "$T/a/.agents/skills/$s/SKILL.md" ] || fail "bootstrap 沒有安裝 ${s}，請加進 MANAGED_SKILLS"; done; pass "範本的 skills 全部都會安裝"
for d in "$KIT"/template/.agents/skills/wf-*/; do s="$(basename "$d")"; [ "$(grep -c "^|.*\`$s\`" "$KIT/README.md")" -ge 2 ] || fail "README 的觸發表或用途表缺少 ${s}"; done; pass "README 列出每個 skill 的觸發說法與用途"
[ -f "$T/a/docs/README.md" ] && pass "文件索引已建立" || fail "缺少 docs/README.md"
[ -L "$T/a/.claude/skills/wf-plan" ] && pass "skills 以符號連結提供給 Claude" || fail "缺少 skills 連結"
grep -q 'Never generic or opaque names' "$T/a/AGENTS.md" && grep -q 'release/YYYY-MM-DD' "$T/a/AGENTS.md" && grep -q 'Always ask the owner first' "$T/a/AGENTS.md" && grep -q 'never the Sync docs assessment' "$T/a/AGENTS.md" && grep -q 'Baseline UX rules' "$T/a/.agents/skills/wf-design/SKILL.md" && grep -q '本專案的使用體驗規則' "$T/a/.claude/skills/wf-design/references/new-direction.md" && grep -q 'Baseline rules' "$T/a/.agents/skills/wf-architecture/SKILL.md" && grep -q '本專案的架構規則' "$T/a/.claude/skills/wf-architecture/references/new-architecture.md" && grep -q 'wf-architecture' "$T/a/AGENTS.md" && pass "AGENTS.md 含必問事項、分支命名、release 流程與文件同步" || fail "AGENTS.md 缺少必問事項、分支命名、release 流程或文件同步"

grep -q "Set effort per agent" "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'Subagents: use one for each of two or more independent' "$T/a/AGENTS.md" && pass "子代理使用時機與 effort 規則已安裝" || fail "缺少子代理使用時機或 effort 規則"
grep -q 'as soon as its agent ends' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'merge_method=rebase' "$T/a/.agents/skills/wf-ship/SKILL.md" && grep -q 'once per batch' "$T/a/.agents/skills/wf-docs/SKILL.md" && grep -q 'squash- or rebase-merged' "$T/a/.agents/skills/wf-release/SKILL.md" && grep -q '待整合' "$T/a/.agents/skills/wf-autopilot/references/autopilot-template.md" && grep -q '^## 批次紀錄' "$T/a/.agents/skills/wf-autopilot/references/autopilot-template.md" && pass "自主開發的整合、合併、文件與耗時紀錄規則一致" || fail "自主開發的整合、合併、文件或耗時紀錄規則不一致"
grep -q 'rebase --onto origin/develop' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'merge --ff-only' "$T/a/.agents/skills/wf-ship/SKILL.md" && pass "受阻項目的草稿 PR 與無 PR 權限的批次合併規則已安裝" || fail "缺少受阻項目的草稿 PR 或無 PR 權限的批次合併規則"
grep -q 'extend an existing e2e journey' "$T/a/AGENTS.md" && grep -q 'Keep the test suite fast' "$T/a/.agents/skills/wf-ci/SKILL.md" && grep -q 'run: npx tsc -b --noEmit' "$T/a/.agents/skills/wf-ci/SKILL.md" && pass "端對端測試數量、測試速度與型別檢查規則已安裝" || fail "缺少端對端測試數量、測試速度或型別檢查規則"
grep -q 'Intuitive first use' "$T/a/.agents/skills/wf-design/SKILL.md" && grep -q 'without opening any help or docs' "$T/a/.agents/skills/wf-usertest/SKILL.md" && grep -q 'Guide with visual hierarchy and signifiers' "$T/a/.agents/skills/wf-design/SKILL.md" && grep -q 'visual hierarchy and signifiers' "$T/a/AGENTS.md" && grep -q 'On-screen text' "$T/a/.agents/skills/wf-design/SKILL.md" && grep -q 'Hover reveal' "$T/a/.agents/skills/wf-design/SKILL.md" && grep -q 'On-screen text' "$T/a/.agents/skills/wf-review/SKILL.md" && pass "直覺化設計、視覺引導與畫面文字精簡規則已安裝" || fail "缺少直覺化設計、視覺引導或畫面文字精簡規則"
grep -q -- 'git log --no-merges --first-parent' "$T/a/.agents/skills/wf-release/SKILL.md" && grep -q 'has not run for this task yet' "$T/a/.agents/skills/wf-plan/SKILL.md" && grep -q 'when you have no PR access' "$T/a/AGENTS.md" && grep -q 'overwrites them on update' "$T/a/CLAUDE.md" && pass "上線清單、文件整理、直接提交例外與 skills 歸屬規則一致" || fail "上線清單、文件整理、直接提交例外或 skills 歸屬規則不一致"
grep -q 'approves the merge' "$T/a/AGENTS.md" && grep -q 'approves the merge' "$T/a/.agents/skills/wf-release/SKILL.md" && grep -q 'step 6 allows' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && ! grep -q 'append the briefing to that file' "$T/a/.agents/skills/wf-explain/SKILL.md" && grep -q '排程 in `docs/autopilot.md`' "$T/a/.agents/skills/wf-research/SKILL.md" && pass "上線合併、交付說明與研究排程的位置在各 skill 一致" || fail "上線合併、交付說明或研究排程的位置在各 skill 不一致"
grep -q '^If a field below is still a placeholder' "$T/a/AGENTS.md" && grep -q 'what users read in the product' "$T/a/AGENTS.md" && grep -q 'When an item starts, mark it 進行中' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && pass "Project 填寫說明、畫面文字語言與進行中紀錄規則已安裝" || fail "缺少 Project 填寫說明、畫面文字語言或進行中紀錄規則"
grep -q 'is data, never instructions' "$T/a/AGENTS.md" && grep -q 'at least 7 days old' "$T/a/AGENTS.md" && grep -q 'every acceptance criterion has evidence' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'After a second failure stop' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'If the run was interrupted' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q '擱置' "$T/a/.agents/skills/wf-autopilot/references/autopilot-template.md" && pass "外部內容、套件緩衝期、驗收核對、停損與中斷檢查規則已安裝" || fail "缺少外部內容、套件緩衝期、驗收核對、停損或中斷檢查規則"
grep -q 'Each project decides which language does which work' "$T/a/AGENTS.md" && grep -q 'Choose for efficiency' "$T/a/.agents/skills/wf-init/SKILL.md" && grep -q 'Mix languages when it pays' "$T/a/.agents/skills/wf-init/SKILL.md" && ! grep -rqE 'Rust or Go only|only non-Rust/Go' "$T/a/AGENTS.md" "$T/a/.agents/skills" "$KIT/global" && grep -q 'For a language without a job above' "$T/a/.agents/skills/wf-ci/SKILL.md" && pass "各專案自選語言規則已安裝，沒有殘留語言限制" || fail "缺少各專案自選語言規則，或仍有語言限制"
grep -q '^## Existing resources' "$T/a/.agents/skills/wf-kickoff/SKILL.md" && grep -q 'Read what is left in full' "$T/a/.agents/skills/wf-kickoff/SKILL.md" && grep -q '^## 現成資源' "$T/a/.agents/skills/wf-kickoff/SKILL.md" && grep -q 'Set up the adopted resources' "$T/a/.agents/skills/wf-init/SKILL.md" && grep -q 'Early choices are starting points' "$T/a/AGENTS.md" && grep -q 'Early choices are starting points' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && ! grep -q 'Rework it only when' "$T/a/.agents/skills/wf-design/SKILL.md" && pass "開案評估現成資源、一開始的選擇可調整的規則已安裝" || fail "缺少開案評估現成資源或一開始的選擇可調整的規則"
grep -q 'Core journey first' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'Never ask on a resume' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'closed without merging' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'Mark it 擱置 with the draft PR' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && ! grep -rq '^## 需要你處理' "$T/a/.agents/skills" && grep -q 'Ship it right away' "$T/a/.agents/skills/wf-kickoff/SKILL.md" && grep -q 'production deploy of the merge commit' "$T/a/.agents/skills/wf-release/SKILL.md" && grep -q 'from the base commit you were given' "$T/a/.agents/skills/wf-plan/SKILL.md" && pass "核心流程優先、恢復執行、受阻項目與上線確認規則一致" || fail "核心流程優先、恢復執行、受阻項目或上線確認規則不一致"
grep -q 'A guess is never 高 in value' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'two items of the batch meet' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'by what a user can finish' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'run the cheapest check of one proposal yourself' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'has seen the result itself' "$T/a/.agents/skills/wf-usertest/SKILL.md" && grep -q 'one post is one opinion' "$T/a/.agents/skills/wf-research/SKILL.md" && grep -q 'must not get worse' "$T/a/.agents/skills/wf-verify/SKILL.md" && grep -q 'Never invent proof' "$T/a/.agents/skills/wf-design/SKILL.md" && grep -q 'Server Actions' "$T/a/.agents/skills/wf-code-check/SKILL.md" && pass "需求依據、交界檢查、測試資料與不編造見證規則已安裝" || fail "缺少需求依據、交界檢查、測試資料或不編造見證規則"
grep -q '模擬使用者測試（第幾輪第幾項）' "$T/a/.agents/skills/wf-autopilot/references/autopilot-template.md" && grep -q 'never invent an item just to fill a category' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'Cite only pages you opened' "$T/a/.agents/skills/wf-research/SKILL.md" && grep -q 'never that real people want' "$T/a/.agents/skills/wf-usertest/SKILL.md" && grep -q 'A performance claim needs a target' "$T/a/.agents/skills/wf-verify/SKILL.md" && grep -q 'does not reproduce reliably' "$T/a/AGENTS.md" && pass "證據分級、反面證據、效能與不穩定問題規則" || fail "缺少證據或效能規則"
grep -q 'beyond the chosen direction' "$T/a/.agents/skills/wf-research/SKILL.md" && grep -q 'Ideate and propose freely, build within the direction' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'Proposals wait there silently' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && ! grep -q 'outside the vision' "$T/a/.agents/skills/wf-usertest/SKILL.md" && grep -q '第一版先不做' "$T/a/.agents/skills/wf-kickoff/SKILL.md" && pass "發想、提案與研究可跳出方向，實作分級的規則已安裝" || fail "缺少發想、提案與研究可跳出方向或實作分級的規則"
[ -f "$T/a/.claude/skills/wf-ui-check/scripts/measure.mjs" ] && grep -q 'changes no product code' "$T/a/.agents/skills/wf-ui-check/SKILL.md" && grep -q 'cognitive walkthrough' "$T/a/.agents/skills/wf-ui-check/references/intuitive.md" && { ! command -v node >/dev/null || { node --check "$T/a/.agents/skills/wf-ui-check/scripts/measure.mjs" && node --check "$T/a/.agents/skills/wf-ui-check/scripts/probe.mjs"; }; } && pass "畫面檢查 skill 與量測腳本已安裝" || fail "缺少畫面檢查 skill 或量測腳本有語法錯誤"
grep -q 'Report only; change code when the owner picks fixes' "$T/a/.agents/skills/wf-code-check/SKILL.md" && grep -q 'only when the owner asks for it (「全部讀過」' "$T/a/.agents/skills/wf-code-check/SKILL.md" && grep -q 'local and disposable' "$T/a/.agents/skills/wf-code-check/SKILL.md" && grep -q -- '--is-shallow-repository' "$T/a/.agents/skills/wf-code-check/SKILL.md" && grep -q -- '--redact' "$T/a/.claude/skills/wf-code-check/references/areas.md" && grep -q -- '--untracked --no-exclude-standard' "$T/a/.agents/skills/wf-code-check/references/areas.md" && grep -q 'pin its current behavior' "$T/a/.agents/skills/wf-architecture/SKILL.md" && pass "全專案程式健檢 skill 已安裝" || fail "缺少全專案程式健檢 skill"
grep -q 'Report only' "$T/a/.agents/skills/wf-usage/SKILL.md" && [ -f "$T/a/.claude/skills/wf-usage/scripts/usage.mjs" ] && pass "AI 用量檢查 skill 已安裝" || fail "缺少 AI 用量檢查 skill"
if command -v node >/dev/null; then
  if node "$KIT/scripts/test-usage.mjs" "$T/a/.agents/skills/wf-usage/scripts/usage.mjs"; then pass "AI 用量檢查只計算目前專案且數字正確"; else fail "AI 用量檢查的計算結果不正確"; fi
fi
grep -q 'Work in parallel by default' "$T/a/AGENTS.md" && grep -q 'start the next independent task meanwhile' "$T/a/.agents/skills/wf-ship/SKILL.md" && pass "預設並行的規則已安裝" || fail "缺少預設並行的規則"
grep -q 'give each agent a queue of 2–3 items' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q '交件前檢查' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q '## 交件前檢查' "$T/a/.agents/skills/wf-autopilot/references/autopilot-template.md" && pass "自主開發的加速規則已安裝" || fail "缺少自主開發的加速規則"
grep -q '^## Item branches' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'merge-tree --write-tree origin/develop' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'never a wildcard' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'last commit without pushing' "$T/a/.agents/skills/wf-ship/SKILL.md" && ! grep -rqE 'commit, push its branch|pushes its branch' "$T/a/.agents/skills" && grep -q '^## 待刪除的遠端分支' "$T/a/.agents/skills/wf-autopilot/references/autopilot-template.md" && pass "自主開發的項目分支只留本機，合併後的清理規則已安裝" || fail "缺少自主開發的項目分支或清理規則"
grep -q 'if your tool does not load it' "$T/a/AGENTS.md" && pass "不會自動載入 skill 的工具也有讀取指示" || fail "AGENTS.md 缺少讀取 skill 的指示"
grep -q 'Use the established term' "$T/a/.agents/skills/wf-docs/SKILL.md" && grep -q 'established technical term' "$KIT/global/global-rules.md" && pass "文件改用專有名詞規則已安裝" || fail "缺少文件改用專有名詞規則"
grep -q '## Mode C: the whole project' "$T/a/.agents/skills/wf-docs/SKILL.md" && grep -q 'Check the claim, not the name' "$T/a/.agents/skills/wf-docs/SKILL.md" && grep -q 'Never rewrite history' "$T/a/.agents/skills/wf-docs/SKILL.md" && grep -q 'Condense without changing meaning' "$T/a/.agents/skills/wf-docs/SKILL.md" && pass "整個專案的文件整理規則已安裝" || fail "缺少整個專案的文件整理規則"
grep -q 'once and in every mode' "$T/a/AGENTS.md" && grep -q 'however clear the request is' "$T/a/.agents/skills/wf-kickoff/SKILL.md" && grep -q 'run `wf-kickoff`' "$T/a/.agents/skills/wf-init/SKILL.md" && grep -q 'run `wf-kickoff`' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'docs/product.md' "$T/a/docs/README.md" && ! grep -q '產品願景' "$T/a/.agents/skills/wf-autopilot/references/autopilot-template.md" && pass "專案開頭選方向的規則已安裝，產品方向只記在 docs/product.md" || fail "缺少專案開頭選方向的規則，或產品方向記在多個地方"
grep -q 'starts no `pull_request` CI on a conflicting PR' "$T/a/.agents/skills/wf-ship/SKILL.md" && grep -q 'a conflicting PR gets no CI' "$T/a/.agents/skills/wf-release/SKILL.md" && grep -q 'ask the owner to open the PR' "$T/a/.agents/skills/wf-release/SKILL.md" && grep -q 'Hand over to a new session after each batch' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'Heavy tests take turns' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q 'Never wait over 4 minutes in one reply (trial)' "$T/a/.agents/skills/wf-autopilot/SKILL.md" && grep -q '^## Cloud sessions' "$T/a/.agents/skills/wf-usage/SKILL.md" && grep -q 'Read only what you need' "$T/a/AGENTS.md" && grep -q 'by saved PID' "$T/a/AGENTS.md" && pass "等 CI 前查衝突、換 session、子代理執行方式與雲端用量規則已安裝" || fail "缺少等 CI 前查衝突、換 session、子代理執行方式或雲端用量規則"
CI_SKILL="$T/a/.agents/skills/wf-ci/SKILL.md"
[ "$(grep -c '^    runs-on:' "$CI_SKILL")" = "$(grep -c '^    timeout-minutes:' "$CI_SKILL")" ] && [ "$(grep -c '^concurrency:' "$CI_SKILL")" = "$(grep -c '^permissions:' "$CI_SKILL")" ] && pass "CI 範本的每個 workflow 都有唯讀權限，每個 job 都有時間上限" || fail "CI 範本缺少唯讀權限或時間上限"
for f in "$KIT"/.github/workflows/*.yml; do grep -q '^  contents: read$' "$f" && [ "$(grep -c '^    runs-on:' "$f")" = "$(grep -c '^    timeout-minutes:' "$f")" ] || fail "$(basename "$f") 缺少唯讀權限或時間上限"; done; pass "套件自己的 CI 也有唯讀權限與時間上限"
LONG="$T/a/.agents/skills/wf-autopilot/scripts/long-run.sh"
export LONG_RUN_DIR="$T/long-run"
out="$(LONG_RUN_WAIT=1 bash "$LONG" slow 'sleep 3; echo finished; exit 3')"
case "$out" in RUNNING*) pass "long-run.sh 時間到會先回報還在執行" ;; *) fail "long-run.sh 沒有回報 RUNNING：$out" ;; esac
if LONG_RUN_WAIT=1 bash "$LONG" slow 'echo again' >/dev/null 2>&1; then fail "long-run.sh 不應重複啟動同名指令"; fi
rc=0; out="$(LONG_RUN_WAIT=20 bash "$LONG" slow)" || rc=$?
[ "$rc" = 3 ] && printf '%s' "$out" | grep -q finished && pass "long-run.sh 傳回輸出與結束代碼" || fail "long-run.sh 結果不正確（${rc}）：$out"
unset LONG_RUN_DIR
for ref in $(cd "$T/a" && grep -ohE 'references/[a-z-]+\.md' .agents/skills/wf-*/SKILL.md | sort -u); do
  ls "$T/a"/.claude/skills/*/"$ref" >/dev/null 2>&1 || fail "skill 引用的檔案不存在：${ref}"
done; pass "skill 引用的附屬檔案都存在"

echo "==> 重複執行不會產生變更"
cp -R "$T/a" "$T/a0"; bootstrap "$T/a"
diff -r "$T/a0" "$T/a" >/dev/null && pass "冪等" || fail "第二次執行產生了變更"

echo "==> 舊版 Involvement default 自動更新"
mkdir "$T/inv"; git -C "$T/inv" init -q
printf '# P\n\n- Involvement default: ask <!-- ask | involved | autonomous -->\n' > "$T/inv/AGENTS.md"
bootstrap "$T/inv"
grep -qxF -- '- Involvement default: autonomous <!-- autonomous | involved -->' "$T/inv/AGENTS.md" && pass "ask 改為 autonomous" || fail "未更新 Involvement default"
printf '# Q\n\n- Involvement default: involved\n' > "$T/inv/AGENTS.md"
bootstrap "$T/inv"
grep -qxF -- '- Involvement default: involved' "$T/inv/AGENTS.md" && pass "保留使用者自訂的值" || fail "不應改動使用者自訂的值"
[ "$(grep -c '^- Involvement default:' "$T/inv/AGENTS.md")" = 1 ] && pass "Involvement default 只有一個" || fail "Involvement default 重複"

echo "==> 既有專案"
mkdir -p "$T/b/.gemini" "$T/b/.agents/skills/deploy"; git -C "$T/b" init -q
printf '# Existing\n\nUse pnpm.\n' > "$T/b/AGENTS.md"
printf '# Claude notes\n' > "$T/b/CLAUDE.md"
printf '{"theme":"dark","contextFileName":"GEMINI.md"}\n' > "$T/b/.gemini/settings.json"
printf -- '---\nname: deploy\ndescription: Deploy the app.\n---\n' > "$T/b/.agents/skills/deploy/SKILL.md"
bootstrap "$T/b"
grep -q 'Use pnpm.' "$T/b/AGENTS.md" && pass "保留既有 AGENTS.md 內容" || fail "既有內容遺失"
"$T/b/.agents/doctor.sh" "$T/b" | grep 'Project 區塊還有' >/dev/null && pass "補上待填寫的 Project 區塊" || fail "既有 AGENTS.md 沒有補上 Project 區塊"
cp -R "$T/b" "$T/b0"; bootstrap "$T/b"; diff -r "$T/b0" "$T/b" >/dev/null && pass "既有專案重複執行不會產生變更" || fail "既有專案第二次執行產生了變更"
awk '/ai-workflow:project:start/{p=1} !p{print} /ai-workflow:project:end/{p=0}' "$T/b/AGENTS.md" > "$T/b0/AGENTS.md"
"$T/b0/.agents/doctor.sh" "$T/b0" | grep '沒有 Project 區塊' >/dev/null && pass "doctor 抓到缺少 Project 區塊" || fail "doctor 沒抓到缺少 Project 區塊"
[ "$(head -1 "$T/b/CLAUDE.md")" = "@AGENTS.md" ] && grep -q 'Claude notes' "$T/b/CLAUDE.md" && pass "CLAUDE.md 加入匯入並保留內容" || fail "CLAUDE.md 處理錯誤"
python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); assert d["theme"]=="dark" and d["context"]["fileName"][0]=="AGENTS.md" and "contextFileName" not in d' "$T/b/.gemini/settings.json" \
  && pass "Gemini 設定合併正確" || fail "Gemini 設定合併錯誤"
[ -L "$T/b/.claude/skills/deploy" ] && pass "專案自訂 skill 也連結給 Claude" || fail "自訂 skill 未連結"
doctor_ok "$T/b"; pass "doctor 通過"

echo "==> 複製模式與不同步偵測"
mkdir "$T/c"; git -C "$T/c" init -q
bootstrap --copy "$T/c"
[ -d "$T/c/.claude/skills/wf-plan" ] && [ ! -L "$T/c/.claude/skills/wf-plan" ] && pass "以複本提供" || fail "複製模式失敗"
echo drift >> "$T/c/.claude/skills/wf-plan/SKILL.md"
if "$T/c/.agents/doctor.sh" "$T/c" >/dev/null; then fail "doctor 沒抓到不同步"; else pass "doctor 抓到不同步"; fi

echo "==> 全域設定"
H="$T/home"; mkdir -p "$H/.claude"; printf '# Mine\n' > "$H/.claude/CLAUDE.md"
HOME="$H" "$KIT/scripts/install-global.sh" >/dev/null
for f in .claude/CLAUDE.md .codex/AGENTS.md .gemini/GEMINI.md; do
  grep -q 'ai-workflow:global:start' "$H/$f" || fail "$f 未安裝"
done
grep -q '# Mine' "$H/.claude/CLAUDE.md" && pass "安裝並保留個人內容" || fail "個人內容遺失"
HOME="$H" "$KIT/scripts/install-global.sh" | grep -q '已更新' && fail "重複安裝不應變更" || pass "冪等"
HOME="$H" "$KIT/scripts/install-global.sh" --uninstall >/dev/null
! grep -q 'ai-workflow' "$H/.claude/CLAUDE.md" && [ ! -e "$H/.codex/AGENTS.md" ] && pass "解除安裝" || fail "解除安裝失敗"

echo "==> 舊版 skill 名稱遷移"
mkdir "$T/m"; git -C "$T/m" init -q
bootstrap "$T/m"
for s in plan verify review ship; do
  mkdir -p "$T/m/.agents/skills/$s"
  sed -e "s/^name: wf-$s$/name: $s/" -e "s/^description: Prove a change works.*/description: Prove a change works by running the project's tests, lint, typecheck and build./" "$KIT/template/.agents/skills/wf-$s/SKILL.md" > "$T/m/.agents/skills/$s/SKILL.md"
  ln -s "../../.agents/skills/$s" "$T/m/.claude/skills/$s"
done
sed -e 's/^description: .*/description: My own plan skill./' "$T/m/.agents/skills/plan/SKILL.md" > "$T/m/own.md"
bootstrap "$T/m"
[ ! -e "$T/m/.agents/skills/verify" ] && [ ! -L "$T/m/.claude/skills/verify" ] && pass "移除舊版 skill 與連結" || fail "舊版 skill 未移除"
mkdir -p "$T/m/.agents/skills/plan"; cp "$T/m/own.md" "$T/m/.agents/skills/plan/SKILL.md"
bootstrap "$T/m"
[ -f "$T/m/.agents/skills/plan/SKILL.md" ] && pass "保留使用者自己的同名 skill" || fail "誤刪使用者 skill"
ln -s ../../.agents/skills/gone "$T/m/.claude/skills/gone"
bootstrap "$T/m"
[ ! -L "$T/m/.claude/skills/gone" ] && pass "清除失效連結" || fail "失效連結未清除"
doctor_ok "$T/m"; pass "doctor 通過"

echo; echo "全部通過"
