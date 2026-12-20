// Expressive: the restyling engine. It runs inside every page (and frame) so it can also reach
// shadow roots, including closed ones. Settings arrive from bridge.js as a JSON string in an event.
(() => {
  'use strict';
  const SPRING = 'cubic-bezier(.34,1.56,.64,1)';
  const RADIUS = { sm: 10, md: 16, lg: 24, xl: 28, pill: 999 };

  // ---------- Pure helpers (also used by the tests) ----------
  function parseColor(text) {
    const m = String(text).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function luminance({ r, g, b }) {
    const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
    return .2126 * f(r) + .7152 * f(g) + .0722 * f(b);
  }
  function hexToRgb(hex) {
    const m = String(hex).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return null;
    let h = m[1]; if (h.length === 3) h = h.split('').map(c => c + c).join('');
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }
  function mix(c, withWhite) {
    const t = withWhite; const f = v => Math.round(v + (255 - v) * t);
    return `rgb(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`;
  }
  /** The accent actually used: a lighter tone on dark pages so it stays visible. */
  function accentFor(setting, theme, dark) {
    const base = hexToRgb(setting) || (theme && luminance(theme) > .03 && luminance(theme) < .8 ? theme : null) || hexToRgb('#6750A4');
    return dark ? mix(base, .55) : `rgb(${base.r}, ${base.g}, ${base.b})`;
  }
  /** Current corner size in px from a computed "border-radius" value, and whether the box is already round. */
  function roundness(value, w, h) {
    const m = String(value).match(/([\d.]+)(px|%)?/);
    if (!m) return { px: 0, round: false };
    let px = parseFloat(m[1]); if (m[2] === '%') px = px / 100 * w;
    return { px, round: px >= Math.min(w, h) / 2 - 1 };
  }
  function buildCss(cfg, accent) {
    if (!cfg || !cfg.on) return '';
    const motion = cfg.motion ? `
[data-ex-k="button"]{transition:transform .35s ${SPRING},border-radius .35s ${SPRING},background-color .2s,box-shadow .2s}
[data-ex-k="button"]:active{transform:scale(.95);border-radius:14px!important}
[data-ex-k="dialog"][open],[data-ex-k="dialog"]:popover-open{animation:ex-pop .45s ${SPRING}}
@keyframes ex-pop{from{opacity:0;transform:scale(.92) translateY(12px)}}
@media (prefers-reduced-motion:reduce){[data-ex-k]{transition:none!important;animation:none!important}}` : '';
    return `:root{--ex-accent:${accent};accent-color:var(--ex-accent);caret-color:var(--ex-accent);scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--ex-accent) 55%,transparent) transparent}
::selection{background:color-mix(in srgb,var(--ex-accent) 35%,transparent)}
:where(a,button,input,select,textarea,summary,[role=button],[tabindex]):focus-visible{outline:3px solid var(--ex-accent)!important;outline-offset:3px}
[data-ex-r="sm"]{border-radius:${RADIUS.sm}px!important}
[data-ex-r="md"]{border-radius:${RADIUS.md}px!important}
[data-ex-r="lg"]{border-radius:${RADIUS.lg}px!important}
[data-ex-r="xl"]{border-radius:${RADIUS.xl}px!important}
[data-ex-r="pill"]{border-radius:999px!important}
[data-ex-k="button"][data-ex-plain]{border:0!important;background-color:color-mix(in srgb,var(--ex-accent) 24%,transparent)!important;color:inherit;font-weight:600;padding:.55em 1.25em;cursor:pointer}
[data-ex-k="button"][data-ex-plain]:hover{background-color:color-mix(in srgb,var(--ex-accent) 34%,transparent)!important}
[data-ex-k="field"][data-ex-plain]{border:2px solid color-mix(in srgb,currentColor 20%,transparent)!important;background-color:color-mix(in srgb,currentColor 6%,transparent)!important;color:inherit;padding:.5em .9em}
[data-ex-k="field"]:focus{border-color:var(--ex-accent)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--ex-accent) 28%,transparent)!important;outline:none!important}
[data-ex-k="dialog"]{box-shadow:0 24px 48px rgba(0,0,0,.28)}
[data-ex-k="dialog"]::backdrop{backdrop-filter:blur(2px)}${motion}`;
  }

  if (typeof document === 'undefined') { module.exports = { parseColor, luminance, hexToRgb, accentFor, roundness, buildCss }; return; }
  if (window.__expressive) return;
  Object.defineProperty(window, '__expressive', { value: true });

  // ---------- Page engine ----------
  const NOT_HTML = 'http://www.w3.org/1999/xhtml';
  const SKIP_TAGS = new Set(['script', 'style', 'link', 'meta', 'head', 'title', 'noscript', 'template', 'html', 'body', 'br', 'hr',
    'tr', 'td', 'th', 'thead', 'tbody', 'tfoot', 'colgroup', 'col', 'option', 'optgroup', 'source', 'track', 'canvas', 'svg', 'path']);
  const BUTTON_TYPES = new Set(['button', 'submit', 'reset']);
  const NO_FIELD_TYPES = new Set(['checkbox', 'radio', 'range', 'color', 'file', 'hidden', 'image', 'button', 'submit', 'reset']);
  const BUTTONISH = /(^|[\s_-])(btn|button|cta|chip|pill)([\s_-]|$)/i;
  const MAX_ELEMENTS = 12000;

  const sheet = new CSSStyleSheet();
  const roots = new Set();
  let cfg = null, seen = new WeakSet(), queue = new Set(), jobs = [], scheduled = false, handled = 0, dark = false, theme = null, skipSel = '';
  const originalAttach = Element.prototype.attachShadow;

  function adopt(root) {
    try { if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]; } catch (e) { /* not supported here */ }
  }

  function measureTheme() {
    const meta = document.querySelector('meta[name="theme-color"]');
    theme = meta ? hexToRgb(meta.content) : null;
    let bg = null;
    for (const el of [document.body, document.documentElement]) {
      if (!el) continue;
      const c = parseColor(getComputedStyle(el).backgroundColor);
      if (c && c.a > .1) { bg = c; break; }
    }
    dark = bg ? luminance(bg) < .35 : matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function applyCss() {
    sheet.replaceSync(cfg && cfg.on ? buildCss(cfg, accentFor(cfg.accent, theme, dark)) : '');
  }

  // ---------- Classifying ----------
  function mark(el, kind, size, plain) {
    if (kind) el.setAttribute('data-ex-k', kind);
    if (size) el.setAttribute('data-ex-r', size);
    if (plain) el.setAttribute('data-ex-plain', '');
  }

  function classify(el) {
    const tag = el.localName, level = cfg.level;
    if (SKIP_TAGS.has(tag) || el.namespaceURI !== NOT_HTML) return true;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false; // look again when it appears
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    const w = el.offsetWidth, h = el.offsetHeight;
    const rad = roundness(cs.borderTopLeftRadius, w, h);
    const plainLook = cs.borderTopStyle === 'inset' || cs.borderTopStyle === 'outset';

    // Buttons
    if (tag === 'button' || (tag === 'input' && BUTTON_TYPES.has(type)) || el.getAttribute('role') === 'button' || tag === 'summary') {
      const size = tag === 'summary' ? 'md' : (h <= 72 ? 'pill' : 'md');
      mark(el, tag === 'summary' ? null : 'button', rad.round || rad.px >= RADIUS[size] ? null : size, plainLook && tag !== 'summary');
      return true;
    }
    // Fields
    if (tag === 'textarea' || tag === 'select' || (tag === 'input' && !NO_FIELD_TYPES.has(type))) {
      const size = type === 'search' ? 'pill' : 'md';
      mark(el, 'field', rad.round || rad.px >= RADIUS[size] ? null : size, plainLook);
      return true;
    }
    // Dialogs and menus
    if (tag === 'dialog' || el.getAttribute('role') === 'dialog' || el.getAttribute('aria-modal') === 'true') {
      mark(el, 'dialog', rad.px >= RADIUS.xl ? null : 'xl'); return true;
    }
    if (level < 2) return true;

    if (tag === 'pre') { mark(el, null, rad.px >= RADIUS.md ? null : 'md'); return true; }
    if (tag === 'code' || tag === 'kbd') { if (!el.closest('pre') && rad.px < RADIUS.sm && !rad.round) mark(el, null, 'sm'); return true; }
    if ((tag === 'img' || tag === 'video' || tag === 'picture') && w >= 48 && h >= 48 && w < innerWidth - 8) {
      if (!rad.round && rad.px < RADIUS.md) mark(el, null, 'md');
      return true;
    }
    if (tag === 'iframe') { if (level >= 3 && w >= 80 && w < innerWidth - 8 && rad.px < RADIUS.md) mark(el, null, 'md'); return true; }

    // Buttons made from links and boxes
    if (BUTTONISH.test(typeof el.className === 'string' ? el.className : '') && h <= 72 && w > 0) {
      const bg = parseColor(cs.backgroundColor), border = parseFloat(cs.borderTopWidth) > 0;
      if ((bg && bg.a > .05) || border) { mark(el, 'button', rad.round || rad.px >= 999 ? null : 'pill'); return true; }
    }
    if (w < 8 || h < 8) return true;

    // Cards, panels, badges: anything that is painted as a box
    const bg = parseColor(cs.backgroundColor);
    const painted = (bg && bg.a > .04) || (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && cs.borderTopStyle !== 'hidden') || cs.boxShadow !== 'none';
    if (!painted || rad.round) return true;
    if (cs.display === 'inline') return true;
    const fullBleed = w >= innerWidth - 8, pageSized = w * h > innerWidth * innerHeight * .7 || h > innerHeight * 2.5;
    if (fullBleed || pageSized) return true;
    const limit = level >= 3 ? 20 : 12;
    if (rad.px > limit) return true;
    const size = h <= 36 && w >= h * 1.4 ? 'pill' : h <= 36 ? 'sm' : h <= 120 ? 'md' : (w * h > innerWidth * innerHeight * .35 ? 'xl' : 'lg');
    if (rad.px < RADIUS[size]) mark(el, null, size);
    return true;
  }

  // ---------- Scheduling: work in small slices so the page never stalls ----------
  function enqueue(node) { if (cfg && cfg.on && node) { queue.add(node); schedule(); } }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    (window.requestIdleCallback || (f => setTimeout(f, 16)))(pump, { timeout: 300 });
  }
  function startJob(node) {
    if (node.nodeType === 1) { if (node.hasAttribute('data-ex-skip')) return; if (!seen.has(node)) { if (classify(node)) seen.add(node); } }
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.hasAttribute('data-ex-skip') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    jobs.push(walker);
  }
  function pump() {
    scheduled = false;
    if (!cfg || !cfg.on) { queue.clear(); jobs = []; return; }
    const start = performance.now();
    while ((queue.size || jobs.length) && performance.now() - start < 8 && handled < MAX_ELEMENTS) {
      if (!jobs.length) { const node = queue.values().next().value; queue.delete(node); if (node.isConnected !== false) { applySkips(node); startJob(node); } continue; }
      const walker = jobs[jobs.length - 1], el = walker.nextNode();
      if (!el) { jobs.pop(); continue; }
      handled++;
      if (el.shadowRoot) watch(el.shadowRoot);
      if (!seen.has(el) && classify(el)) seen.add(el);
    }
    if (queue.size || jobs.length) schedule();
  }

  const observer = new MutationObserver(records => {
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach(n => { if (n.nodeType === 1) enqueue(n); });
      else if (r.target.nodeType === 1 && !seen.has(r.target)) enqueue(r.target); // something hidden was just shown
    }
  });
  function watch(root) {
    if (roots.has(root)) return;
    roots.add(root);
    adopt(root);
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'style'] });
    enqueue(root);
  }

  // Shadow roots made by the page, even closed ones, get the same look.
  Element.prototype.attachShadow = function () {
    const root = originalAttach.apply(this, arguments);
    try { watch(root); } catch (e) { /* never break the page */ }
    return root;
  };

  // ---------- Skipped parts ("leave this alone") ----------
  function applySkips(node) {
    if (!skipSel || !node.querySelectorAll) return;
    try {
      if (node.nodeType === 1 && node.matches(skipSel)) node.setAttribute('data-ex-skip', '');
      node.querySelectorAll(skipSel).forEach(e => e.setAttribute('data-ex-skip', ''));
    } catch (e) { /* a saved selector that no longer parses is ignored */ }
  }

  function clearMarks() {
    for (const root of [document, ...roots]) {
      try { root.querySelectorAll('[data-ex-k],[data-ex-r],[data-ex-plain]').forEach(e => { e.removeAttribute('data-ex-k'); e.removeAttribute('data-ex-r'); e.removeAttribute('data-ex-plain'); }); } catch (e) { /* gone */ }
    }
  }

  // ---------- Settings from the bridge ----------
  function configure(next) {
    const levelChanged = !cfg || cfg.level !== next.level || cfg.on !== next.on || cfg.skip.join('|') !== next.skip.join('|');
    cfg = next;
    skipSel = next.skip.join(',');
    measureTheme();
    applyCss();
    if (levelChanged) {
      clearMarks();
      document.querySelectorAll('[data-ex-skip]').forEach(e => e.removeAttribute('data-ex-skip'));
      seen = new WeakSet(); handled = 0; jobs = []; queue.clear();
      if (cfg.on) { watch(document); roots.forEach(r => enqueue(r)); enqueue(document); }
    }
  }
  addEventListener('expressive:config', e => { try { configure(JSON.parse(e.detail)); } catch (err) { /* ignore bad data */ } });
  // A site that switches between light and dark changes which accent works best.
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (cfg) { measureTheme(); applyCss(); } });
  addEventListener('load', () => setTimeout(() => { if (cfg && cfg.on) { measureTheme(); applyCss(); } }, 400));
  adopt(document);
  dispatchEvent(new CustomEvent('expressive:hello'));
})();
