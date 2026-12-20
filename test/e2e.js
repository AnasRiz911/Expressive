// End to end in real Chrome: the real extension on pages built to be awkward.
// Needs: npm i puppeteer-core, and CHROME_PATH. Run with: node test/e2e.js
const puppeteer = require('puppeteer-core');
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');

const PORT = 8777, BASE = `http://127.0.0.1:${PORT}`, HOST = '127.0.0.1';
const SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='140'%3E%3Crect width='240' height='140' fill='%2390caf9'/%3E%3C/svg%3E";
const pages = {
  '/plain.html': `<!doctype html><title>Plain</title><body style="font:16px sans-serif">
    <h1>Plain controls</h1><button id="b">Click me</button> <input id="i" type="text" placeholder="name"> <select id="s"><option>One</option></select>
    <textarea id="t"></textarea> <input id="cb" type="checkbox"><pre id="pre">code</pre></body>`,
  '/styled.html': `<!doctype html><title>Styled</title><style>
    body{margin:0;font:16px sans-serif;background:#fff;color:#222}
    header{background:#06c;color:#fff;padding:16px}
    .btn{display:inline-block;border:0;border-radius:0;background:#06c;color:#fff;padding:8px 16px;text-decoration:none;margin:16px}
    .card{border:1px solid #ccc;border-radius:4px;padding:16px;width:320px;margin:16px;background:#fafafa}
    .avatar{width:48px;height:48px;border-radius:50%;background:#c33;display:inline-block}
    .badge{display:inline-block;border-radius:3px;background:#eee;padding:2px 8px;font-size:12px}
    .panel{box-shadow:0 1px 4px rgba(0,0,0,.3);width:480px;padding:20px;margin:16px;border-radius:2px;height:200px}
    img{display:block;width:240px;height:140px;margin:16px}
    </style><header id="bar">Site header</header><a class="btn" id="btn" href="#" onclick="window.__clicks=(window.__clicks||0)+1">Buy now</a>
    <div class="card" id="card"><span class="avatar" id="avatar"></span> <span class="badge" id="badge">new</span><p>Some text</p><button id="inner" style="border-radius:0;background:#06c;color:#fff;border:0;padding:6px 14px">Inner</button></div>
    <div class="panel" id="panel">Panel</div><p>An <span id="mark" style="background:#ffe08a;padding:2px 6px">inline highlight</span> inside text.</p><img id="img" src="${SVG}">`,
  '/shadow.html': `<!doctype html><title>Shadow</title><script>
    class X extends HTMLElement{constructor(){super();this.attachShadow({mode:'open'}).innerHTML='<button id="ob">Open</button>'}}
    class Y extends HTMLElement{constructor(){super();window.__closed=this.attachShadow({mode:'closed'});window.__closed.innerHTML='<button id="cb">Closed</button><input type="text" id="ci">'}}
    customElements.define('x-open',X);customElements.define('x-closed',Y);</script><x-open></x-open><x-closed></x-closed>`,
  '/iframe.html': `<!doctype html><title>Frame</title><iframe id="f" src="/plain.html" width="600" height="300"></iframe>`,
  '/dynamic.html': `<!doctype html><title>Dynamic</title><body><script>setTimeout(()=>document.body.insertAdjacentHTML('beforeend','<button id="late">Late</button>'),600)</script>`,
  '/dark.html': `<!doctype html><title>Dark</title><body style="background:#121212;color:#eee;font:16px sans-serif"><button id="b">Dark</button>`,
  '/big.html': `<!doctype html><title>Big</title><style>.item{float:left;width:200px;height:30px;margin:2px;background:#e0e0e0;border:1px solid #bbb}</style><body>
    <script>document.body.insertAdjacentHTML('beforeend','<div class="item"></div>'.repeat(6000))</script>`,
  '/showcase.html': `<!doctype html><title>Showcase</title><style>
    body{margin:0;font:16px system-ui,sans-serif;background:#f6f6f6;color:#222}
    header{background:#1a73e8;color:#fff;padding:18px 24px;font-size:20px}
    main{max-width:900px;margin:24px auto;padding:0 16px;display:grid;grid-template-columns:1fr 1fr;gap:16px}
    .card{background:#fff;border:1px solid #ddd;border-radius:3px;padding:20px}
    .btn{border:0;border-radius:2px;background:#1a73e8;color:#fff;padding:10px 18px;font-size:15px}
    .btn.alt{background:#eee;color:#222;border:1px solid #ccc}
    .badge{background:#e8f0fe;color:#1a73e8;border-radius:2px;padding:2px 8px;font-size:12px}
    input,select,textarea{font:15px system-ui;padding:8px;margin:4px 0;width:100%;box-sizing:border-box;border:1px solid #999}
    img{width:100%;height:110px;object-fit:cover;display:block}
    pre{background:#272822;color:#f8f8f2;padding:12px;border-radius:0;margin:0}
    </style><header>Acme Store</header><main>
    <div class="card"><h3>Sign in</h3><input type="text" placeholder="Email"><input type="password" placeholder="Password"><select><option>English</option></select>
      <p><button class="btn">Sign in</button> <button class="btn alt">Cancel</button></p></div>
    <div class="card"><h3>New arrivals <span class="badge">12 new</span></h3><img src="${SVG}"><p>Fresh stock every week.</p><button class="btn">Shop</button></div>
    <div class="card"><h3>Message</h3><textarea rows="3" placeholder="Write here"></textarea><p><input type="checkbox" checked> Subscribe <button class="btn alt">Send</button></p></div>
    <div class="card"><h3>Snippet</h3><pre>const x = 42;
console.log(x);</pre><p><a href="#" class="btn">Read docs</a></p></div></main>`,
};
const server = http.createServer((req, res) => {
  const body = pages[new URL(req.url, 'http://x').pathname];
  if (!body) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'content-type': 'text/html' }); res.end(body);
});

const until = async (fn, what, ms = 15000) => {
  const end = Date.now() + ms;
  for (;;) { try { const v = await fn(); if (v) return v; } catch (e) { /* try again */ } if (Date.now() > end) throw new Error('Timed out waiting for ' + what); await new Promise(r => setTimeout(r, 150)); }
};
const px = s => { const m = String(s).match(/([\d.]+)(px|%)/); return !m ? 0 : m[2] === '%' ? -parseFloat(m[1]) : parseFloat(m[1]); };
let stage = 'starting';

(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const ext = path.resolve(__dirname, '../extension');
  // Chrome derives an unpacked extension's id from its path.
  const id = [...crypto.createHash('sha256').update(ext).digest('hex').slice(0, 32)].map(c => String.fromCharCode(97 + parseInt(c, 16))).join('');
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true, protocolTimeout: 30000, ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--no-sandbox', '--disable-features=DisableLoadExtensionCommandLineSwitch', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  const note = m => console.log('::warning::' + String(m).replace(/\n/g, ' ').slice(0, 300));

  stage = 'opening the popup page to change settings';
  const popup = await browser.newPage();
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.waitForSelector('#sw');
  const set = settings => popup.evaluate(s => chrome.storage.local.set({ settings: s }), settings);
  const open = async url => { const p = await browser.newPage(); await p.setViewport({ width: 1000, height: 800 }); await p.goto(BASE + url); return p; };
  const style = (page, sel, prop = 'borderTopLeftRadius') => page.$eval(sel, (e, p) => getComputedStyle(e)[p], prop);
  const radius = async (page, sel) => px(await style(page, sel));

  stage = 'plain controls get restyled';
  await set({});
  let page = await open('/plain.html');
  await until(async () => (await radius(page, '#b')) >= 100, 'the button to become a pill');
  assert((await radius(page, '#i')) >= 14, 'text field is rounded');
  assert((await radius(page, '#s')) >= 14, 'select is rounded');
  assert((await radius(page, '#t')) >= 14, 'text area is rounded');
  assert((await radius(page, '#pre')) >= 14, 'code block is rounded');
  assert.notStrictEqual(await style(page, '#b', 'borderTopStyle'), 'outset', 'the default button border is gone');
  const fill = await style(page, '#b', 'backgroundColor'); // Chrome reports a mixed colour as color(srgb ...)
  assert(fill !== 'rgba(0, 0, 0, 0)' && fill !== 'rgb(239, 239, 239)', 'the plain button got a tonal fill, not the browser default: ' + fill);
  assert.notStrictEqual(await style(page, '#cb', 'accentColor'), 'auto', 'native checkbox takes the accent colour');
  console.log('ok: plain controls');

  stage = 'styled sites keep what should stay';
  page = await open('/styled.html');
  await until(async () => (await radius(page, '#btn')) >= 100, 'the link button to become a pill');
  assert((await radius(page, '#inner')) >= 100, 'a square button becomes a pill');
  assert((await radius(page, '#card')) >= 16, 'a card is rounded');
  assert((await radius(page, '#panel')) >= 16, 'a shadowed panel is rounded');
  assert((await radius(page, '#badge')) >= 10, 'a badge is rounded');
  assert((await radius(page, '#mark')) >= 10, 'an inline highlight is rounded');
  assert((await radius(page, '#img')) >= 16, 'a picture is rounded');
  assert.strictEqual(await style(page, '#avatar'), '50%', 'a circle stays a circle');
  assert.strictEqual(await radius(page, '#bar'), 0, 'a full-width header stays square');
  await page.click('#btn'); assert.strictEqual(await page.evaluate(() => window.__clicks), 1, 'the site still works');
  console.log('ok: styled site');

  stage = 'hidden component parts';
  page = await open('/shadow.html');
  await until(() => page.evaluate(() => getComputedStyle(document.querySelector('x-open').shadowRoot.getElementById('ob')).borderTopLeftRadius).then(v => px(v) >= 100), 'the open shadow button');
  await until(() => page.evaluate(() => getComputedStyle(window.__closed.getElementById('cb')).borderTopLeftRadius).then(v => px(v) >= 100), 'the CLOSED shadow button');
  assert(px(await page.evaluate(() => getComputedStyle(window.__closed.getElementById('ci')).borderTopLeftRadius)) >= 14, 'field in a closed shadow root');
  console.log('ok: open and closed shadow roots');

  stage = 'frames and late elements';
  page = await open('/iframe.html');
  const frame = await until(() => page.frames().find(f => f.url().endsWith('/plain.html')), 'the frame');
  await until(async () => px(await frame.$eval('#b', e => getComputedStyle(e).borderTopLeftRadius)) >= 100, 'the button inside the frame');
  page = await open('/dynamic.html');
  await until(async () => px(await style(page, '#late')) >= 100, 'a button added after load');
  console.log('ok: frames and elements added later');

  stage = 'dark pages';
  page = await open('/dark.html');
  await until(async () => (await radius(page, '#b')) >= 100, 'the button on the dark page');
  const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ex-accent'));
  const rgb = accent.match(/\d+/g).map(Number);
  assert(Math.max(...rgb) > 150, 'the accent is light enough for a dark page: ' + accent);
  console.log('ok: accent adapts to a dark page', accent);

  stage = 'changing settings live';
  page = await open('/styled.html');
  await until(async () => (await radius(page, '#btn')) >= 100, 'the page to be restyled');
  await set({ sites: { [HOST]: { on: false } } });
  await until(async () => (await radius(page, '#btn')) === 0, 'the page to go back (site off, no reload)');
  await until(async () => (await radius(page, '#card')) === 4, 'the card to go back too');
  await set({ sites: { [HOST]: { on: true } } });
  await until(async () => (await radius(page, '#btn')) >= 100, 'the page to be restyled again');
  await set({ level: 1 });
  await until(async () => (await radius(page, '#card')) === 4, 'Gentle to leave cards alone');
  await until(async () => (await radius(page, '#inner')) >= 100, 'Gentle to still restyle buttons');
  await set({ level: 3 });
  await until(async () => (await radius(page, '#card')) >= 16, 'Full to restyle cards');
  await set({ motion: false });
  await until(async () => (await style(page, '#inner', 'transitionDuration')) === '0s', 'motion to switch off');
  await set({ motion: true });
  await until(async () => (await style(page, '#inner', 'transitionDuration')) !== '0s', 'motion to switch on');
  console.log('ok: settings apply live');

  stage = 'leave this alone';
  await set({ level: 2 });
  await until(async () => (await radius(page, '#card')) >= 16, 'cards restyled at Balanced');
  for (const p of await browser.pages()) if (p !== popup) await p.close(); // so the message below reaches the right tab
  const skipPage = await open('/styled.html');
  await popup.evaluate(async () => { const [t] = await chrome.tabs.query({ url: '*://127.0.0.1/styled.html' }); await chrome.tabs.sendMessage(t.id, { type: 'pick' }); });
  await skipPage.bringToFront();
  await until(() => skipPage.evaluate(() => !!document.getElementById('expressive-picker')), 'the picker to appear');
  let clicks = await skipPage.evaluate(() => window.__clicks || 0);
  await skipPage.mouse.click(60, 160); // a click on the page while picking must not trigger the page
  assert.strictEqual(await skipPage.evaluate(() => window.__clicks || 0), clicks, 'the page did not receive the click');
  const card = await skipPage.$eval('#card', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width - 20, y: r.y + r.height - 12 }; });
  await skipPage.mouse.click(card.x, card.y);
  await new Promise(r => setTimeout(r, 400));
  await skipPage.mouse.click(1000 - 12 - 14 - 60, 800 - 16 - 28); // "Leave it alone"
  const saved = await until(async () => { const s = (await popup.evaluate(() => chrome.storage.local.get('settings'))).settings; return s && s.sites && s.sites[HOST] && s.sites[HOST].skip && s.sites[HOST].skip.length ? s.sites[HOST].skip : null; }, 'the skipped part to be saved');
  await until(async () => (await radius(skipPage, '#card')) === 4, 'the picked card to be left alone (' + saved + ')');
  await until(async () => (await radius(skipPage, '#inner')) === 0, 'what is inside the card to be left alone too');
  await until(async () => (await radius(skipPage, '#btn')) >= 100, 'the rest of the page to stay restyled');
  console.log('ok: leave this alone', saved);
  await set({});

  stage = 'a very large page';
  const big = await browser.newPage();
  await big.setViewport({ width: 1000, height: 800 });
  await big.evaluateOnNewDocument(() => { window.__long = 0; try { new PerformanceObserver(l => l.getEntries().forEach(e => { window.__long = Math.max(window.__long, e.duration); })).observe({ entryTypes: ['longtask'] }); } catch (e) { /* none */ } });
  const t0 = Date.now();
  await big.goto(BASE + '/big.html');
  await until(() => big.evaluate(() => document.querySelectorAll('[data-ex-r]').length >= 5000), 'thousands of boxes to be restyled', 30000);
  const worst = await big.evaluate(() => window.__long);
  note(`6000 boxes restyled in ${Date.now() - t0} ms, longest freeze ${Math.round(worst)} ms`);
  assert(worst < 600, 'the page froze for ' + worst + ' ms');
  console.log('ok: large page, longest freeze', Math.round(worst), 'ms');

  stage = 'screenshots';
  fs.mkdirSync('docs/screens', { recursive: true });
  const shot = await open('/showcase.html');
  await set({ sites: { [HOST]: { on: false } } });
  await new Promise(r => setTimeout(r, 800));
  await shot.screenshot({ path: 'docs/screens/before.png' });
  await set({ level: 2, sites: { [HOST]: { on: true } } });
  await new Promise(r => setTimeout(r, 1200));
  await shot.screenshot({ path: 'docs/screens/after.png' });
  await set({ level: 3, accent: '#006A6A', sites: { [HOST]: { on: true } } });
  await new Promise(r => setTimeout(r, 1200));
  await shot.screenshot({ path: 'docs/screens/after-full-teal.png' });
  await set({});
  await popup.setViewport({ width: 340, height: 560, deviceScaleFactor: 2 });
  await popup.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await new Promise(r => setTimeout(r, 1500));
  await popup.screenshot({ path: 'docs/screens/popup-dark.png' });

  await browser.close();
  server.close();
  console.log('e2e passed');
})().catch(e => { console.error('E2E FAILED:', e.message); console.log('::error::while ' + stage + ': ' + String(e.message).split('\n')[0]); process.exit(1); });
