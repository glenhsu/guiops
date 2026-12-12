#!/usr/bin/env bash
# gemini-ask-human.sh — 純人式操作 Google Gemini 問答流程（guiops 第八棒實證版）
#
# 用法:
#   ./gemini-ask-human.sh "問題文字"              # 新對話（首頁輸入框）
#   FOLLOWUP=1 ./gemini-ask-human.sh "問題文字"   # 同分頁續問（對話中輸入框，位置較低）
#   前置: Chrome 已開、已切到 WADE profile（Google 帳號 → Gemini 自動登入，實測身份 Glen Hsu）、
#         螢幕已喚醒、使用者在前方。
#
# 座標前置條件（Retina 2x 換算，2940x1912 px = 1470x956 pt）:
#   cliclick 座標 = 截圖像素 ÷ 2。
#   首頁輸入框（「問問 Gemini」）中心: 截圖 (1470, 1050) → cliclick (735, 525)【實證】。
#   對話中輸入框（送出第一題後，固定在視窗底部）: 截圖 (1470, 1525) → cliclick (735, 762)【實證】。
#   兩者 x 相同、y 不同——換狀態沒換 y 會點空（實證踩過：對話中點 525 或 825 都落空）。
#   若畫面配置不同（解析度/縮放/側邊欄），先截圖用 vision 重新確認輸入框座標再改 CLICK_X/Y。
#
# 人式工具限: screencapture（看）+ vision（讀圖，agent 側執行）+ cliclick（滑鼠）+ osascript keystroke（鍵盤）。
# 禁止: AX 元素樹、CDP、execute javascript、PIL 影像運算——人看不到的不准用。
#
# 【實證教訓 2026-12-12】
#   1. osascript keystroke 打不到中文字（每個 CJK 字打成 'a'）→ 題目一律 pbcopy + Cmd+V（人也是複製貼上）。
#   2. 螢幕會秒睡：開工前 caffeinate -u -t 5 喚醒，或全程 caffeinate -dimsu -t 900 擋睡眠；
#      黑屏時 screencapture 產出全黑圖、按鍵全部落空——截圖全黑就先喚醒再重來，不要重試按鍵流程。
#   3. Enter（key code 36）在 Gemini 輸入框＝送出（與 ChatGPT 同）。
#   4. 生成完成判定：無停止按鈕 + 文字結尾有句號 + 出現回饋圖示區（讚/踩/重新生成/複製）。
#      送出後等 15 秒截圖判斷；未完成等 10 秒再截，最多 3 輪。
#   5. 送出前必截圖逐字核對題目已完整進框（pbcopy+Cmd+V 後 vision 讀輸入框）。
set -euo pipefail

QUESTION="${1:?用法: $0 \"問題文字\"}"
SHOT_DIR="${SHOT_DIR:-$HOME/.hermes/cache/scratch/cgpt}"
CLICK_X=735                          # cliclick 座標（截圖像素 ÷ 2）
if [ "${FOLLOWUP:-0}" = "1" ]; then
  CLICK_Y=762                        # 對話中輸入框（截圖 1470,1525）
else
  CLICK_Y=525                        # 首頁輸入框（截圖 1470,1050）
fi
mkdir -p "$SHOT_DIR"

ts() { date +%H%M%S; }

# ── 第 0 步：喚醒螢幕（黑屏時按鍵與截圖全無效）──
caffeinate -u -t 3 || true
/opt/homebrew/bin/cliclick m:700,400 || true
osascript -e 'tell application "Google Chrome" to activate'
sleep 1.5

# ── 第 1 步（僅新對話）：Cmd+T → 打 gemini.google.com → Enter ──
if [ "${FOLLOWUP:-0}" != "1" ]; then
  osascript -e 'tell application "System Events" to keystroke "t" using command down'
  sleep 1.2
  osascript -e 'tell application "System Events" to keystroke "gemini.google.com"'
  sleep 0.6
  osascript -e 'tell application "System Events" to key code 36'
  sleep 8
  screencapture -x "$SHOT_DIR/g-step1-$(ts).png"
  # [vision] 確認 gemini.google.com 已載入、已登入（無登入牆）；若無 → 修座標/重開分頁
fi

# ── 第 2 步：點輸入框 ──
/opt/homebrew/bin/cliclick "c:${CLICK_X},${CLICK_Y}"
sleep 0.6

# ── 第 3 步：貼上題目（中文＝pbcopy + Cmd+V）──
printf '%s' "$QUESTION" | pbcopy
osascript -e 'tell application "System Events" to keystroke "v" using command down'
sleep 1
screencapture -x "$SHOT_DIR/g-typed-$(ts).png"
# [vision] 逐字讀輸入框，確認題目完整無誤；若無 → 點錯位置或貼失敗，重截圖修座標重試一次

# ── 第 4 步：送出並等回答（Enter → 15 秒 → 截圖判斷，最多 3 輪）──
osascript -e 'tell application "System Events" to key code 36'
sleep 15
screencapture -x "$SHOT_DIR/g-answer-$(ts).png"
# [vision] 完成判定：無停止按鈕 + 句號結尾 + 回饋圖示區出現。
#   未完成 → sleep 10 再截一張，最多 3 輪。
# [vision] 逐字讀回答全文 → 存檔（問題＋回答＋來源註記）。長文可 screencapture -R 裁回答區再讀。

echo "流程截圖完成，最終截圖在: $SHOT_DIR"
echo "回答全文由 vision 從 g-answer-*.png 讀出後存檔（vision 是 agent 工具，無法在純 bash 內呼叫）。"