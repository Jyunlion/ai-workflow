#!/usr/bin/env bash
# Apply (or update) the ai-workflow kit in a project repository.
# Idempotent: safe to re-run to pick up kit updates or link newly added skills.
#
# Usage: scripts/bootstrap.sh [--copy] [--dry-run] [TARGET_DIR]
#   --copy     copy skills into .claude/skills instead of symlinking (Windows without symlink support)
#   --dry-run  print what would change without writing anything
set -euo pipefail

KIT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TEMPLATE="$KIT_DIR/template"
MANAGED_SKILLS=(wf-kickoff wf-init wf-ci wf-autopilot wf-research wf-usertest wf-release wf-docs wf-design wf-architecture wf-plan wf-verify wf-review wf-ui-check wf-code-check wf-usage wf-explain wf-ship wf-update frontend-design)
LEGACY_SKILLS=(
  "plan|Explore the codebase and write an implementation plan to docs/plans/"
  "verify|Prove a change works by running the project's tests"
  "review|Self-review the current diff for bugs"
  "ship|Commit verified changes with a Conventional Commit message"
)

MODE="symlink"
DRY_RUN=0
TARGET="."
for arg in "$@"; do
  case "$arg" in
    --copy) MODE="copy" ;;
    --dry-run) DRY_RUN=1 ;;
    -h|--help) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*) echo "未知參數：$arg" >&2; exit 2 ;;
    *) TARGET="$arg" ;;
  esac
done

TARGET="$(cd "$TARGET" && pwd)"
case "$(uname -s)" in MINGW*|MSYS*|CYGWIN*) [ "$MODE" = symlink ] && MODE="copy" ;; esac

say()  { printf '  %s\n' "$*"; }
act()  { if [ "$DRY_RUN" = 1 ]; then say "[dry-run] $*"; else say "$*"; fi; }
run()  { [ "$DRY_RUN" = 1 ] || "$@"; }

upsert_block() {
  local file="$1" name="$2" src="$3"
  local start="<!-- ai-workflow:$name:start -->" end="<!-- ai-workflow:$name:end -->"
  local block tmp
  block="$(awk -v s="$start" -v e="$end" '$0==s{p=1} p{print} $0==e{p=0}' "$src")"
  [ -n "$block" ] || { echo "template 缺少 $name 區塊" >&2; exit 1; }
  if grep -qF "$start" "$file"; then
    tmp="$(mktemp)"
    BLK="$block" awk -v s="$start" -v e="$end" '
      $0==s {print ENVIRON["BLK"]; skip=1; next}
      $0==e {skip=0; next}
      !skip {print}' "$file" > "$tmp"
    if cmp -s "$tmp" "$file"; then rm -f "$tmp"; return 1; fi
    run cp "$tmp" "$file"; rm -f "$tmp"
  else
    if [ "$DRY_RUN" = 0 ]; then printf '\n%s\n' "$block" >> "$file"; fi
  fi
  return 0
}

append_project_block() {
  local file="$1" block
  block="$(awk '/^<!-- ai-workflow:project:start -->$/{p=1} p{print} /^<!-- ai-workflow:project:end -->$/{p=0}' "$TEMPLATE/AGENTS.md")"
  if grep -q 'Involvement default:' "$file"; then
    block="$(printf '%s\n' "$block" | grep -v 'Involvement default:')"
  fi
  [ "$DRY_RUN" = 1 ] || printf '\n%s\n' "$block" >> "$file"
}

copy_if_missing() {
  local rel="$1"
  if [ -e "$TARGET/$rel" ]; then
    say "略過（已存在）：$rel"
  else
    act "新增：$rel"
    run mkdir -p "$(dirname "$TARGET/$rel")"
    run cp "$TEMPLATE/$rel" "$TARGET/$rel"
  fi
}

echo "==> 套用 ai-workflow 到 ${TARGET}（skills 模式：${MODE}）"

if [ ! -e "$TARGET/AGENTS.md" ]; then
  act "新增：AGENTS.md"
  run cp "$TEMPLATE/AGENTS.md" "$TARGET/AGENTS.md"
else
  if ! grep -qE '<!-- ai-workflow:(project|core):start -->' "$TARGET/AGENTS.md"; then
    act "新增：AGENTS.md 的 Project 區塊（待填寫）"
    append_project_block "$TARGET/AGENTS.md"
  fi
  if upsert_block "$TARGET/AGENTS.md" core "$TEMPLATE/AGENTS.md"; then
    act "更新：AGENTS.md 的共用規則區塊（ai-workflow:core）"
  else
    say "最新：AGENTS.md"
  fi
fi

if [ ! -e "$TARGET/CLAUDE.md" ]; then
  copy_if_missing CLAUDE.md
elif ! grep -qE '^@AGENTS\.md[[:space:]]*$' "$TARGET/CLAUDE.md"; then
  act "更新：在既有 CLAUDE.md 開頭加入 @AGENTS.md（建議把共用內容搬到 AGENTS.md）"
  if [ "$DRY_RUN" = 0 ]; then
    tmp="$(mktemp)"; { printf '@AGENTS.md\n\n'; cat "$TARGET/CLAUDE.md"; } > "$tmp"
    mv "$tmp" "$TARGET/CLAUDE.md"
  fi
else
  say "最新：CLAUDE.md"
fi

GEM="$TARGET/.gemini/settings.json"
if [ ! -e "$GEM" ]; then
  copy_if_missing .gemini/settings.json
elif grep -q '"AGENTS.md"' "$GEM"; then
  say "最新：.gemini/settings.json"
elif command -v python3 >/dev/null 2>&1; then
  act "更新：.gemini/settings.json 加入 context.fileName = AGENTS.md"
  [ "$DRY_RUN" = 1 ] || python3 - "$GEM" <<'PY'
import json, sys
p = sys.argv[1]
with open(p, encoding="utf-8") as f:
    data = json.load(f)
ctx = data.setdefault("context", {})
names = ctx.get("fileName") or data.pop("contextFileName", None) or "GEMINI.md"
names = [names] if isinstance(names, str) else list(names)
ctx["fileName"] = ["AGENTS.md"] + [n for n in names if n != "AGENTS.md"]
with open(p, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2, ensure_ascii=False)
    f.write("\n")
PY
else
  echo "  ⚠️  找不到 python3，請手動在 .gemini/settings.json 加入 \"context\": {\"fileName\": [\"AGENTS.md\", \"GEMINI.md\"]}" >&2
fi

for s in "${MANAGED_SKILLS[@]}"; do
  src="$TEMPLATE/.agents/skills/$s"; dst="$TARGET/.agents/skills/$s"
  if [ -d "$dst" ] && diff -rq "$src" "$dst" >/dev/null 2>&1; then
    say "最新：.agents/skills/$s"
  else
    act "$([ -d "$dst" ] && echo 更新 || echo 新增)：.agents/skills/$s"
    run mkdir -p "$dst"; run cp -R "$src/." "$dst/"
  fi
done

for entry in "${LEGACY_SKILLS[@]}"; do
  name="${entry%%|*}"; desc="${entry#*|}"
  f="$TARGET/.agents/skills/$name/SKILL.md"
  if [ -f "$f" ] && grep -qF "description: $desc" "$f"; then
    act "移除舊版 skill：.agents/skills/${name}（已改名為 wf-${name}）"
    run rm -rf "$TARGET/.agents/skills/$name"
    if [ -L "$TARGET/.claude/skills/$name" ] || [ -d "$TARGET/.claude/skills/$name" ]; then
      run rm -rf "$TARGET/.claude/skills/$name"
    fi
  fi
done

if [ -d "$TARGET/.claude/skills" ]; then
  for link in "$TARGET"/.claude/skills/*; do
    if [ -L "$link" ] && [ ! -e "$link" ]; then
      case "$(readlink "$link")" in
        ../../.agents/skills/*) act "移除失效連結：.claude/skills/$(basename "$link")"; run rm -f "$link" ;;
      esac
    fi
  done
fi

if [ -d "$TARGET/.agents/skills" ] || [ "$DRY_RUN" = 1 ]; then
  run mkdir -p "$TARGET/.claude/skills"
  for dir in "$TEMPLATE"/.agents/skills/* "$TARGET"/.agents/skills/*; do
    [ -d "$dir" ] || continue
    name="$(basename "$dir")"
    link="$TARGET/.claude/skills/$name"
    rel="../../.agents/skills/$name"
    if [ "$MODE" = symlink ]; then
      if [ -L "$link" ] && [ "$(readlink "$link")" = "$rel" ]; then continue; fi
      if [ -e "$link" ] && [ ! -L "$link" ]; then
        say "⚠️  略過：.claude/skills/$name 是一般資料夾（不是連結），請確認後手動處理"; continue
      fi
      act "連結：.claude/skills/$name -> $rel"
      run rm -f "$link"; run ln -s "$rel" "$link"
    else
      if [ -d "$link" ] && [ -d "$TARGET/.agents/skills/$name" ] && diff -rq "$TARGET/.agents/skills/$name" "$link" >/dev/null 2>&1; then continue; fi
      act "複製：.agents/skills/$name -> .claude/skills/$name"
      run rm -rf "$link"; run mkdir -p "$link"; run cp -R "$TARGET/.agents/skills/$name/." "$link/"
    fi
  done
fi

copy_if_missing docs/plans/README.md
copy_if_missing docs/README.md

OLD_INVOLVEMENT='- Involvement default: ask <!-- ask | involved | autonomous -->'
NEW_INVOLVEMENT='- Involvement default: autonomous <!-- autonomous | involved -->'
if [ -f "$TARGET/AGENTS.md" ] && grep -qxF -- "$OLD_INVOLVEMENT" "$TARGET/AGENTS.md"; then
  act "更新：AGENTS.md 的 Involvement default（ask → autonomous）"
  if [ "$DRY_RUN" = 0 ]; then
    OLD="$OLD_INVOLVEMENT" NEW="$NEW_INVOLVEMENT" awk '$0 == ENVIRON["OLD"] { print ENVIRON["NEW"]; next } { print }' "$TARGET/AGENTS.md" > "$TARGET/AGENTS.md.tmp"
    mv "$TARGET/AGENTS.md.tmp" "$TARGET/AGENTS.md"
  fi
fi
if ! cmp -s "$KIT_DIR/scripts/doctor.sh" "$TARGET/.agents/doctor.sh"; then
  act "$([ -e "$TARGET/.agents/doctor.sh" ] && echo 更新 || echo 新增)：.agents/doctor.sh"
  run mkdir -p "$TARGET/.agents"
  run cp "$KIT_DIR/scripts/doctor.sh" "$TARGET/.agents/doctor.sh"
  run chmod +x "$TARGET/.agents/doctor.sh"
fi

VERSION="$(git -C "$KIT_DIR" rev-parse --short HEAD 2>/dev/null || echo unknown)"
[ "$DRY_RUN" = 1 ] || printf '%s\n' "$VERSION" > "$TARGET/.agents/.ai-workflow-version"

echo
echo "==> 完成。下一步："
echo "  1. 編輯 AGENTS.md 的「Project」區塊（或請 AI 幫你填：「請依照專案內容補完 AGENTS.md 的 Project 區塊」）"
echo "  2. 執行 .agents/doctor.sh 檢查設定"
echo "  3. git add AGENTS.md CLAUDE.md .agents .claude .gemini docs && git commit -m 'chore: 導入 ai-workflow'"
