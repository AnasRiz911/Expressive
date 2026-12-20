const api = typeof browser !== 'undefined' ? browser : chrome;
const $ = id => document.getElementById(id);
const NOTES = { 1: 'Buttons, fields and pop-ups only.', 2: 'Also cards, pictures, code and badges.', 3: 'Everything that is drawn as a box.' };

let tab = null, host = null, settings = {};
const save = () => api.storage.local.set({ settings });
const say = text => { const n = $('msg'); n.textContent = text; n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); };
const flip = (button, on) => { button.classList.toggle('on', on); button.setAttribute('aria-checked', on); };

async function load() {
  [tab] = await api.tabs.query({ active: true, currentWindow: true });
  try { const u = new URL(tab.url); if (/^https?:$/.test(u.protocol)) host = Rules.siteOf(u.hostname); } catch (e) { /* not a web page */ }
  settings = Object.assign({}, Rules.DEFAULTS, (await api.storage.local.get('settings')).settings || {});
  render();
}

function render() {
  const cfg = host ? Rules.resolve(settings, host) : null;
  $('site').textContent = host || 'Open a web page to change its look';
  flip($('sw'), !!(cfg && cfg.on)); $('sw').disabled = !host; $('pick').disabled = !host; $('reset').disabled = !host;
  $('state').classList.toggle('on', !!(cfg && cfg.on));
  $('state').textContent = !host ? '' : cfg.on ? 'On. Reload is not needed.' : Rules.excluded(host) && !((settings.sites || {})[host] || {}).hasOwnProperty('on')
    ? 'Off by default: this app draws its own screen.' : 'Off for this site.';
  document.querySelectorAll('#levels button').forEach(b => b.classList.toggle('on', +b.dataset.v === +settings.level));
  $('levelNote').textContent = NOTES[settings.level] || '';
  document.querySelectorAll('.swatch').forEach(s => s.classList.toggle('on', s.dataset.c === settings.accent));
  flip($('motion'), settings.motion !== false); flip($('all'), settings.all !== false);
}

$('sw').onclick = async () => {
  if (!host) return;
  const now = Rules.resolve(settings, host).on;
  settings.sites = settings.sites || {}; settings.sites[host] = Object.assign(settings.sites[host] || {}, { on: !now });
  await save(); render(); say(!now ? 'Restyled.' : 'Left as the site made it.');
};
document.querySelectorAll('#levels button').forEach(b => b.onclick = async () => { settings.level = +b.dataset.v; await save(); render(); });
$('motion').onclick = async () => { settings.motion = !(settings.motion !== false); await save(); render(); };
$('all').onclick = async () => { settings.all = !(settings.all !== false); await save(); render(); };
$('pick').onclick = async () => {
  try { await api.tabs.sendMessage(tab.id, { type: 'pick' }); window.close(); } catch (e) { say('Reload the page once, then try again.'); }
};
$('reset').onclick = async () => { if (host && settings.sites) { delete settings.sites[host]; await save(); render(); say('This site is back to the defaults.'); } };

// Colour swatches: one for "match the site", then eight tones.
const auto = document.createElement('button'); auto.className = 'swatch auto'; auto.dataset.c = 'auto'; auto.title = 'Match the site'; auto.textContent = 'A';
$('accents').append(auto);
Rules.ACCENTS.forEach(c => { const b = document.createElement('button'); b.className = 'swatch'; b.dataset.c = c; b.style.background = c; b.title = c; $('accents').append(b); });
document.querySelectorAll('.swatch').forEach(s => s.onclick = async () => { settings.accent = s.dataset.c; await save(); render(); });

load();
