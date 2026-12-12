#!/usr/bin/env node
// CDP driver — phases: recon | verify | upload
// usage: node cdp.js recon
const PORT = 9222;
const fs = require('fs');

const sleep = ms => new Promise(r => setTimeout(r, ms));

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    const events = [];
    ws.onopen = () => resolve({
      events,
      send: (method, params = {}) => new Promise((res, rej) => {
        const mid = ++id;
        pending.set(mid, { res, rej });
        ws.send(JSON.stringify({ id: mid, method, params }));
      }),
      close: () => ws.close()
    });
    ws.onerror = () => reject(new Error('ws connect error'));
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id); pending.delete(msg.id);
        msg.error ? p.rej(new Error(JSON.stringify(msg.error).slice(0, 300))) : p.res(msg.result);
      } else if (msg.method) events.push(msg);
    };
  });
}

async function waitForEvent(cdp, method, timeoutMs = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const i = cdp.events.findIndex(e => e.method === method);
    if (i >= 0) return cdp.events.splice(i, 1)[0];
    await sleep(120);
  }
  throw new Error('timeout waiting: ' + method);
}

async function evalJS(cdp, expr) {
  const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('page JS error: ' + JSON.stringify(r.exceptionDetails).slice(0, 500));
  return r.result.value;
}

async function navigate(cdp, url) {
  cdp.events.length = 0;
  await cdp.send('Page.navigate', { url });
  await waitForEvent(cdp, 'Page.loadEventFired', 30000).catch(() => console.log('(loadEventFired timeout — continue)'));
  await sleep(3000);
}

async function getPage() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  let page = list.find(t => t.type === 'page' && !/^devtools/.test(t.url));
  if (!page) page = await (await fetch(`http://127.0.0.1:${PORT}/json/new?url=about:blank`)).json();
  return page;
}

(async () => {
  const phase = process.argv[2] || 'recon';
  const page = await getPage();
  const cdp = await connect(page.webSocketDebuggerUrl);
  await cdp.send('Page.enable').catch(() => {});
  await cdp.send('Runtime.enable').catch(() => {});

  if (phase === 'recon') {
    await navigate(cdp, 'https://github.com/settings/profile');
    const info = await evalJS(cdp, `JSON.stringify({
      url: location.href,
      title: document.title,
      loggedIn: !document.querySelector('input[name=login]') && !document.querySelector('#login_field'),
      bodyHead: (document.body.innerText || '').replace(/\\s+/g, ' ').slice(0, 350)
    })`);
    console.log('INFO:', info);
    const ui = await evalJS(cdp, `JSON.stringify({
      fileInputs: [...document.querySelectorAll('input[type=file]')].map(i => ({ name: i.name, accept: i.accept, id: i.id, cls: (i.className||'').toString().slice(0,40), visible: i.offsetParent !== null })),
      triggers: [...document.querySelectorAll('button, summary, a')].map(b => ({ tag: b.tagName, text: (b.innerText || '').trim().slice(0, 60), aria: b.getAttribute('aria-label'), id: b.id, cls: (b.className||'').toString().slice(0, 50) })).filter(b => /avatar|picture|photo|相片|頭像|圖像|upload/i.test((b.text || '') + ' ' + (b.aria || '') + ' ' + (b.id || ''))).slice(0, 12),
      dialogs: [...document.querySelectorAll('dialog, [role=dialog]')].length
    })`);
    console.log('UI:', ui);
  }

  if (phase === 'upload') {
    const b64 = fs.readFileSync('dragon.b64', 'utf8').replace(/\s+/g, '');
    // 1) 注入裁切後的龍頭檔案到 #avatar_upload
    const inject = await evalJS(cdp, `(async () => {
      const B64 = "${b64}";
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img load fail')); i.src = 'data:image/jpeg;base64,' + B64; });
      const canvas = document.createElement('canvas');
      canvas.width = 622; canvas.height = 622;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 80, 622, 622, 0, 0, 622, 622);
      const outBlob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.92));
      const file = new File([outBlob], 'avatar.jpg', { type: 'image/jpeg' });
      const input = document.getElementById('avatar_upload');
      if (!input) return 'NO_INPUT';
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return 'INJECTED bytes=' + outBlob.size;
    })()`);
    console.log('INJECT:', inject);
    if (inject === 'NO_INPUT') { console.error('找不到 #avatar_upload'); process.exit(1); }
    await sleep(2500);
    // 2) 探測裁切對話框與確認按鈕
    const dialog = await evalJS(cdp, `JSON.stringify({
      fileChosen: (document.getElementById('avatar_upload')?.files?.[0]?.name) || null,
      visibleButtons: [...document.querySelectorAll('button')].filter(b => b.offsetParent !== null || b.getClientRects().length).map(b => ({ text: (b.innerText || '').trim().slice(0, 50), type: b.type, disabled: b.disabled })).filter(b => b.text).slice(0, 20)
    })`);
    console.log('DIALOG:', dialog);
  }

  if (phase === 'confirm') {
    // 找到確認按鈕並點擊（文字含 set/save/upload 的可見按鈕）
    const clicked = await evalJS(cdp, `(() => {
      const cands = [...document.querySelectorAll('button')].filter(b => (b.offsetParent !== null || b.getClientRects().length) && /set new profile picture|set as|確認/i.test((b.innerText || '')) && !b.disabled);
      if (!cands.length) return 'NO_BUTTON';
      const info = cands.map(b => (b.innerText || '').trim());
      cands[0].click();
      return 'CLICKED: ' + info.join(' | ');
    })()`);
    console.log('CONFIRM:', clicked);
    await sleep(4000);
    const after = await evalJS(cdp, `JSON.stringify({
      flash: (document.querySelector('.js-flash-container, [data-testid=flash], flash-message')?.innerText || '').slice(0, 120),
      avatarSrc: [...document.querySelectorAll('img')].filter(i => /avatars\\.githubusercontent/.test(i.src)).map(i => i.src).slice(0, 3),
      url: location.href
    })`);
    console.log('AFTER:', after);
  }

  if (phase === 'verify') {
    const v = await evalJS(cdp, `JSON.stringify({
      url: location.href,
      avatars: [...document.querySelectorAll('img')].filter(i => /avatars\\.githubusercontent/.test(i.src)).map(i => i.src.slice(0, 110)).slice(0, 4)
    })`);
    console.log('VERIFY:', v);
  }

  cdp.close();
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
