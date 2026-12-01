/* A1O — a private counter with its own PIN.
 *
 * Nothing in the app points here: no tab, no menu row, no card, no notification, and nothing is written next to it
 * that says what it counts. It opens only by tapping the date line on Hari ini five times within three seconds, and
 * then only with the right PIN. The first time, that tap sets the PIN. Its data sits in S.tm and travels with the
 * backup. The PIN cannot be recovered: "lupa" wipes this one section and nothing else. */
'use strict';
(() => {
  const D = () => (S.tm = S.tm || null);
  const P = { taps: [], entry: '', set1: '', mode: '', tries: 0, wait: 0 };
  const ico = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const XI = {
    back: ico('<path d="m15 5-7 7 7 7"/>'),
    gear: ico('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  };

  /* ---------- the way in ---------- */
  document.addEventListener('click', (e) => {
    if (!e.target.closest || !e.target.closest('.hero .eyebrow')) return;
    const now = Date.now();
    P.taps = P.taps.filter((t) => now - t < 3000).concat(now);
    if (P.taps.length < 5) return;
    P.taps = [];
    P.entry = ''; P.set1 = ''; P.tries = 0;
    P.mode = D() && D().h ? 'ask' : 'make';
    go({ v: 'x' });
  });

  /* ---------- counting ---------- */
  const DAY = 864e5;
  const since = () => Math.max(0, Date.now() - ((D() && D().t0) || Date.now()));
  function parts(ms) {
    const s = Math.floor(ms / 1000);
    return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
  }
  const longLabel = (ms) => { const p = parts(ms); return p.d + ' hari ' + p.h + ' jam ' + p.m + ' menit'; };
  const dayLabel = (ms) => Math.floor(ms / DAY) + ' hari';

  /* ---------- the screen ---------- */
  const bar = (right) => `<div class="bar xb"><button class="back" data-act="xBack" aria-label="Kembali">${XI.back}</button><h1></h1>${right || ''}</div>`;
  function pad(label, sub, dots, len) {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
    const left = P.wait > Date.now() ? Math.ceil((P.wait - Date.now()) / 1000) : 0;
    return `${bar()}<div class="xpin">
      <p class="xlab">${label}</p>${sub ? `<p class="xsub">${sub}</p>` : ''}
      <div class="xdots${P.shake ? ' shake' : ''}">${Array.from({ length: len }, (_, i) => `<i class="${i < dots ? 'on' : ''}"></i>`).join('')}</div>
      ${left ? `<p class="xsub">Tunggu ${left} detik</p>` : `<div class="xkeys">${keys.map((k) => (k ? `<button data-act="xKey" data-k="${k}">${k}</button>` : '<span></span>')).join('')}</div>`}
      ${P.mode === 'ask' ? '<button class="link xforgot" data-act="xForgot">Lupa</button>' : ''}</div>`;
  }
  VIEWS.x = () => {
    if (!P.mode && !(D() && D().h)) P.mode = 'make';     // nothing set up (or just wiped): ask for a new PIN
    if (P.mode === 'make') return pad('Bikin PIN', 'Empat angka. Cuma buat bagian ini.', P.entry.length, 4);
    if (P.mode === 'again') return pad('Ulangi PIN', 'Sekali lagi biar yakin.', P.entry.length, 4);
    if (P.mode === 'ask') return pad('PIN', '', P.entry.length, 4);
    const d = D(), ms = since(), p = parts(ms);
    const log = (d.log || []).slice().reverse();
    const best = Math.max(d.best || 0, ms);
    return `${bar(`<button class="iconbtn" data-act="xMenu" aria-label="Pengaturan">${XI.gear}</button>`)}
      <div class="xwrap">
        <div class="xbig"><b id="xd">${p.d}</b><small>hari</small></div>
        <p class="xclock" id="xc">${String(p.h).padStart(2, '0')}:${String(p.m).padStart(2, '0')}:${String(p.s).padStart(2, '0')}</p>
        <div class="xstats">
          <div><b>${dayLabel(best)}</b><small>Rekor</small></div>
          <div><b>${(d.log || []).length}</b><small>Percobaan</small></div>
          <div><b>${d.t0 ? shortDate(new Date(d.t0)) : '–'}</b><small>Mulai</small></div>
        </div>
        <button class="btn wide xreset" data-act="xReset">Mulai lagi dari sekarang</button>
        ${log.length ? `<h2 class="sec">Sebelumnya</h2><div class="card">${log.slice(0, 20).map((r) => `<div class="rowline"><div class="grow"><b>${dayLabel(r.b - r.a)}</b><small>${shortDate(new Date(r.a))} – ${shortDate(new Date(r.b))}</small></div></div>`).join('')}</div>` : ''}
      </div>`;
  };

  /* ---------- the live clock, only while the screen is up ---------- */
  let tick = null;
  function clock() {
    clearInterval(tick);
    tick = setInterval(() => {
      const c = document.getElementById('xc');
      if (!c) { clearInterval(tick); tick = null; return; }
      const p = parts(since());
      c.textContent = String(p.h).padStart(2, '0') + ':' + String(p.m).padStart(2, '0') + ':' + String(p.s).padStart(2, '0');
      const dd = document.getElementById('xd');
      if (dd && dd.textContent !== String(p.d)) dd.textContent = String(p.d);
    }, 1000);
  }
  const wrapRender = render;
  // eslint-disable-next-line no-global-assign
  render = function () { wrapRender(); if (document.getElementById('xc')) clock(); };

  /* ---------- keypad ---------- */
  ACT.xKey = (b) => {
    if (P.wait > Date.now()) return;
    const k = b.dataset.k;
    if (k === '⌫') P.entry = P.entry.slice(0, -1);
    else if (P.entry.length < 4) P.entry += k;
    if (P.entry.length < 4) return render();
    const v = P.entry;
    P.entry = '';
    if (P.mode === 'make') { P.set1 = v; P.mode = 'again'; return render(); }
    if (P.mode === 'again') {
      if (v !== P.set1) { P.mode = 'make'; P.set1 = ''; return wrong('PIN-nya beda, coba lagi'); }
      const salt = 'x' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      const old = P.keep && D() ? D() : null;          // changing the PIN keeps the count; only the hash changes
      S.tm = { s: salt, h: A1O.sha256(salt + '|' + v), t0: old ? old.t0 : Date.now(), best: old ? old.best : 0, log: old ? old.log : [] };
      P.keep = false; P.mode = ''; save({ sync: false }); render();
      return toast(old ? 'PIN diganti' : 'Siap. Lima ketukan di tanggal Hari ini buat balik ke sini.');
    }
    if (A1O.sha256(D().s + '|' + v) !== D().h) return wrong();
    P.tries = 0; P.mode = ''; render();
  };
  function wrong(msg) {
    P.tries++;
    if (P.tries >= 5) { P.tries = 0; P.wait = Date.now() + 30000; setTimeout(() => render(), 30000); }
    P.shake = true; render();
    if (navigator.vibrate) navigator.vibrate(120);
    setTimeout(() => { P.shake = false; render(); }, 420);
    if (msg) toast(msg);
  }
  ACT.xBack = () => { clearInterval(tick); tick = null; P.mode = ''; P.entry = ''; back(); };

  /* ---------- reset, change PIN, wipe ---------- */
  ACT.xReset = (b) => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Pencet lagi buat yakin'; return; }
    const d = D(), ms = since();
    (d.log = d.log || []).push({ a: d.t0, b: Date.now() });
    if (d.log.length > 60) d.log = d.log.slice(-60);
    d.best = Math.max(d.best || 0, ms);
    d.t0 = Date.now();
    save({ sync: false }); render();
    toast('Mulai lagi dari nol');
  };
  ACT.xMenu = () => {
    const d = D();
    openSheet(`<h2>Pengaturan</h2>
      <div class="field"><label>Waktu mulai</label><input type="datetime-local" id="xStart" value="${new Date(d.t0 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}"></div>
      <div class="btnrow" style="margin-bottom:14px"><button class="btn wide" data-act="xSetStart">Simpan waktu mulai</button></div>
      <button class="navrow" data-act="xNewPin"><span class="ico">🔑</span><span class="grow"><b>Ganti PIN</b></span></button>
      <button class="navrow" data-act="xWipe"><span class="ico">🗑️</span><span class="grow"><b>Hapus bagian ini</b><small>Semua angka di sini hilang, nggak bisa dibalikin</small></span></button>`);
  };
  ACT.xSetStart = () => {
    const el = document.getElementById('xStart');
    if (!el || !el.value) return;
    const t = new Date(el.value).getTime();
    if (!t || t > Date.now()) return toast('Waktunya nggak boleh di depan');
    D().t0 = t; save({ sync: false }); closeSheet(); render(); toast('Waktu mulai diubah');
  };
  ACT.xNewPin = () => { closeSheet(); P.mode = 'make'; P.entry = ''; P.set1 = ''; P.keep = true; render(); };
  ACT.xWipe = (b) => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.querySelector('b').textContent = 'Pencet lagi buat hapus'; return; }
    S.tm = null; P.mode = ''; closeSheet(); saveNow(); back();
  };
  ACT.xForgot = () => {
    openSheet(`<h2>Lupa PIN</h2><p class="muted" style="margin-bottom:14px">PIN-nya nggak bisa dilihat atau dibalikin. Satu-satunya jalan: hapus bagian ini dan mulai dari nol. Bagian lain di aplikasi nggak kena.</p>
      <div class="btnrow"><button class="btn danger wide" data-act="xWipe">Hapus & mulai dari nol</button><button class="btn ghost wide" data-act="closeSheet">Batal</button></div>`);
  };

})();
