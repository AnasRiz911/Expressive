const assert = require('assert');
const Rules = require('../extension/rules.js');
const Engine = require('../extension/engine.js');

// Which sites are restyled
assert.strictEqual(Rules.resolve({}, 'example.com').on, true);
assert.strictEqual(Rules.resolve({}, 'docs.google.com').on, false, 'canvas apps start off');
assert.strictEqual(Rules.resolve({}, 'a.figma.com').on, false);
assert.strictEqual(Rules.resolve({ sites: { 'docs.google.com': { on: true } } }, 'docs.google.com').on, true, 'but the person can turn them on');
assert.strictEqual(Rules.resolve({ all: false }, 'example.com').on, false);
assert.strictEqual(Rules.resolve({ all: false, sites: { 'example.com': { on: true } } }, 'www.example.com').on, true, 'www is ignored');
assert.strictEqual(Rules.resolve({ level: 9 }, 'x.com').level, 2, 'a bad level falls back');
assert.deepStrictEqual(Rules.resolve({ sites: { 'x.com': { skip: ['#a', 5, 'x'.repeat(400)] } } }, 'x.com').skip, ['#a'], 'only sane selectors pass');

// Colours and shapes
const { hexToRgb, luminance, accentFor, roundness, buildCss, parseColor } = Engine;
assert.deepStrictEqual(hexToRgb('#fff'), { r: 255, g: 255, b: 255 });
assert.strictEqual(hexToRgb('nope'), null);
assert(luminance({ r: 0, g: 0, b: 0 }) < 0.01 && luminance({ r: 255, g: 255, b: 255 }) > 0.99);
const light = parseColor(accentFor('#6750A4', null, false)), dark = parseColor(accentFor('#6750A4', null, true));
assert(luminance(dark) > luminance(light) + 0.2, 'the accent is lightened on dark pages');
assert.strictEqual(roundness('4px', 100, 40).round, false);
assert.strictEqual(roundness('50%', 48, 48).round, true);
assert.strictEqual(roundness('999px', 100, 40).round, true);
assert.strictEqual(buildCss({ on: false }, 'x'), '');
assert(buildCss({ on: true, motion: true }, 'rgb(1,2,3)').includes('ex-pop'));
assert(!buildCss({ on: true, motion: false }, 'rgb(1,2,3)').includes('ex-pop'), 'no animation when motion is off');
console.log('unit tests passed');
