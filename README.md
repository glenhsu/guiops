# guiops — 操作樹 / Operation Tree

**讓 AI 跟人一樣操作電腦的經驗集。**

> AI 的能力邊界不該是「有沒有 API」，而是「人做不做得到」。
>人不會因為沒有 API 文件就不會用電腦，AI 也不該。

**English:** A skill that teaches AI agents to operate computers the way humans do — see → do → verify (`screencapture` + `cliclick` + `keystroke`), no CDP, no element trees, no internals. Walk the human path, write down what worked.

## 三層結構（Three Tiers）

```
🌳 樹根・智慧層  跨樹枝生命週期與判斷——守則、異常自救 SOP（改一處全域生效）
🌿 樹枝・知識層  同類操作骨架——例：瀏覽器枝「AI 問答六步」
🍃 樹葉・經驗層  單一站點的座標、專屬坑、腳本指針
```

新經驗先落葉；三葉同款 → 升枝知識（附證據）；跨枝通用 → 升樹根。**升級是刻意動作。**

## 收錄 SOP（2026-12-12 定案）

| SOP | 內容 |
|---|---|
| **歸類 SOP** | 新經驗三問歸位：同站重放用得到？（葉）→ 同枝成員也會中？（枝，判準：拿另一片葉問它吃不吃）→ 跨樹枝通用？（根） |
| **精煉濃縮模式** | 枝上葉數 ≥3 觸發：掃葉、掃枝、掃根、減葉——葉只留專屬 |
| **異常自救 SOP** | 頁面迷失／單步超時／狀態錨點失守 → 不考古、重置已知好狀態、只重走失敗那步；單題重置 2 次失敗才升級回報 |
| **寫回分流** | 沒異常＝只寫一葉；真源分工——操作細節全歸本 skill，記憶樹只記「此路徑成功、走哪片葉」 |
| **通用骨架** | AI 問答網站六步：開站 → 定位（探測字元法）→ 貼上 → Enter → 等生成（三徵兆）→ 收割（複製鈕＋pbpaste 直取） |

## flows/ 配方（全部人式實證）

| 腳本 | 用途 | 法 |
|---|---|---|
| `chatgpt-ask-human.sh` | ChatGPT 問答（多題）| 人式 |
| `gemini-ask-human.sh` | Gemini 問答 | 人式 |
| `claude-ask-human.sh` | Claude 問答 | 人式 |
| `github-avatar.cdp.js` | GitHub 換頭像 | 舊法 CDP（留存參考）|
| `chatgpt-ask.cdp.js` | ChatGPT 問答 | 舊法 CDP（留存參考）|

新葉一律人式；舊法僅存檔。

## 安裝

```bash
# Hermes
cp -r . ~/.hermes/skills/guiops
# Codex
cp -r . ~/.codex/skills/guiops
```

## 四原則

1. **鏡像原則**——AI 的每一步＝使用者會做的每一步（開 Chrome＝點 Dock，不是掛 debug 旗標）
2. **能力邊界**——使用者做得到的，操作樹一定做得到
3. **重試原則**——卡住像人一樣關掉重來；不開 console、不修 selector、不拆 API
4. **經驗集**——樹狀生長＋用後寫回，葉→枝→根逐層歸納

## License

MIT © 2026 glenhsu
