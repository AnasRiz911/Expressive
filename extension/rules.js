// Which sites are restyled and how. Shared by the page bridge, the popup and the tests.
const Rules = (() => {
  // Apps that draw their own screen (canvas) have nothing to restyle, so they start switched off.
  const DEFAULT_EXCLUDED = ['docs.google.com', 'sheets.google.com', 'slides.google.com', 'figma.com', 'excalidraw.com', 'miro.com', 'photopea.com'];
  const DEFAULTS = { all: true, level: 2, accent: 'auto', motion: true, sites: {} };
  const ACCENTS = ['#6750A4', '#0B57D0', '#006A6A', '#1B6B3A', '#7D5700', '#B3261E', '#9C4146', '#5D5F5F'];

  const siteOf = host => String(host || '').toLowerCase().replace(/^www\./, '');
  const excluded = host => DEFAULT_EXCLUDED.some(d => host === d || host.endsWith('.' + d));

  /** What the page engine needs, for one site. */
  function resolve(settings, hostname) {
    const s = Object.assign({}, DEFAULTS, settings || {});
    const host = siteOf(hostname), mine = (s.sites || {})[host] || {};
    const on = typeof mine.on === 'boolean' ? mine.on : (s.all !== false && !excluded(host));
    return { on, level: [1, 2, 3].includes(+s.level) ? +s.level : 2, accent: s.accent || 'auto', motion: s.motion !== false,
      skip: Array.isArray(mine.skip) ? mine.skip.filter(x => typeof x === 'string' && x.length < 300).slice(0, 40) : [] };
  }
  return { DEFAULT_EXCLUDED, DEFAULTS, ACCENTS, siteOf, excluded, resolve };
})();
if (typeof module !== 'undefined') module.exports = Rules;
