// node test.js
const assert = require('node:assert'), E = require('./engine.js');
for (const c of ['BTC', 'ETH', 'BNB', 'SOL', 'XRP', 'DOGE', 'ADA', 'LINK']) require(`./data/${c}.js`);
const D = globalThis.CANDLES;

// Training outcomes end before the exam period; exam outcomes stay inside the data and never overlap.
for (let s = 0; s < 3000; s++) {
  for (const c of E.deal(D, 'train', s)) {
    assert(c.i - E.HISTORY + 1 >= 0);
    assert(D[c.coin].start + (c.i + E.HORIZON) * 14400 < E.EXAM_FROM);
  }
  const x = E.deal(D, 'exam', s);
  assert.equal(x.length, E.EXAM_SIZE);
  x.forEach((c, k) => {
    assert(D[c.coin].start + c.i * 14400 >= E.EXAM_FROM && D[c.coin].rows[c.i + E.HORIZON]);
    if (k) assert(c.i >= x[k - 1].i + E.HORIZON);
  });
}
assert.deepEqual(E.deal(D, 'exam', 7), E.deal(D, 'exam', 7));

// No look-ahead: wrecking every future candle leaves the prompt unchanged, and it leaks no coin or year.
const chart = { coin: 'BTC', i: 5000 }, before = E.tradePrompt(D, [chart], [0], ['r']);
const wrecked = { BTC: { start: D.BTC.start, rows: D.BTC.rows.map((r, i) => i > 5000 ? [1, 1, 1, 1, 1] : r) } };
assert.equal(E.tradePrompt(wrecked, [chart], [0], ['r']), before);
assert(!/BTC|bitcoin|20(19|2\d)-/i.test(before));

// Grading on hand-made candles.
const make = future => ({ T: { start: 0, rows: [[100, 100, 100, 100, 1], ...future, ...Array(42).fill([100, 100.1, 99.9, 100, 1])] } });
const go = (future, d) => E.grade(make(future), { coin: 'T', i: 0 }, { confidence: 50, ...d });
const near = (a, b) => assert(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
let g = go([[100, 111, 99, 110, 1]], { action: 'long', stop: 95, target: 110 });
assert.equal(g.why, 'target'); near(g.net, .1 - .0015 * 2.1); near(g.r, g.net / .053);
g = go([[100, 111, 94, 110, 1]], { action: 'long', stop: 95, target: 110 });
assert.equal(g.why, 'stop'); assert(g.r > -1.001 && g.r < -.99); assert(g.account > -.0101);
g = go([[100, 100, 99, 99, 1], [90, 91, 89, 90, 1]], { action: 'long', stop: 95, target: 110 });
assert.equal(g.exit, 90); assert(g.r < -1.8);
g = go([[100, 101, 89, 90, 1]], { action: 'short', stop: 105, target: 90 });
assert.equal(g.status, 'win'); near(g.net, .1 - .0015 * 1.9);
g = go([], { action: 'long', stop: 95, target: 110 });
assert.equal(g.why, 'time'); assert.equal(g.bar, 42); near(g.net, -.003);
for (const d of [{ action: 'long', stop: 105, target: 110 }, { action: 'long', stop: 99.9, target: 110 }, { action: 'short', stop: 95, target: 90 }, { action: 'long', stop: null, target: 110 }, { action: 'buy', stop: 95, target: 110 }])
  assert.equal(go([], d).status, 'invalid');
assert.equal(go([], { action: 'skip' }).r, 0);

// Parsing what chatbots really send back.
const ok = 'Sure!\n```json\n[{"chart":1,"action":"LONG","stop":"95","target":110,"confidence":140,"reason":"x"},{"chart":2,"action":"skip","stop":null}]\n```';
const p = E.parseTrades(ok, [0, 1]);
assert.equal(p[0].stop, 95); assert.equal(p[0].confidence, 100); assert.equal(p[1].stop, null);
assert.throws(() => E.parseTrades(ok, [0, 1, 2]), /missing chart 3/);
assert.throws(() => E.parseTrades('no', [0]), /No JSON/);
assert.throws(() => E.parseTrades('[{"chart":1,]', [0]), /broken/);

// Baselines should be close to break-even minus costs: a big edge here would mean the grader cheats.
for (const stage of ['train', 'exam']) for (const kind of ['long', 'trend', 'coin']) {
  const all = [], rnd = E.random(1);
  for (let s = 0; s < 150; s++) for (const c of E.deal(D, stage, s)) all.push(E.grade(D, c, E.baseline(D, c, kind, rnd)));
  const s = E.summary(all);
  console.log(stage.padEnd(6), kind.padEnd(6), `n=${s.n} avg ${s.r.toFixed(3)}R won ${(100 * s.wins / s.trades).toFixed(1)}% invalid ${s.invalid}`);
  assert(Math.abs(s.r) < .25);
}
console.log('prompt for 10 charts:', E.tradePrompt(D, E.deal(D, 'train', 1), [...Array(10).keys()], []).length, 'characters');
console.log('all checks passed');
