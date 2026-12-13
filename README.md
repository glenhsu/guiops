# guiops — 操作樹 / 操作树 / Operation Tree

![guiops cover](cover.jpg)

## English

**This skill gives AI agents the ability to operate a computer the way a human does.** An agent's capability boundary should not be "does an API exist" but "can a human do it" — a human doesn't stop using a computer just because there's no API doc. The method: **see → do → verify** (`screencapture` + `cliclick` + `keystroke`; no CDP, no element trees, no internals). Walk the human path; when it works, write down *how*.

What makes this skill different: **it evolves itself.** Every run either succeeds (write one leaf — done) or hits trouble (triage: is the lesson site-specific, family-common, or universal?). Leaves distill into branch knowledge at three; cross-branch principles sink into root rules. The tree gets smarter with use — see **Self-Evolution SOPs** below.

## 简中

**这个技能让 AI 能像人一样操作电脑。** AI 的能力边界不该是「有没有 API」，而是「人做不做得到」——人不会因为缺少 API 文档就不会用电脑。方法：**看 → 做 → 验**（`screencapture` ＋ `cliclick` ＋ `keystroke`；不用 CDP、不读元素树、不碰内部状态）。走人类的路径，走通了就记下「怎么走的」。

这个技能的特别之处：**它会自我进化。** 每次执行要么顺利（只写一片叶子，完事），要么出异常（分流判断：这条经验是站点专属？同类通用？还是全局法则？）。三片叶子沉淀出枝干知识，跨枝干的原则沉到树根。用得越多，树越聪明——见下方「自我进化 SOP」。

## 繁中

**這個技能讓 AI 能像人一樣操作電腦。** AI 的能力邊界不該是「有沒有 API」，而是「人做不做得到」——人不會因為缺少 API 文件就不會用電腦。方法：**看 → 做 → 驗**（`screencapture` ＋ `cliclick` ＋ `keystroke`；不用 CDP、不讀元素樹、不碰內部狀態）。走人類的路徑，走通了就記下「怎麼走的」。

這個技能的特別之處：**它會自我進化。** 每次執行要麼順利（只寫一片葉，完事），要麼出異常（分流判斷：這條經驗是站點專屬？同類通用？還是全域法則？）。三片葉子沉澱出枝幹知識，跨枝幹的原則沉到樹根。用得越多，樹越聰明——見下方「自我進化 SOP」。

---

## 三層結構（Three Tiers / 三层结构）

```
🌳 樹根・智慧層  跨樹枝生命週期與判斷——守則、異常自救 SOP（改一處全域生效）
🌿 樹枝・知識層  同類操作骨架——例：瀏覽器枝「AI 問答六步」
🍃 樹葉・經驗層  單一站點的座標、專屬坑、腳本指針
```

## 自我進化 SOP（Self-Evolution SOPs / 自我进化 SOP）

| SOP | 觸發 | 動作 |
|---|---|---|
| **歸類 SOP** | 每條新經驗進樹前 | 三問歸位：①同站重放用得到？（葉）②同枝成員也會中？（枝，判準：拿另一片葉問它吃不吃）③跨樹枝通用？（根）。單次觀察不升級；升級後刪葉內重複，防分岔 |
| **精煉濃縮模式** | 枝上葉數 ≥3 | 掃葉（同款 ≥3 葉 → 蒸餾成枝知識，附證據）→ 掃枝（被推翻就修）→ 掃根（多枝收斂 → 升智慧）→ 減葉（葉只留專屬） |
| **異常自救 SOP** | 每步之後自查 | 頁面迷失／單步超時／狀態錨點失守 → 不考古、重置已知好狀態、只重走失敗那步；重置 2 次失敗才升級回報 |
| **寫回分流** | 任務收尾 | 沒異常＝只寫一葉，枝根不動；真源分工——操作細節全歸本 skill，記憶樹只記「此路徑成功、走哪片葉」 |

**核心信念：範例會過時，機制不會。** `flows/` 裡的腳本只是「目前長到哪」的存證；真正被維護的是上面的進化機制——換任何網站、任何程式，照骨架走、異常照 SOP 排除、走通照分流寫回，樹就自己長。

## flows/ 目前的葉（會隨使用生長）

| 腳本 | 用途 | 法 |
|---|---|---|
| `chatgpt-ask-human.sh` | ChatGPT 問答（多題）| 人式 |
| `gemini-ask-human.sh` | Gemini 問答 | 人式 |
| `claude-ask-human.sh` | Claude 問答 | 人式 |
| `github-avatar.cdp.js` | GitHub 換頭像 | 舊法 CDP（留存參考）|
| `chatgpt-ask.cdp.js` | ChatGPT 問答 | 舊法 CDP（留存參考）|

新葉一律人式；舊法僅存檔。

## 安裝（Install / 安装）

```bash
# Hermes
cp -r . ~/.hermes/skills/guiops
# Codex
cp -r . ~/.codex/skills/guiops
```

## 四原則（Four Principles / 四原则）

1. **鏡像原則**——AI 的每一步＝使用者會做的每一步（開 Chrome＝點 Dock，不是掛 debug 旗標）
2. **能力邊界**——使用者做得到的，操作樹一定做得到
3. **重試原則**——卡住像人一樣關掉重來；不開 console、不修 selector、不拆 API
4. **經驗集**——樹狀生長＋用後寫回，葉→枝→根逐層歸納

## License

MIT © 2026 glenhsu
