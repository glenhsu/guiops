#!/usr/bin/env bash
# chatgpt-ask-human.sh — 純人式操作 ChatGPT 問答流程（guiops 第七棒實證版）
#
# 用法:
#   ./chatgpt-ask-human.sh "問題文字"
#   前置: Chrome 已開、已切到目標 profile（已登入帳號）、螢幕已喚醒、使用者在前方观看。
#
# 座標前置條件（Retina 2x 換算）:
#   截圖 2940x1912 px = 螢幕 1470x956 pt；cliclick 座標 = 截圖像素 ÷ 2。
#   ChatGPT 首頁輸入框中心: 截圖 (1470, 1050) → cliclick (735, 525)（2026-12-12 實證，零偏移）。
#   若畫面配置不同（解析度/縮放/側邊欄），先截圖用 vision 重新確認輸入框座標再改 CLICK_X/Y。
#
# 人式工具限: screencapture（看）+ vision（讀圖，agent 側執行）+ cliclick（滑鼠）+ osascript keystroke（鍵盤）。
# 禁止: AX 元素樹、CDP、execute javascript、PIL 影像運算——人看不到的不准用。
#
# 【實證教訓 2026-12-12】osascript keystroke 無法打中文字（每個 CJK 字會被打成 'a'）。
#   人式解法 = pbcopy + Cmd+V（人也是複製貼上）。ASCII 題目可用 keystroke 直接打。
set -euo pipefail

QUESTION="${1:?用法: $0 \"問題文字\"}"
SHOT_DIR="${SHOT_DIR:-$HOME/.hermes/cache/scratch/cgpt}"
CLICK_X=735   # cliclick 座標（截圖像素 ÷ 2）
CLICK_Y=525
mkdir -p "$SHOT_DIR"

ts() { date +%H%M%S; }

# ── 第 1 步：新分頁開 chatgpt.com（Cmd+T → 打網址 → Enter）──
# 看-做-驗證：做完等 8 秒讓頁面載入，再截圖確認（vision 側確認「準備好了，隨時等你」或輸入框在）
osascript -e 'tell application "System Events" to keystroke "t" using command down'
sleep 1.2
osascript -e 'tell application "System Events" to keystroke "chatgpt.com"'
osascript -e 'tell application "System Events" to key code 36'   # Enter
sleep 8
screencapture -x "$SHOT_DIR/step1-$(ts).png"
# [vision] 確認 chatgpt.com 頁面出現、無登入牆；若無 → 從新截圖修座標重來

# ── 第 2 步：點輸入框（cliclick）──
# 看-做-驗證：點完截圖，vision 確認游標在輸入框（打探測字元再刪掉，人也會先試點）
/opt/homebrew/bin/cliclick "c:${CLICK_X},${CLICK_Y}"
sleep 0.5
osascript -e 'tell application "System Events" to keystroke "q"'  # 探測字元
sleep 0.5
screencapture -x "$SHOT_DIR/step2-probe-$(ts).png"
# [vision] 確認 'q' 出現在輸入框；若沒有 → 從截圖讀輸入框新座標，修 CLICK_X/Y 重試一次
osascript -e 'tell application "System Events" to key code 51'    # Backspace 刪探測字

# ── 第 3 步：打題目（中文＝pbcopy + Cmd+V；ASCII＝keystroke）──
printf '%s' "$QUESTION" | pbcopy
osascript -e 'tell application "System Events" to keystroke "v" using command down'
sleep 1
screencapture -x "$SHOT_DIR/step3-typed-$(ts).png"
# [vision] 逐字讀輸入框，確認題目完整無誤；若有誤 → Cmd+A + Backspace 清空重貼一次

# ── 第 4 步：送出並等回答（Enter → 15 秒 → 截圖判斷）──
osascript -e 'tell application "System Events" to key code 36'
sleep 15
screencapture -x "$SHOT_DIR/step4-answer-$(ts).png"
# [vision] 判斷生成完成：有完整回答文字 + 無「停止生成」按鈕 + 出現回饋區。
#   未完成 → 等 10 秒再截一張，最多 3 輪。
# [vision] 逐字讀出回答全文 → 存檔（問題＋回答）。長文可 screencapture -R x,y,w,h 裁回答區域再讀。

echo "流程截圖與讀圖完成。最終截圖在: $SHOT_DIR"
echo "回答全文由 vision 從 step4-answer-*.png 讀出後存檔（vision 是 agent 工具，無法在纯 bash 內呼叫）。"