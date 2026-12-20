// Passes settings to the engine and runs the "leave this alone" picker. It is the only part that touches storage.
(() => {
  const api = typeof browser !== 'undefined' ? browser : chrome;
  const host = Rules.siteOf(location.hostname);
  let settings = null;

  function send() {
    if (!settings) return;
    dispatchEvent(new CustomEvent('expressive:config', { detail: JSON.stringify(Rules.resolve(settings, host)) }));
  }
  addEventListener('expressive:hello', send);
  api.storage.local.get('settings').then(r => { settings = r.settings || {}; send(); });
  api.storage.onChanged.addListener(changes => { if (changes.settings) { settings = changes.settings.newValue || {}; send(); } });

  // ---- "Leave this alone": tap a part of the page and it is skipped from then on ----
  function cssPath(el) {
    const parts = [];
    for (let n = el, depth = 0; n && n.nodeType === 1 && n !== document.documentElement && depth < 5; n = n.parentElement, depth++) {
      let part = n.localName;
      if (n.id && /^[A-Za-z][\w-]{0,40}$/.test(n.id) && document.querySelectorAll('#' + CSS.escape(n.id)).length === 1) { parts.unshift('#' + CSS.escape(n.id)); break; }
      const classes = [...n.classList].filter(c => /^[A-Za-z][\w-]{0,30}$/.test(c) && !/\d{3,}/.test(c)).slice(0, 2);
      if (classes.length) part += '.' + classes.map(CSS.escape).join('.');
      const same = n.parentElement && [...n.parentElement.children].filter(x => x.localName === n.localName);
      if (same && same.length > 1) part += `:nth-of-type(${same.indexOf(n) + 1})`;
      parts.unshift(part);
      try { if (document.querySelectorAll(parts.join(' > ')).length === 1) break; } catch (e) { /* keep climbing */ }
    }
    return parts.join(' > ');
  }

  function startPicker() {
    if (window !== window.top || document.getElementById('expressive-picker')) return;
    const holder = document.createElement('div');
    holder.id = 'expressive-picker';
    holder.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none';
    const ui = holder.attachShadow({ mode: 'closed' });
    ui.innerHTML = `<style>
      .box{position:fixed;border:3px solid #D0BCFF;background:rgba(208,188,255,.22);border-radius:12px;pointer-events:none;transition:all .12s}
      .bar{position:fixed;left:12px;right:12px;bottom:16px;display:flex;gap:8px;align-items:center;justify-content:space-between;padding:12px 14px;
        background:#2B2830;color:#F5EFF2;font:14px system-ui,sans-serif;border-radius:28px;box-shadow:0 8px 28px rgba(0,0,0,.4);pointer-events:auto}
      button{font:600 14px system-ui;border:0;border-radius:999px;padding:11px 18px;cursor:pointer;background:#4A4458;color:#E8DEF8}
      button.go{background:#D0BCFF;color:#381E72}button:disabled{opacity:.45}
    </style><div class="box" hidden></div>
    <div class="bar"><span id="msg">Tap the part to leave alone</span><span><button id="cancel">Cancel</button> <button class="go" id="ok" disabled>Leave it alone</button></span></div>`;
    document.documentElement.appendChild(holder);
    const box = ui.querySelector('.box'), ok = ui.getElementById('ok'), msg = ui.getElementById('msg');
    let picked = null;
    const inside = e => e.composedPath().includes(holder);
    const finish = () => { removeEventListener('click', onClick, true); removeEventListener('pointerdown', swallow, true); removeEventListener('keydown', onKey, true); holder.remove(); };
    const swallow = e => { if (!inside(e)) { e.preventDefault(); e.stopPropagation(); } };
    function onClick(e) {
      if (inside(e)) return;
      e.preventDefault(); e.stopPropagation();
      picked = document.elementFromPoint(e.clientX, e.clientY);
      if (!picked) return;
      const r = picked.getBoundingClientRect();
      Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      box.hidden = false; ok.disabled = false; msg.textContent = '<' + picked.localName + '> selected';
    }
    const onKey = e => { if (e.key === 'Escape') finish(); };
    addEventListener('click', onClick, true); addEventListener('pointerdown', swallow, true); addEventListener('keydown', onKey, true);
    ui.getElementById('cancel').onclick = finish;
    ok.onclick = async () => {
      const selector = picked && cssPath(picked);
      if (selector) {
        const s = (await api.storage.local.get('settings')).settings || {};
        s.sites = s.sites || {}; const mine = s.sites[host] = s.sites[host] || {};
        mine.skip = [...new Set([...(mine.skip || []), selector])].slice(-40);
        await api.storage.local.set({ settings: s });
      }
      finish();
    };
  }
  api.runtime.onMessage.addListener(m => { if (m && m.type === 'pick') startPicker(); });
})();
