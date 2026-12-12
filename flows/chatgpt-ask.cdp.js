#!/usr/bin/env node
/**
 * chatgpt-ask.cdp.js — ChatGPT 免登入多題問答（guiops 配方 2026-12-12 第四棒）
 *
 * 用法：
 *   node chatgpt-ask.cdp.js --outdir DIR "題目一" "題目二" "題目三"
 *   （預設 outdir = 腳本所在目錄；題目存為 <outdir>/qa-1.txt ...）
 *   環境變數 OUTDIR 可取代 --outdir。
 *
 * 前置條件：
 *   1. Chrome 以 --remote-debugging-port=9223 執行，且 user-data-dir 已含
 *      ChatGPT cookie 三件套（--profile-directory 需指向正確 profile）。
 *   2. 免登入模式：chatgpt.com 不登入亦可發問；匿名額度約數題後会出现
 *      登入牆（實證待補），每題前若見「登入以繼續」即停。
 *   3. 輸入框 DOM 位置差異（實證 2026-12-12）：
 *      - 首題／首頁 hero 態：textarea#mobile-composer-prompt（頁面中央），
 *        填入用 native value setter + input 事件（React 有攔截）。
 *      - 送出後／登入後底部 composer：div#prompt-textarea（contenteditable，
 *        頁面底部），填入用 innerText + input 事件。
 *      腳本兩者是皆偵測（COMPOSER_JS），依序 fallback。
 *   4. 「新對話」連結在匿名頁不重置視圖——每題前一律 Page.navigate 回首頁。
 *   5. 萃取防卡死策略：送出後每 2 秒讀 body.innerText，取 lastIndexOf(問題)
 *      之後的文字，剔除登入/註冊/placeholder 雜訊；連續兩 polls（隔約 2-4 秒）
 *      相同且非串流即完成；45 秒硬逾時存當下所得並標 [萃取未驗證]，不重試。
 */
const PORT = 9223;
const Q_TIMEOUT_MS = 45000;      // 單題萃取硬逾時
const POLL_MS = 2000;            // 萃取輪詢間隔
const sleep = ms => new Promise(r => setTimeout(r, ms));

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0; const pending = new Map();
    ws.onopen = () => resolve({
      send: (method, params = {}) => new Promise((res, rej) => {
        const mid = ++id; pending.set(mid, { res, rej });
        ws.send(JSON.stringify({ id: mid, method, params }));
      }),
      close: () => ws.close()
    });
    ws.onerror = e => reject(new Error('ws error'));
    ws.onmessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id); pending.delete(msg.id);
        msg.error ? p.rej(new Error(JSON.stringify(msg.error).slice(0, 300))) : p.res(msg.result);
      }
    };
  });
}
async function evalJS(cdp, expr) {
  const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('JS: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
}

// 共用：找可見 composer（hero textarea 優先，其次 contenteditable，再 broadly fallback）
const FIND_COMPOSER = `(() => {
  const vis = el => el.offsetParent !== null && el.getBoundingClientRect().height > 0;
  let el = document.querySelector('#mobile-composer-prompt');
  if (!el || !vis(el)) el = document.querySelector('#prompt-textarea');
  if (!el || !vis(el)) el = [...document.querySelectorAll('textarea, div[contenteditable="true"]')].find(vis);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return JSON.stringify({ id: el.id || null, tag: el.tagName,
    y: Math.round(r.y), vh: window.innerHeight,
    pos: r.y > window.innerHeight * 0.6 ? 'bottom' : 'middle' });
})()`;

// 共用：填題（native setter 慣例，React 攔 getOwnPropertyDescriptor）
const FILL_JS = q => `(async () => {
  const vis = el => el.offsetParent !== null && el.getBoundingClientRect().height > 0;
  let el = document.querySelector('#mobile-composer-prompt');
  if (!el || !vis(el)) el = document.querySelector('#prompt-textarea');
  if (!el || !vis(el)) el = [...document.querySelectorAll('textarea, div[contenteditable="true"]')].find(vis);
  if (!el) return 'NO_COMPOSER';
  const q = ${JSON.stringify(q)};
  el.focus();
  await new Promise(r => setTimeout(r, 150));
  if (el.tagName === 'TEXTAREA') {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(el, q);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  } else {
    el.innerText = q;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  await new Promise(r => setTimeout(r, 300));
  const cur = (el.value ?? el.innerText ?? '').trim();
  return 'FILL_' + (cur === q ? 'OK' : 'FAIL') + ':' + cur.slice(0, 40);
})()`;

// 共用：送出（優先 aria-label 按鈕，備援合成 Enter；各只試一次）
const SEND_JS = `(async () => {
  const vis = el => el.offsetParent !== null && el.getBoundingClientRect().height > 0;
  const btn = [...document.querySelectorAll('button')].find(b =>
    vis(b) && /傳送訊息|send prompt|送出/i.test(b.getAttribute('aria-label') || ''));
  if (btn) { btn.click(); return 'SEND_BTN'; }
  let el = document.querySelector('#mobile-composer-prompt');
  if (!el || !vis(el)) el = document.querySelector('#prompt-textarea');
  if (!el) el = [...document.querySelectorAll('textarea, div[contenteditable="true"]')].find(vis);
  if (!el) return 'NO_COMPOSER';
  for (const type of ['keydown','keypress','keyup'])
    el.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
  return 'ENTER_KEY';
})()`;

// 共用：剔雜訊行（sidebar/登入牆/免責/placeholder；錨點行之後若出現錨點字串即截斷——
// 因送出後 sidebar 在 DOM 中排在回答之後，innerText 會把選單尾在回答尾巴上）
const TRIM_JS = `(() => {
  const noise = /^(新對話|圖像|外掛程式|查看方案和定價|說明|深度研究|設定|程式碼解譯器|搜尋|圖庫|Cozy up|ChatGPT 是|may make mistakes|可能出錯|登入|註冊|Log in|Sign up|下一題|升級|解鎖|繼續)/;
  return lines => {
    const out = [];
    for (const l of lines) {
      const t = l.trim();
      if (!t || noise.test(t)) continue;
      out.push(t);
    }
    return out;
  };
})()`;

// 樸素萃取：body.innerText → lastIndexOf(問題) 之後 → 剔雜訊 → 壓成單行
const EXTRACT_JS = (q, anchor) => `JSON.stringify((() => {
  const q = ${JSON.stringify(q)};
  const anchor = ${JSON.stringify(anchor)};
  const trim = ${TRIM_JS};
  const raw = (document.body.innerText || '').split('\\n').map(s => s.trim()).filter(Boolean);
  const full = raw.join('\\n');
  let i = full.lastIndexOf(q);
  if (i < 0) return { found: false, text: '' };
  let after = full.slice(i + q.length);
  if (anchor) { const a = after.indexOf(anchor); if (a >= 0) after = after.slice(0, a); }
  return { found: true, streaming: !!document.querySelector('button[aria-label*="停止"], button[data-testid="stop-button"], button[aria-label*="Stop"]'), text: trim(after.split('\\n')).join('\\n') };
})())`;

async function askOne(cdp, q, idx, outdir) {
  console.log(`=== Q${idx}: ${q}`);
  // 一律回首頁（「新對話」連結匿名頁無效——前棒實證）
  await cdp.send('Page.navigate', { url: 'https://chatgpt.com/' });
  await sleep(6000);

  let comp = null;
  for (let i = 0; i < 5 && !comp; i++) {
    const raw = await evalJS(cdp, FIND_COMPOSER);
    if (raw) comp = JSON.parse(raw); else await sleep(2000);
  }
  if (!comp) {
    const dom = await evalJS(cdp, `document.body.innerText.slice(0,300)`);
    return { ok: false, why: 'NO_COMPOSER', evidence: dom };
  }
  console.log('COMPOSER:', JSON.stringify(comp));

  const fill = await evalJS(cdp, FILL_JS(q));
  console.log('FILL:', fill);
  if (!fill.startsWith('FILL_OK')) return { ok: false, why: 'FILL_FAIL', evidence: fill };
  await sleep(800);

  const send = await evalJS(cdp, SEND_JS);
  console.log('SEND:', send);
  if (send === 'NO_COMPOSER') return { ok: false, why: 'SEND_FAIL', evidence: send };
  await sleep(POLL_MS);

  // 樸素萃取迴圈：45s 硬逾時、連續兩次相同即完成——不完美主義，到點就存
  // 錨點：回答後若接 sidebar 選單，其第一行固定是「新對話」——用它截斷尾巴
  let prev = null, stable = 0, answer = '', verified = false;
  const t0 = Date.now();
  while (Date.now() - t0 < Q_TIMEOUT_MS) {
    const st = JSON.parse(await evalJS(cdp, EXTRACT_JS(q, '新對話')));
    if (st.found && st.text.length > 5 && !st.streaming) {
      stable = (prev === st.text) ? stable + 1 : 0;
      prev = st.text;
      if (stable >= 1) { answer = st.text; verified = true; break; }
    } else { prev = st.text || ''; stable = 0; }
    await sleep(POLL_MS);
  }
  if (!verified && !answer) answer = (prev || '').trim(); // 逾時存當下所得
  const f = `${outdir}/qa-${idx}.txt`;
  const fs = require('fs');
  fs.writeFileSync(f, `問題：${q}\n\n回答：\n${answer || '(TIMEOUT — 無回應)'}${verified ? '' : (answer ? '\n[萃取未驗證]' : '')}\n`);
  const bytes = fs.statSync(f).size;
  console.log(`Q${idx}: ${verified ? 'ANSWERED' : (answer ? 'ANSWERED_UNVERIFIED' : 'TIMEOUT')} saved=${f} bytes=${bytes}`);
  return { ok: !!answer, verified, f, bytes, ans80: answer.slice(0, 80) };
}

(async () => {
  const args = process.argv.slice(2);
  let outdir = process.env.OUTDIR || __dirname;
  const oi = args.indexOf('--outdir');
  if (oi >= 0) { outdir = args[oi + 1]; args.splice(oi, 2); }
  const questions = args;
  if (!questions.length) { console.error('NEED_QUESTIONS: node chatgpt-ask.cdp.js --outdir DIR "q1" "q2"'); process.exit(1); }
  const fs = require('fs');
  fs.mkdirSync(outdir, { recursive: true });

  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = list.find(t => t.type === 'page');
  if (!page) { console.error('NO_PAGE'); process.exit(2); }
  // 開新分頁到 chatgpt（保留既有分頁）
  const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?https://chatgpt.com/`, { method: 'PUT' })).json().catch(() => null)
    || await (await fetch(`http://127.0.0.1:${PORT}/json/new?https://chatgpt.com/`)).json();
  await sleep(6000);
  const cdp = await connect(target.webSocketDebuggerUrl);
  await cdp.send('Runtime.enable'); await cdp.send('Page.enable');

  // 全螢幕（browser 層）
  const ver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
  const bws = await connect(ver.webSocketDebuggerUrl);
  const wins = await bws.send('Browser.getWindowForTarget', { targetId: target.id });
  await bws.send('Browser.setWindowBounds', { windowId: wins.windowId, bounds: { windowState: 'fullscreen' } });
  console.log('FULLSCREEN: ok');
  bws.close();

  const results = [];
  for (let i = 0; i < questions.length; i++) {
    const t = await askOne(cdp, questions[i], i + 1, outdir);
    results.push({ q: i + 1, ...t });
  }
  console.log('RESULTS:', JSON.stringify(results));
  cdp.close();
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });