#!/usr/bin/env bash
# claude-ask-human.sh — 人式路徑問 Claude（操作樹 guiops 實證配方 2026-12-12）
# 用法: ./claude-ask-human.sh "問題1" "問題2" ...
# 前置條件:
#   - Chrome 已開啟且 WADE profile 登入 claude.ai（實證: 主人 · Free，Sonnet 5.5 Medium）
#   - 螢幕解析度 1470x956 邏輯點（截圖 2940x1912 @2x）；換解析度座標重測
#   - 新對話輸入框中心 (862,550) 點位【實證，探測字元法驗證】
#   - claude.ai/new 每題開新分頁（比續問穩——避免對話中輸入框位置漂移與迷路）
# 已知坑:
#   - System Events keystroke 打中文必丟字 → 一律 pbcopy + Cmd+V 貼上
#   - 送出前必截圖逐字驗證題目完整進框
#   - 點擊後打探測字元 q 驗證落點，落空修一次
#   - Claude 回答可能偏長: 生成完成判定＝輸入框恢復 "Write a message..." + 無停止鈕 + 回饋按鈕列出現
# 工具: screencapture / vision_analyze / cliclick / osascript（人式四件套，禁 CDP/AX）

set -u
OUTDIR="${OUTDIR:-$HOME/.hermes/cache/scratch/cgpt}"
mkdir -p "$OUTDIR"

# 守則: 咖啡因先喚醒再防護
caffeinate -u -t 3 2>/dev/null
caffeinate -dimsu -t 1800 & CAFF_PID=$!
trap 'kill $CAFF_PID 2>/dev/null' EXIT

ask_one() {
  local Q="$1" N="$2"
  # 新分頁開 claude.ai/new
  osascript -e 'tell application "System Events" to keystroke "t" using command down'
  sleep 1
  osascript -e 'tell application "System Events" to keystroke "claude.ai/new"'
  sleep 0.5
  osascript -e 'tell application "System Events" to key code 36'
  sleep 9
  # 點輸入框＋探測字元驗證落點
  cliclick c:862,550
  sleep 1
  osascript -e 'tell application "System Events" to keystroke "q"'
  sleep 0.8
  screencapture -x "/tmp/claude-probe-$N.png"   # ← 人工/vision 驗證 q 進框
  # 清探測字＋貼上題目
  osascript -e 'tell application "System Events" to key code 51'
  sleep 0.5
  printf '%s' "$Q" | pbcopy
  osascript -e 'tell application "System Events" to keystroke "v" using command down'
  sleep 1.5
  screencapture -x "/tmp/claude-typed-$N.png"   # ← 送出前逐字驗證
  # 送出＋等待生成
  osascript -e 'tell application "System Events" to key code 36'
  sleep 22
  screencapture -x "/tmp/claude-answer-$N.png"  # ← vision 讀回答全文
  echo "[$N] 截圖三張待 vision 驗證: probe/typed/answer"
}

N=0
for Q in "$@"; do
  N=$((N+1))
  ask_one "$Q" "$N"
  # 存檔由 vision 讀出後人工寫入 $OUTDIR/claude-qa-$N.txt（含問題＋回答全文＋來源）
done

pkill -f caffeinate 2>/dev/null
echo "✓ 流程結束，咖啡因已關（守則⑥）"
