// Rules of the training grounds: dealing charts, writing prompts, grading answers. No DOM here.
(function (root) {
  const DAY = 6;            // 4h candles per day
  const HISTORY = 40 * DAY; // what the AI is given
  const HORIZON = 7 * DAY;  // a trade is closed after 7 days at the latest
  const COST = 0.0015;      // per side: 0.10% fee + 0.05% slippage
  const RISK = 0.01;        // share of the account lost at a full stop
  const MIN_STOP = 0.005;
  const EXAM_FROM = Date.UTC(2025, 0, 1) / 1000;
  const TRAIN_SIZE = 10, EXAM_SIZE = 20;
  const O = 0, H = 1, L = 2, C = 3, V = 4;

  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  function random(seed) { // mulberry32
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const examIndex = d => Math.ceil((EXAM_FROM - d.start) / 14400);

  // i is the last candle the AI may see. Training outcomes always end before the exam period begins.
  // Exam charts sit in separate time slots, so no two outcomes overlap.
  function deal(data, stage, seed) {
    const rnd = random(seed), coins = Object.keys(data), pick = n => Math.floor(rnd() * n), out = [];
    const n = stage === 'exam' ? EXAM_SIZE : TRAIN_SIZE;
    for (let k = 0; k < n; k++) {
      const coin = coins[pick(coins.length)], d = data[coin], from = examIndex(d);
      if (stage === 'exam') {
        const slot = Math.floor((d.rows.length - HORIZON - from) / n);
        out.push({ coin, i: from + k * slot + pick(slot - HORIZON) });
      } else out.push({ coin, i: HISTORY + pick(from - HORIZON - HISTORY) });
    }
    return out;
  }

  // Rebased so the latest close is 100: the AI cannot recognise a coin by its price.
  function view(data, { coin, i }) {
    const rows = data[coin].rows, k = 100 / rows[i][C];
    const h4 = rows.slice(i - HISTORY + 1, i + 1).map(r => [r[O] * k, r[H] * k, r[L] * k, r[C] * k, r[V]]);
    const days = [];
    for (let j = 0; j < h4.length; j += DAY) {
      const g = h4.slice(j, j + DAY);
      days.push([g[0][O], Math.max(...g.map(r => r[H])), Math.min(...g.map(r => r[L])), g.at(-1)[C], g.reduce((s, r) => s + r[V], 0)]);
    }
    const close = h4.map(r => r[C]), dc = days.map(r => r[C]);
    const tr = h4.map((r, j) => j ? Math.max(r[H], close[j - 1]) - Math.min(r[L], close[j - 1]) : r[H] - r[L]);
    let up = 0, dn = 0;
    for (let j = 1; j < close.length; j++) { // Wilder RSI
      const g = Math.max(close[j] - close[j - 1], 0), l = Math.max(close[j - 1] - close[j], 0), n = Math.min(j, 14);
      up += (g - up) / n; dn += (l - dn) / n;
    }
    const last = n => close.slice(-n), change = n => (100 / close.at(-1 - n) - 1) * 100;
    return {
      h4, days, scale: k,
      facts: {
        atr: mean(tr.slice(-14)), rsi: up + dn ? 100 * up / (up + dn) : 50,
        sma20: mean(last(20)), sma50: mean(last(50)), sma200: mean(last(200)), day20: mean(dc.slice(-20)),
        high20: Math.max(...h4.slice(-20 * DAY).map(r => r[H])), low20: Math.min(...h4.slice(-20 * DAY).map(r => r[L])),
        d1: change(DAY), d7: change(7 * DAY), d30: change(30 * DAY),
        volume: mean(h4.slice(-DAY).map(r => r[V])) / (mean(h4.map(r => r[V])) || 1),
      },
    };
  }

  const f1 = x => x.toFixed(1), f2 = x => x.toFixed(2), sgn = x => (x >= 0 ? '+' : '') + x.toFixed(1) + '%';
  const factLine = f => `ATR(14) ${f2(f.atr)}; RSI(14) ${f1(f.rsi)}; averages of 4h closes: 20=${f2(f.sma20)} 50=${f2(f.sma50)} 200=${f2(f.sma200)}; 20-day average ${f2(f.day20)}; ` +
    `20-day high ${f2(f.high20)}, low ${f2(f.low20)}; change 1d ${sgn(f.d1)}, 7d ${sgn(f.d7)}, 30d ${sgn(f.d30)}; last-day volume ${f2(f.volume)}x its 40-day average`;

  const rulesText = rules => rules?.length ? `YOUR PLAYBOOK (rules you wrote from earlier training; follow them):\n${rules.map((r, i) => `${i + 1}. ${r}`).join('\n')}\n\n` : '';

  const TASK = `You decide on crypto trades. Be a sceptical risk manager: most charts have no edge, and skipping is a good answer.

HOW YOU ARE GRADED
- You enter at the open of the next 4h candle and hold for at most 7 days (42 candles).
- Costs are 0.15% per side. If one candle touches both stop and target, the stop counts.
- Each trade risks 1% of the account at its stop, with no leverage.
- For a long: stop < 100 < target. For a short: target < 100 < stop. The stop must be at least 0.5 away from 100.
- confidence is the chance, 0 to 100, that the trade makes money after costs. It is compared with what happens, so be honest.`;

  const FORMAT = `Reply with only a JSON array, one object per chart, in this shape:
[{"chart":1,"action":"long","stop":96.5,"target":107,"confidence":55,"reason":"one or two sentences on what you see"},
 {"chart":2,"action":"skip","stop":null,"target":null,"confidence":null,"reason":"why there is no trade"}]
action is "long", "short" or "skip".`;

  function tradePrompt(data, charts, idx, playbook) {
    const row = (r, avg) => [f2(r[O]), f2(r[H]), f2(r[L]), f2(r[C]), f2(r[V] / avg)].join(',');
    const blocks = idx.map(n => {
      const v = view(data, charts[n]), da = mean(v.days.map(r => r[V])) || 1, ha = mean(v.h4.map(r => r[V])) || 1;
      return `=== CHART ${n + 1} ===\n${factLine(v.facts)}\nLast 30 days, daily, oldest first:\n${v.days.slice(-30).map(r => row(r, da)).join('\n')}\n` +
        `Last 6 days, 4h, oldest first:\n${v.h4.slice(-36).map(r => row(r, ha)).join('\n')}`;
    });
    return `${TASK}\n\n${rulesText(playbook)}The charts are real but anonymous: coin and date are hidden, and prices are rescaled so the latest close is 100. ` +
      `Do not guess the coin or the date. Each row is open,high,low,close,volume (1 = average volume).\n\n${blocks.join('\n\n')}\n\n${FORMAT}\nAnswer for charts ${idx.map(n => n + 1).join(', ')}.`;
  }

  function extractJson(text, open, close) {
    const a = text.indexOf(open), b = text.lastIndexOf(close);
    if (a < 0 || b < a) throw new Error('No JSON found in the answer. Ask the AI to reply with only the JSON.');
    try { return JSON.parse(text.slice(a, b + 1)); }
    catch { throw new Error('The JSON in the answer is broken or cut off. Ask the AI to send it again.'); }
  }

  const number = x => x === null || x === undefined || x === '' || !Number.isFinite(+x) ? null : +x;

  function parseTrades(text, idx) {
    const list = extractJson(text, '[', ']');
    if (!Array.isArray(list)) throw new Error('The answer is not a list of charts.');
    const got = new Map(list.filter(Boolean).map(a => [+a.chart, a]));
    const missing = idx.filter(n => !got.has(n + 1));
    if (missing.length) throw new Error(`The answer is missing chart ${missing.map(n => n + 1).join(', ')}.`);
    return idx.map(n => {
      const a = got.get(n + 1), action = String(a.action).toLowerCase().trim();
      const out = { action, stop: number(a.stop), target: number(a.target), confidence: number(a.confidence), reason: String(a.reason ?? '').slice(0, 600) };
      if (out.confidence !== null) out.confidence = Math.min(100, Math.max(0, out.confidence));
      return out;
    });
  }

  // Grade one decision. Prices in the decision are on the rebased scale (latest close = 100).
  function grade(data, { coin, i }, d) {
    const flat = { r: 0, account: 0 };
    if (d.action === 'skip') return { ...flat, status: 'skip' };
    const rows = data[coin].rows, k = 100 / rows[i][C], dir = d.action === 'long' ? 1 : d.action === 'short' ? -1 : 0;
    const entry = rows[i + 1][O] * k, { stop, target } = d;
    const bad = !dir ? 'unknown action' : stop === null || target === null ? 'no stop or target'
      : stop <= 0 || target <= 0 || dir * (100 - stop) < MIN_STOP * 100 - 1e-9 || dir * (target - 100) <= 0 ? 'stop or target on the wrong side, or stop too close'
      : dir * (entry - stop) <= 0 || dir * (target - entry) <= 0 ? 'price opened beyond the stop or target' : '';
    if (bad) return { ...flat, status: 'invalid', why: bad };
    let exit, why = 'time', bar = i + HORIZON;
    for (let j = i + 1; j <= i + HORIZON; j++) {
      const o = rows[j][O] * k, worst = rows[j][dir > 0 ? L : H] * k, best = rows[j][dir > 0 ? H : L] * k;
      if (dir * (worst - stop) <= 0) { exit = dir * (o - stop) < 0 ? o : stop; why = 'stop'; bar = j; break; }
      if (dir * (best - target) >= 0) { exit = target; why = 'target'; bar = j; break; }
    }
    exit ??= rows[bar][C] * k;
    const net = dir * (exit / entry - 1) - COST * (1 + exit / entry);
    const risk = Math.abs(entry - stop) / entry + 2 * COST;
    return { status: net > 0 ? 'win' : 'loss', why, dir, entry, exit, bar, net, r: net / risk, account: Math.min(1, RISK / risk) * net };
  }

  function baseline(data, chart, kind, rnd) {
    const f = view(data, chart).facts;
    const dir = kind === 'long' ? 1 : kind === 'trend' ? (100 > f.sma50 ? 1 : -1) : rnd() < .5 ? 1 : -1;
    const risk = Math.max(2 * f.atr, 1);
    return { action: dir > 0 ? 'long' : 'short', stop: 100 - dir * risk, target: Math.max(1, 100 + dir * 1.5 * risk), confidence: null, reason: '' };
  }

  function summary(grades, answers = []) {
    const t = grades.filter(g => g.status === 'win' || g.status === 'loss'), rs = grades.map(g => g.r), n = rs.length, m = n ? mean(rs) : 0;
    const sd = n > 1 ? Math.sqrt(rs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)) : 0;
    const said = grades.map((g, i) => t.includes(g) ? answers[i]?.confidence : null).filter(x => x !== null && x !== undefined);
    return {
      n, trades: t.length, skips: grades.filter(g => g.status === 'skip').length, invalid: grades.filter(g => g.status === 'invalid').length,
      wins: t.filter(g => g.status === 'win').length, r: m, margin: n > 1 ? 2.1 * sd / Math.sqrt(n) : Infinity,
      account: grades.reduce((a, g) => a * (1 + g.account), 1) - 1, said: said.length ? mean(said) : null,
    };
  }

  function coachPrompt(data, round, playbook, past) {
    const lines = round.charts.map((c, n) => {
      const a = round.answers.playbook[n], g = grade(data, c, a), rows = data[c.coin].rows.slice(c.i + 1, c.i + 1 + HORIZON), k = 100 / data[c.coin].rows[c.i][C];
      const hi = Math.max(...rows.map(r => r[H])) * k, lo = Math.min(...rows.map(r => r[L])) * k;
      const did = a.action === 'skip' ? 'skipped' : `${a.action}, stop ${a.stop}, target ${a.target}, confidence ${a.confidence}`;
      const got = g.status === 'skip' ? 'no trade' : g.status === 'invalid' ? `INVALID: ${g.why}` : `${g.r.toFixed(2)}R (closed by ${g.why})`;
      return `Chart ${n + 1}: ${factLine(view(data, c).facts)}\n  You: ${did}. Reason: ${a.reason}\n  Result: ${got}. Next 7 days: high ${f2(hi)}, low ${f2(lo)}, end ${f2(rows.at(-1)[C] * k)}`;
    });
    return `You are reviewing your own crypto trading practice to improve your playbook.\n\n` +
      `${rulesText(playbook) || 'Your playbook is empty.\n\n'}` +
      `ALL TRAINING SO FAR, this round included: ${past.trades} trades, ${past.wins} won, ${past.skips} skips, average ${past.r.toFixed(2)}R per chart` +
      `${past.said === null ? '' : `, average stated confidence ${past.said.toFixed(0)}% against ${(100 * past.wins / past.trades).toFixed(0)}% won`}.\n\n` +
      `THIS ROUND (prices rescaled so the decision price was 100; 1R is the amount risked)\n${lines.join('\n')}\n\n` +
      `Rewrite the playbook. Rules:\n- Ten charts is little evidence. A loss can follow a good decision, and a win a bad one. Change a rule only for a reason that would hold on other charts.\n` +
      `- Each rule must be concrete and checkable from the chart data: a condition and what to do.\n- Keep rules on when to skip, where to put the stop, and how confident to be.\n` +
      `- At most 12 rules, each under 250 characters. Merge or drop weak ones.\n- Never mention a chart number.\n\n` +
      `Reply with only JSON: {"lesson":"one sentence on the main thing learned","rules":["...","..."]}`;
  }

  function parseCoach(text) {
    const j = extractJson(text, '{', '}'), rules = Array.isArray(j.rules) ? j.rules.map(r => String(r).trim().slice(0, 300)).filter(Boolean).slice(0, 12) : [];
    if (!rules.length) throw new Error('The review came back without any rules.');
    return { rules, lesson: String(j.lesson ?? '').slice(0, 400) };
  }

  const livePrompt = (playbook, evidence) => `${TASK.replace('HOW YOU ARE GRADED', 'HOW TRADES WORK')}\n\n${rulesText(playbook)}EVIDENCE SO FAR: ${evidence}\n\n` +
    `I will give you 4h and daily candles (open, high, low, close, volume) for a coin. If anything you need is missing, ask for it; never invent prices. ` +
    `Rescale so the latest close is 100, compute ATR(14), RSI(14) and the 20/50/200 averages, then apply the playbook. ` +
    `Tell me: long, short or skip; the stop and target in real prices; your confidence; which rules you used; and what would prove you wrong. ` +
    `Say skip when the rules do not clearly apply. This is analysis for me to check, not an order to trade.`;

  const api = { HISTORY, HORIZON, EXAM_FROM, TRAIN_SIZE, EXAM_SIZE, random, deal, view, tradePrompt, parseTrades, grade, baseline, summary, coachPrompt, parseCoach, livePrompt, examIndex };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(globalThis);
