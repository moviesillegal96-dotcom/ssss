/* A1O — Catatan: free notes with tick-boxes, photos, files, links and folders, in their own tab.
 *
 * A note is a title plus one block of text. A line written as "[] something" is a tick-box, so a note works as a
 * list that is not tied to a date — the everyday list the To-Do tab cannot hold. A note can reset its ticks every
 * day, be pinned to the top, be marked Referensi so it opens on Hari ini, be put in a folder, and be locked so its
 * text only shows after the app's PIN. Deleting goes through "Baru dihapus" like everything else. */
'use strict';
(() => {
  const COLORS = ['', 'blue', 'green', 'yellow', 'orange', 'pink', 'purple', 'red'];
  const COLOR_NAME = { '': 'Putih', blue: 'Biru', green: 'Hijau', yellow: 'Kuning', orange: 'Oranye', pink: 'Pink', purple: 'Ungu', red: 'Merah' };
  const svgN = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const NI = {
    note: svgN('<path d="M5 3.5h9.5L19 8v12.5H5z"/><path d="M14 3.5V8h5M8.5 12h7M8.5 16h4.5"/>'),
    check: svgN('<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="m8 12.3 2.6 2.7L16 9.5"/>'),
    photo: svgN('<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m3.5 17 5-5 3.5 3.5 3-3 5.5 5.5"/>'),
    clip: svgN('<path d="M20 11.5 12 19.5a5 5 0 0 1-7-7l8.5-8.5a3.4 3.4 0 0 1 4.8 4.8L9.8 17.3a1.8 1.8 0 0 1-2.5-2.5L15 7"/>'),
    pin: svgN('<path d="M9 3.5h6l-.8 5.2 3.3 3.3H6.5l3.3-3.3zM12 12v8.5"/>'),
    star: svgN('<path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.8l5.9-.9z"/>'),
    search: svgN('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>'),
    back: svgN('<path d="m15 5-7 7 7 7"/>'),
    more: svgN('<circle cx="12" cy="5.5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="18.5" r="1.6"/>'),
    edit: svgN('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
    done: svgN('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
    folder: svgN('<path d="M3.5 7a2 2 0 0 1 2-2h3.2l2 2.5h7.8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
    plus: svgN('<path d="M12 5v14M5 12h14"/>'),
    lock: svgN('<rect x="4.5" y="10" width="15" height="10.5" rx="2.5"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>'),
    loop: svgN('<path d="M17 2.5 20.5 6 17 9.5"/><path d="M4 11.5V10a4 4 0 0 1 4-4h12.5M7 21.5 3.5 18 7 14.5"/><path d="M20 12.5V14a4 4 0 0 1-4 4H3.5"/>'),
    doc: svgN('<path d="M6 3.5h7.5L18 8v12.5H6z"/><path d="M13.5 3.5V8H18M9 12.5h6M9 16h4"/>'),
  };

  /* ---------- state ---------- */
  const all = () => (S.nts = S.nts || []);
  const folders = () => (S.ntf = S.ntf || []);
  /** Single lines pinned out of a note: { n: note id, x: the line's text }. Kept by text, so editing the rest of
   * the note never moves them, and the line can still be found after the lines around it change. */
  const pins = () => (S.ntp = S.ntp || []);
  const pinnedAt = (id, x) => pins().findIndex((p) => p.n === id && p.x === x);
  const note = (id) => all().find((n) => n.id === id);
  const blank = () => ({ id: uid(), t: '', x: '', pin: 0, ref: 0, fold: '', col: '', ph: [], fl: [], lk: 0, day: 0, dayOn: '', at: Date.now(), up: Date.now() });
  UI.nt = { seg: 'all', q: '', fold: '', open: null, edit: false, unlocked: {} };

  /* ---------- lines: "[] buy milk" is a tick-box, "[x] …" a ticked one ---------- */
  const CB = /^\s*(?:[-*•]\s*)?\[([ xX]?)\]\s?(.*)$/;
  function parse(line) {
    const m = CB.exec(line);
    return m ? { c: /[xX]/.test(m[1]) ? 1 : 0, x: m[2] } : { c: null, x: line };
  }
  const write = (l) => (l.c == null ? l.x : (l.c ? '[x] ' : '[] ') + l.x);
  const lines = (n) => String(n.x || '').split('\n').map(parse);
  const boxes = (n) => lines(n).filter((l) => l.c != null);
  function setLine(n, i, l) {
    const ls = String(n.x || '').split('\n');
    ls[i] = write(l);
    n.x = ls.join('\n');
    n.up = Date.now();
  }
  /** A note set to repeat unticks itself on a new day. */
  function rollDay(n) {
    const t = todayStr();
    if (!n.day || n.dayOn === t) return false;
    n.dayOn = t;
    n.x = String(n.x || '').split('\n').map((s) => { const l = parse(s); if (l.c) l.c = 0; return write(l); }).join('\n');
    return true;
  }
  function rollAll() {
    let any = false;
    for (const n of all()) if (rollDay(n)) any = true;
    if (any) save({ sync: false });
    return any;
  }

  /* ---------- locked notes ---------- */
  const appLock = () => !!(S.lock && S.lock.hash);
  const isOpen = (n) => !n.lk || !appLock() || !!UI.nt.unlocked[n.id];
  function ask(n, then) {
    if (isOpen(n)) return then();
    UI.nt.askFor = { id: n.id, then };
    openSheet(`<h2>🔒 Catatan terkunci</h2><p class="muted" style="margin-bottom:12px">Masukin ${S.lock.type === 'pin' ? 'PIN' : 'password'} aplikasi buat buka.</p>
      <form data-form="ntUnlock"><div class="field"><input name="p" type="password" inputmode="${S.lock.type === 'pin' ? 'numeric' : 'text'}" autocomplete="off" autofocus></div>
      <p class="noc small" id="ntErr" hidden style="margin-bottom:8px">Salah, coba lagi.</p><button class="btn wide">Buka</button></form>`);
    setTimeout(() => { const i = $('#sheet input[name="p"]'); if (i) i.focus(); }, 60);
  }
  FORMS.ntUnlock = (f) => {
    const a = UI.nt.askFor;
    if (!a) return closeSheet();
    if (A1O.sha256(S.lock.salt + '|' + f.elements.p.value) !== S.lock.hash) {
      const e = $('#ntErr');
      if (e) e.hidden = false;
      if (navigator.vibrate) navigator.vibrate(120);
      return;
    }
    UI.nt.unlocked[a.id] = true; UI.nt.askFor = null; closeSheet(); a.then();
  };

  /* ---------- pieces ---------- */
  const when = (t) => {
    const d = new Date(t), ds = ymd(d);
    if (ds === todayStr()) return pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (ds === ymd(addDays(new Date(), -1))) return 'Kemarin';
    return d.getFullYear() === new Date().getFullYear() ? shortDate(d) : shortDate(d) + ' ' + d.getFullYear();
  };
  const title = (n) => n.t || (lines(n).map((l) => l.x).find((x) => x.trim()) || '').slice(0, 60) || 'Tanpa judul';
  const folderName = (id) => (folders().find((f) => f.id === id) || {}).name || '';
  /** The first few lines of a note, tick-boxes drawn as tick-boxes. */
  function preview(n, max) {
    if (!isOpen(n)) return '<p class="nt-lock">🔒 Terkunci — ketuk buat buka</p>';
    const ls = lines(n).filter((l) => l.x.trim() || l.c != null);
    const skip = !n.t && ls.length && ls[0].c == null ? 1 : 0;
    const show = ls.slice(skip, skip + (max || 4));
    if (!show.length) return '<p class="nt-empty">Kosong</p>';
    return `<div class="nt-prev">${show.map((l) => (l.c == null ? `<p>${rich(l.x)}</p>` : `<p class="cb${l.c ? ' on' : ''}"><i></i>${rich(l.x)}</p>`)).join('')}${ls.length > skip + show.length ? `<p class="nt-more">+${ls.length - skip - show.length} baris lagi</p>` : ''}</div>`;
  }
  function card(n) {
    const bx = boxes(n), done = bx.filter((l) => l.c).length;
    const ph = (n.ph || []).find((p) => S.photos && S.photos[p]);
    return `<button class="nt-card c-${n.col || 'none'}" data-act="ntOpen" data-id="${n.id}">
      <span class="nt-head"><b>${esc(title(n))}</b>${n.pin ? `<i class="nt-pin">${NI.pin}</i>` : ''}</span>
      ${ph ? `<img class="nt-thumb" src="${S.photos[ph]}" alt="">` : ''}
      ${preview(n, 3)}
      <span class="nt-foot"><span>${when(n.up || n.at)}</span>${bx.length ? `<span class="nt-count${done === bx.length ? ' full' : ''}">${done}/${bx.length}</span>` : ''}${n.day ? `<i title="Diulang tiap hari">${NI.loop}</i>` : ''}${n.ref ? `<i title="Di Hari ini">${NI.star}</i>` : ''}${(n.fl || []).length ? `<i title="Ada file">${NI.clip}</i>` : ''}${n.fold ? `<span class="nt-fold">${esc(folderName(n.fold))}</span>` : ''}</span>
    </button>`;
  }
  /** The pinned lines, shown above everything in the tab. A line still in its note stays live: tick it from here. */
  function pinCard() {
    const rows = pins().map((p, k) => {
      const n = note(p.n);
      if (!n || !isOpen(n)) return null;
      const ls = lines(n), i = ls.findIndex((l) => l.x === p.x);
      return { k, n, i, l: i >= 0 ? ls[i] : null, x: p.x };
    }).filter(Boolean);
    if (!rows.length) return '';
    return `<section class="card nt-pins"><header><h3>📌 Disematkan</h3><span class="count">${rows.length}</span></header>
      ${rows.map((r) => `<div class="nt-pr${r.l && r.l.c ? ' done' : ''}">
        ${r.l && r.l.c != null ? `<button class="ck${r.l.c ? ' on' : ''}" data-act="ntTickPin" data-n="${r.n.id}" data-i="${r.i}" aria-label="Centang"></button>` : '<i class="nt-pd"></i>'}
        <button class="nt-pt" data-act="ntOpen" data-id="${r.n.id}"><span>${rich(r.x)}</span><small>${esc(title(r.n))}${r.i < 0 ? ' · baris sudah diubah' : ''}</small></button>
        <button class="nt-px" data-act="ntUnpinLine" data-k="${r.k}" aria-label="Lepas sematan">✕</button></div>`).join('')}</section>`;
  }

  const sorted = (list) => list.slice().sort((a, b) => (b.pin || 0) - (a.pin || 0) || (b.up || b.at) - (a.up || a.at));
  function filtered() {
    const q = UI.nt.q.trim().toLowerCase();
    let list = all();
    if (UI.nt.fold) list = list.filter((n) => n.fold === UI.nt.fold);
    if (q) list = list.filter((n) => isOpen(n) && (title(n) + ' ' + n.x).toLowerCase().includes(q));
    return sorted(list);
  }

  /* ---------- the list ---------- */
  VIEWS.notes = () => {
    rollAll();
    const list = filtered(), fs = folders();
    const seg = `<div class="seg wide nt-seg"><button class="${UI.nt.seg === 'all' ? 'on' : ''}" data-act="ntSeg" data-s="all">Semua</button><button class="${UI.nt.seg === 'fold' ? 'on' : ''}" data-act="ntSeg" data-s="fold">Folder${fs.length ? ' · ' + fs.length : ''}</button></div>`;
    if (UI.nt.seg === 'fold' && !UI.nt.fold) {
      return `<div class="title"><h1><span class="picon">📝</span>Catatan</h1></div>${seg}
        <div class="card">${fs.length ? fs.map((f) => `<button class="navrow" data-act="ntFold" data-id="${f.id}"><span class="ico">📁</span><span class="grow"><b>${esc(f.name)}</b><small>${all().filter((n) => n.fold === f.id).length} catatan</small></span><span class="chev">›</span></button>`).join('')
          : '<p class="muted small" style="padding:8px 2px">Belum ada folder. Bikin folder buat misahin catatan, misalnya Harian, Sekolah, Referensi.</p>'}
          <button class="navrow" data-act="ntFoldNew"><span class="ico">➕</span><span class="grow"><b>Folder baru</b></span></button></div>
        ${all().filter((n) => !n.fold).length ? `<h2 class="sec">Tanpa folder</h2><div class="nt-grid">${sorted(all().filter((n) => !n.fold)).map(card).join('')}</div>` : ''}
        <button class="qafab nt-fab" data-act="ntNew" aria-label="Catatan baru">${NI.plus}</button>`;
    }
    const head = UI.nt.fold
      ? `<div class="bar"><button class="back" data-act="ntFoldBack" aria-label="Kembali">${NI.back}</button><h1>📁 ${esc(folderName(UI.nt.fold))}</h1><button class="link" data-act="ntFoldEdit" data-id="${UI.nt.fold}">Ubah</button></div>`
      : `<div class="title"><h1><span class="picon">📝</span>Catatan</h1></div>${seg}`;
    const pinned = list.filter((n) => n.pin), rest = list.filter((n) => !n.pin);
    const grid = (xs) => `<div class="nt-grid">${xs.map(card).join('')}</div>`;
    return `${head}
      <div class="search small"><span class="nt-sic">${NI.search}</span><input type="search" placeholder="Cari catatan" value="${esc(UI.nt.q)}" data-input="ntq" autocomplete="off"></div>
      ${pinCard()}
      ${list.length ? `${pinned.length ? `<h2 class="sec">Catatan disematkan</h2>${grid(pinned)}${rest.length ? '<h2 class="sec">Lainnya</h2>' : ''}` : ''}${rest.length ? grid(rest) : ''}`
        : `<div class="card empty"><b>${UI.nt.q ? 'Nggak ketemu' : 'Belum ada catatan'}</b>${UI.nt.q ? '' : 'Pencet ＋ buat nulis. Baris yang diawali <code class="nt-code">[]</code> jadi kotak centang, jadi catatan bisa dipakai buat list harian.'}</div>`}
      <button class="qafab nt-fab" data-act="ntNew" aria-label="Catatan baru">${NI.plus}</button>`;
  };

  /* ---------- one note ---------- */
  VIEWS.note = (v) => {
    const n = note(v.id);
    if (!n) return `<div class="bar"><button class="back" data-act="back">${NI.back}</button><h1>Catatan</h1></div><div class="card empty">Catatan ini sudah dihapus.</div>`;
    rollDay(n);
    const ed = UI.nt.edit;
    const bx = boxes(n), done = bx.filter((l) => l.c).length;
    const files = (n.fl || []).map((f, i) => `<button class="nt-file${f.t ? ' withpic' : ''}" data-act="ntFileOpen" data-i="${i}">
      ${f.t ? `<img class="nt-fpic" src="/thumb/${esc(f.k)}" alt="" loading="lazy" onerror="this.remove()">` : NI.doc}
      <span class="grow">${esc(f.n || 'File')}${f.k || f.size ? `<small>${f.k ? 'disimpan di aplikasi' : 'cuma link ke file aslinya'}${f.size ? ' · ' + fileSize(f.size) : ''}</small>` : ''}</span>
      ${ed ? `<i data-act="ntFileDel" data-i="${i}">✕</i>` : ''}</button>`).join('');
    const photos = (n.ph || []).filter((p) => S.photos && S.photos[p])
      .map((p, i) => `<span class="nt-ph"><img src="${S.photos[p]}" alt="" data-act="photoView" data-id="${esc(p)}">${ed ? `<i data-act="ntPhDel" data-i="${i}">✕</i>` : ''}</span>`).join('');
    const body = ed
      ? `<textarea class="nt-body" data-input="ntbody" placeholder="Tulis di sini…
[] baris yang begini jadi kotak centang">${esc(n.x)}</textarea>`
      : `<div class="nt-read">${lines(n).map((l, i) => {
        if (l.c == null && !l.x.trim()) return '<p class="sp"></p>';
        const on = pinnedAt(n.id, l.x) >= 0;
        const body = l.c == null ? `<p>${rich(l.x)}</p>`
          : `<div class="nt-cb${l.c ? ' on' : ''}" data-act="ntTick" data-i="${i}"><i class="ck${l.c ? ' on' : ''}"></i><span>${rich(l.x)}</span></div>`;
        return `<div class="nt-ln">${body}<button class="nt-lp${on ? ' on' : ''}" data-act="ntPinLine" data-i="${i}" aria-label="${on ? 'Lepas sematan baris' : 'Sematkan baris'}">${NI.pin}</button></div>`;
      }).join('')}</div>`;
    const tools = ed ? `<div class="nt-tools">
      <button data-act="ntBox" title="Kotak centang">${NI.check}</button>
      <button data-act="ntPhoto" title="Foto">${NI.photo}</button>
      <button data-act="ntFile" title="File">${NI.clip}</button>
      <span class="grow"></span><span class="nt-chars">${String(n.x || '').length} huruf</span></div>` : '';
    return `<div class="bar nt-bar"><button class="back" data-act="ntBack" aria-label="Kembali">${NI.back}</button><span class="grow"></span>
      <button class="iconbtn${n.pin ? ' on' : ''}" data-act="ntPin" aria-label="Sematkan">${NI.pin}</button>
      <button class="iconbtn" data-act="ntMenu" aria-label="Lainnya">${NI.more}</button>
      <button class="iconbtn hi" data-act="ntMode" aria-label="${ed ? 'Selesai' : 'Ubah'}">${ed ? NI.done : NI.edit}</button></div>
      <div class="nt-page c-${n.col || 'none'}">
        ${ed ? `<input class="nt-title" data-input="nttitle" placeholder="Judul" value="${esc(n.t)}" maxlength="120">` : `<h1 class="nt-title read">${esc(title(n))}</h1>`}
        <p class="nt-meta">${esc(when(n.up || n.at))}${bx.length ? ` · ${done}/${bx.length} selesai` : ''}${n.day ? ' · diulang tiap hari' : ''}${n.ref ? ' · di Hari ini' : ''}${n.fold ? ' · ' + esc(folderName(n.fold)) : ''}</p>
        ${body}
        ${photos ? `<div class="nt-phs">${photos}</div>` : ''}
        ${files ? `<div class="nt-files">${files}</div>` : ''}
      </div>${tools}`;
  };

  /* ---------- actions ---------- */
  ACT.ntSeg = (b) => { UI.nt.seg = b.dataset.s; UI.nt.fold = ''; render(); };
  ACT.ntFold = (b) => { UI.nt.fold = b.dataset.id; render(); window.scrollTo(0, 0); };
  ACT.ntFoldBack = () => { UI.nt.fold = ''; render(); };
  ACT.ntNew = () => {
    const n = blank();
    if (UI.nt.fold) n.fold = UI.nt.fold;
    all().unshift(n);
    UI.nt.edit = true;
    save({ sync: false });
    go({ v: 'note', id: n.id });
    setTimeout(() => { const t = $('.nt-title'); if (t && t.focus) t.focus(); }, 60);
  };
  ACT.ntOpen = (b) => {
    const n = note(b.dataset.id);
    if (!n) return;
    ask(n, () => { UI.nt.edit = false; go({ v: 'note', id: n.id }); });
  };
  /** Leaving a note that was never given anything throws it away instead of keeping an empty card. */
  ACT.ntBack = () => {
    const v = UI.stack[UI.stack.length - 1], n = v && note(v.id);
    if (n && !n.t.trim() && !String(n.x).trim() && !(n.ph || []).length && !(n.fl || []).length) {
      S.nts = all().filter((x) => x.id !== n.id);
      save({ sync: false });
    }
    UI.nt.edit = false;
    back();
  };
  ACT.ntMode = () => { UI.nt.edit = !UI.nt.edit; render(); if (UI.nt.edit) setTimeout(() => { const t = $('.nt-body'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }, 50); };
  const cur = () => { const v = UI.stack[UI.stack.length - 1]; return v && v.v === 'note' ? note(v.id) : null; };
  const touch = (n) => { n.up = Date.now(); save({ sync: false }); };
  ACT.ntTick = (b) => {
    const n = cur();
    if (!n) return;
    const i = Number(b.dataset.i), ls = lines(n), l = ls[i];
    if (!l || l.c == null) return;
    l.c = l.c ? 0 : 1;
    setLine(n, i, l);
    save({ sync: false });
    const row = b.closest('.nt-cb');
    if (row) { row.classList.toggle('on', !!l.c); const ck = row.querySelector('.ck'); if (ck) ck.classList.toggle('on', !!l.c); }
    const meta = $('.nt-meta');
    if (meta) { const bx = boxes(n); meta.textContent = when(n.up) + (bx.length ? ` · ${bx.filter((x) => x.c).length}/${bx.length} selesai` : '') + (n.day ? ' · diulang tiap hari' : '') + (n.ref ? ' · di Hari ini' : '') + (n.fold ? ' · ' + folderName(n.fold) : ''); }
  };
  /** A tick-box ticked from the Hari ini card. */
  ACT.ntTickHome = (b) => {
    const n = note(b.dataset.id);
    if (!n) return;
    const i = Number(b.dataset.i), ls = lines(n), l = ls[i];
    if (!l || l.c == null) return;
    l.c = l.c ? 0 : 1;
    setLine(n, i, l);
    save({ sync: false });
    render();
  };
  ACT.ntPinLine = (b, ev) => {
    if (ev) ev.stopPropagation();
    const n = cur();
    if (!n) return;
    const l = lines(n)[Number(b.dataset.i)];
    if (!l || (l.c == null && !l.x.trim())) return;
    const at = pinnedAt(n.id, l.x);
    if (at >= 0) { pins().splice(at, 1); save({ sync: false }); render(); return toast('Lepas sematan'); }
    pins().unshift({ n: n.id, x: l.x, at: Date.now() });
    save({ sync: false }); render(); toast('Disematkan di Catatan');
  };
  ACT.ntUnpinLine = (b) => {
    const k = Number(b.dataset.k), p = pins()[k];
    if (!p) return;
    pins().splice(k, 1);
    const n = note(p.n);
    trashed('ntpin', p, p.x, 'Sematan di Catatan' + (n ? ' · ' + title(n) : ''), 'Lepas sematan', k);
  };
  TRASH_KINDS.ntpin = { icon: '📌', name: 'Baris disematkan', restore: (p, i) => {
    if (!note(p.n)) return 'Catatannya sudah nggak ada';
    if (pinnedAt(p.n, p.x) < 0) pins().splice(i == null ? pins().length : Math.min(i, pins().length), 0, p);
    return true;
  } };
  /** Ticking a pinned line from the card ticks it in its note. */
  ACT.ntTickPin = (b) => {
    const n = note(b.dataset.n);
    if (!n) return;
    const i = Number(b.dataset.i), ls = lines(n), l = ls[i];
    if (!l || l.c == null) return;
    l.c = l.c ? 0 : 1;
    setLine(n, i, l);
    save({ sync: false }); render();
  };
  ACT.ntPin = () => { const n = cur(); if (!n) return; n.pin = n.pin ? 0 : 1; touch(n); render(); toast(n.pin ? 'Disematkan' : 'Lepas sematan'); };
  ACT.ntBox = () => {
    const t = $('.nt-body'), n = cur();
    if (!t || !n) return;
    const v = t.value, p = t.selectionStart;
    const s = v.lastIndexOf('\n', p - 1) + 1;
    let e = v.indexOf('\n', p); if (e < 0) e = v.length;
    const line = v.slice(s, e), m = CB.exec(line);
    const next = m ? m[2] : '[] ' + line;
    t.value = v.slice(0, s) + next + v.slice(e);
    t.setSelectionRange(s + next.length, s + next.length);
    n.x = t.value; touch(n);
    const c = $('.nt-chars'); if (c) c.textContent = t.value.length + ' huruf';
    t.focus();
  };
  const shrink = (blob) => new Promise((ok, bad) => { const u = URL.createObjectURL(blob), im = new Image(); im.onload = () => { const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.8)); }; im.onerror = bad; im.src = u; });
  function addPhoto(blob) {
    const n = cur();
    if (!n) return;
    shrink(blob).then((d) => { const id = 'p' + Date.now().toString(36); (S.photos = S.photos || {})[id] = d; (n.ph = n.ph || []).push(id); touch(n); render(); toast('Foto ditambah'); })
      .catch(() => toast('Foto gagal dibaca'));
  }
  ACT.ntPhoto = () => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = 'image/*';
    i.onchange = () => { if (i.files[0]) addPhoto(i.files[0]); };
    i.click();
  };
  ACT.ntPhDel = (b, ev) => {
    if (ev) ev.stopPropagation();
    const n = cur();
    if (!n) return;
    const i = Number(b.dataset.i), [id] = n.ph.splice(i, 1);
    touch(n);
    trashed('ntphoto', { n: n.id, i, id }, '📷 Foto', 'Catatan · ' + title(n), 'Foto dihapus');
  };
  TRASH_KINDS.ntphoto = { icon: '📷', name: 'Foto catatan', restore: (d) => {
    const n = note(d.n);
    if (!n) return 'Catatannya sudah nggak ada';
    if (!S.photos || !S.photos[d.id]) return 'Fotonya sudah nggak ada';
    n.ph = n.ph || [];
    if (!n.ph.includes(d.id)) n.ph.splice(Math.min(d.i, n.ph.length), 0, d.id);
    return true;
  } };
  ACT.ntFile = () => {
    if (BRIDGE && BRIDGE.aioPickDoc) {
      UI.nt.fileFor = (cur() || {}).id;
      try { BRIDGE.aioPickDoc(); } catch (e) { toast('Pemilih file nggak kebuka di HP ini'); }
      return;
    }
    openSheet(`<h2>Lampirin file</h2><p class="muted" style="margin-bottom:12px">Nempelin file (PDF, Word, Excel) cuma jalan di aplikasi Android A1O. Di browser, tempel <b>link</b>-nya aja di isi catatan — link apa pun bisa diketuk, termasuk Google Drive dan link dari Claude.</p>
      <div class="btnrow"><button class="btn ghost wide" data-act="closeSheet">Oke</button></div>`);
  };
  const fileSize = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB');

  /** The Android side answers here after the file picker, whether something was picked or not. */
  window.onDocPicked = (json) => {
    let f;
    try { f = JSON.parse(json); } catch (e) { return toast('File gagal dibaca'); }
    if (!f || f.cancel) return toast('Nggak ada file yang dipilih');
    const n = note(UI.nt.fileFor) || cur();
    if (!n) return toast('Catatannya keburu ditutup — buka lagi terus coba lagi');
    if (!f.u) return toast('File-nya nggak kebaca, coba pilih dari folder lain');
    if ((n.fl || []).some((x) => (f.k && x.k === f.k) || (!f.k && x.u === f.u))) return toast('File itu udah dilampirin');
    const rec = { u: f.u, n: f.n || 'File', m: f.m || '' };
    if (f.k) rec.k = f.k;
    if (f.size) rec.size = f.size;
    if (f.t) rec.t = 1;
    (n.fl = n.fl || []).push(rec);
    touch(n);
    if (!UI.stack.some((v) => v.v === 'note' && v.id === n.id)) go({ v: 'note', id: n.id }); else render();
    toast(f.k ? 'Tersimpan di aplikasi: ' + rec.n : 'Kelampir sebagai link: ' + rec.n + ' (kegedean buat disimpan)');
  };
  ACT.ntFileOpen = (b, ev) => {
    if (ev && ev.target.closest('[data-act="ntFileDel"]')) return;
    const n = cur(), f = n && (n.fl || [])[Number(b.dataset.i)];
    if (!f) return;
    if (!BRIDGE || !BRIDGE.aioOpenDoc) return toast('File cuma bisa dibuka di aplikasi Android');
    try { BRIDGE.aioOpenDoc(f.u, f.m || '', f.k || ''); } catch (e) { toast('File-nya nggak bisa dibuka'); }
  };
  ACT.ntFileDel = (b, ev) => {
    if (ev) ev.stopPropagation();
    const n = cur();
    if (!n) return;
    const i = Number(b.dataset.i), [f] = n.fl.splice(i, 1);
    touch(n);
    trashed('ntfile', { n: n.id, i, f }, f.n || 'File', 'Catatan · ' + title(n), 'File dilepas');
  };
  TRASH_KINDS.ntfile = { icon: '📎', name: 'File catatan', restore: (d) => {
    const n = note(d.n);
    if (!n) return 'Catatannya sudah nggak ada';
    n.fl = n.fl || [];
    if (!n.fl.some((x) => x.u === d.f.u)) n.fl.splice(Math.min(d.i, n.fl.length), 0, d.f);
    return true;
  } };

  ACT.ntMenu = () => {
    const n = cur();
    if (!n) return;
    const row = (act, icon, label, sub, on) => `<button class="navrow" data-act="${act}"><span class="ico">${icon}</span><span class="grow"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span>${on ? '<span class="nt-on">Aktif</span>' : ''}</button>`;
    openSheet(`<h2>${esc(title(n))}</h2>
      <div class="nt-colors">${COLORS.map((c) => `<button class="c-${c || 'none'}${(n.col || '') === c ? ' on' : ''}" data-act="ntColor" data-c="${c}" aria-label="${COLOR_NAME[c]}"></button>`).join('')}</div>
      ${row('ntRef', '⭐', 'Tampilin di Hari ini', 'Muncul paling atas pas aplikasi dibuka', n.ref)}
      ${row('ntDaily', '🔁', 'Ulang tiap hari', 'Centangnya kosong lagi tiap ganti hari', n.day)}
      ${row('ntLock', '🔒', 'Kunci catatan', appLock() ? 'Isinya ketutup sampai PIN dimasukin' : 'Pasang PIN dulu di Lainnya › Keamanan', n.lk)}
      ${row('ntFoldPick', '📁', 'Pindah folder', n.fold ? esc(folderName(n.fold)) : 'Tanpa folder')}
      ${row('ntCopy', '📋', 'Salin', 'Format WhatsApp')}
      ${row('ntDup', '🧬', 'Duplikat')}
      ${row('ntDel', '🗑️', 'Hapus', 'Masuk Baru dihapus 30 hari')}`);
  };
  ACT.ntColor = (b) => { const n = cur(); if (!n) return; n.col = b.dataset.c; touch(n); closeSheet(); render(); };
  ACT.ntRef = () => { const n = cur(); if (!n) return; n.ref = n.ref ? 0 : 1; touch(n); closeSheet(); render(); toast(n.ref ? 'Muncul di Hari ini' : 'Nggak muncul di Hari ini'); };
  ACT.ntDaily = () => { const n = cur(); if (!n) return; n.day = n.day ? 0 : 1; n.dayOn = todayStr(); touch(n); closeSheet(); render(); toast(n.day ? 'Centang direset tiap hari' : 'Nggak direset lagi'); };
  ACT.ntLock = () => {
    const n = cur();
    if (!n) return;
    if (!appLock()) { closeSheet(); return toast('Pasang PIN dulu di Lainnya › Keamanan'); }
    n.lk = n.lk ? 0 : 1;
    if (n.lk) delete UI.nt.unlocked[n.id]; else UI.nt.unlocked[n.id] = true;
    touch(n); closeSheet(); render(); toast(n.lk ? 'Catatan dikunci' : 'Kunci dilepas');
  };
  ACT.ntCopy = () => {
    const n = cur();
    if (!n) return;
    const txt = '*' + title(n) + '*\n' + lines(n).map((l) => (l.c == null ? l.x : (l.c ? '✅ ' : '⬜ ') + l.x)).join('\n');
    closeSheet();
    A1O.copyText(txt.trim(), 'Catatan');
  };
  ACT.ntDup = () => {
    const n = cur();
    if (!n) return;
    const c = Object.assign({}, JSON.parse(JSON.stringify(n)), { id: uid(), t: (n.t || title(n)) + ' (salinan)', pin: 0, at: Date.now(), up: Date.now() });
    all().unshift(c); save({ sync: false }); closeSheet(); render(); toast('Diduplikat');
  };
  ACT.ntDel = () => {
    const n = cur();
    if (!n) return;
    const i = all().findIndex((x) => x.id === n.id);
    const mine = pins().filter((p) => p.n === n.id);
    S.nts = all().filter((x) => x.id !== n.id);
    S.ntp = pins().filter((p) => p.n !== n.id);
    closeSheet();
    UI.stack.pop(); UI.scroll.pop();
    trashed('note2', { n, pins: mine }, title(n), 'Catatan', 'Catatan dihapus', i);
  };
  TRASH_KINDS.note2 = {
    icon: '📝',
    name: 'Catatan',
    restore: (d, i) => {
      const n = d && d.n ? d.n : d;                       // 2.1 kept the note on its own; 2.2 keeps its pinned lines too
      const l = all();
      if (!l.some((x) => x.id === n.id)) l.splice(i == null ? l.length : Math.min(i, l.length), 0, n);
      for (const p of (d && d.pins) || []) if (pinnedAt(p.n, p.x) < 0) pins().push(p);
      return true;
    },
  };
  TRASH_KINDS.ntfold = { icon: '📁', name: 'Folder catatan', restore: (d) => { const l = folders(); if (!l.some((f) => f.id === d.f.id)) l.push(d.f); for (const n of all()) if (d.ids.includes(n.id)) n.fold = d.f.id; return true; } };

  /* ---------- folders ---------- */
  ACT.ntFoldNew = () => { UI.nt.foldEdit = null; openSheet(foldSheet('')); setTimeout(() => { const i = $('#sheet input[name="name"]'); if (i) i.focus(); }, 60); };
  ACT.ntFoldEdit = (b) => { UI.nt.foldEdit = b.dataset.id; openSheet(foldSheet(folderName(b.dataset.id), true)); };
  const foldSheet = (name, ed) => `<h2>${ed ? 'Ubah folder' : 'Folder baru'}</h2><form data-form="ntFold">
    <div class="field"><label>Nama</label><input name="name" value="${esc(name)}" maxlength="40" autocomplete="off" placeholder="Harian, Sekolah, Referensi…"></div>
    <div class="btnrow"><button class="btn wide">Simpan</button>${ed ? '<button type="button" class="btn danger wide" data-act="ntFoldDel">Hapus folder</button>' : ''}</div></form>`;
  FORMS.ntFold = (f) => {
    const name = f.elements.name.value.trim();
    if (!name) return;
    if (UI.nt.foldEdit) { const o = folders().find((x) => x.id === UI.nt.foldEdit); if (o) o.name = name; }
    else { const o = { id: uid(), name }; folders().push(o); UI.nt.fold = o.id; UI.nt.seg = 'fold'; }
    closeSheet(); save({ sync: false }); render();
  };
  ACT.ntFoldDel = () => {
    const id = UI.nt.foldEdit, f = folders().find((x) => x.id === id);
    if (!f) return closeSheet();
    const ids = all().filter((n) => n.fold === id).map((n) => n.id);
    for (const n of all()) if (n.fold === id) n.fold = '';
    S.ntf = folders().filter((x) => x.id !== id);
    UI.nt.fold = ''; UI.nt.foldEdit = null;
    closeSheet();
    trashed('ntfold', { f, ids }, f.name, 'Folder catatan · ' + ids.length + ' catatan', 'Folder dihapus (catatannya tetap ada)');
  };
  ACT.ntFoldPick = () => {
    const n = cur();
    if (!n) return;
    openSheet(`<h2>Pindah folder</h2>
      <button class="navrow" data-act="ntFoldSet" data-id=""><span class="ico">📄</span><span class="grow"><b>Tanpa folder</b></span>${n.fold ? '' : '<span class="nt-on">Sekarang</span>'}</button>
      ${folders().map((f) => `<button class="navrow" data-act="ntFoldSet" data-id="${f.id}"><span class="ico">📁</span><span class="grow"><b>${esc(f.name)}</b></span>${n.fold === f.id ? '<span class="nt-on">Sekarang</span>' : ''}</button>`).join('')}
      <button class="navrow" data-act="ntFoldNew"><span class="ico">➕</span><span class="grow"><b>Folder baru</b></span></button>`);
  };
  ACT.ntFoldSet = (b) => { const n = cur(); if (!n) return; n.fold = b.dataset.id; touch(n); closeSheet(); render(); };

  /* ---------- the writing box ---------- */
  /** Grows the box to the whole note. Measuring needs the height let go for a moment, which makes the page shorter
   * and the browser pull the scroll up, so the scroll is put back before anything is drawn. */
  function fit(t) {
    if (!t) return;
    const cap = parseFloat(getComputedStyle(t).maxHeight) || Infinity;
    if (t.offsetHeight >= cap && t.scrollHeight > cap) return;   // already as tall as it may be: it scrolls inside now
    const y = window.scrollY, keep = t.scrollTop, want = t.style.height;
    t.style.height = 'auto';
    const h = Math.max(240, t.scrollHeight) + 'px';
    t.style.height = h;
    t.scrollTop = keep;
    if (want !== h || window.scrollY !== y) window.scrollTo(window.scrollX, y);
  }

  /* ---------- typing ---------- */
  document.addEventListener('input', (e) => {
    const d = e.target.dataset || {};
    if (d.input === 'ntq') { UI.nt.q = e.target.value; const g = $('.nt-grid'); if (g || true) render(); const i = $('[data-input="ntq"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return; }
    const n = cur();
    if (!n) return;
    if (d.input === 'nttitle') { n.t = e.target.value; touch(n); }
    if (d.input === 'ntbody') {
      n.x = e.target.value; touch(n);
      const c = $('.nt-chars'); if (c) c.textContent = e.target.value.length + ' huruf';
      fit(e.target);
    }
  });
  document.addEventListener('paste', (e) => {
    if (!cur() || !UI.nt.edit || !e.target.dataset || e.target.dataset.input !== 'ntbody') return;
    const f = [...((e.clipboardData && e.clipboardData.items) || [])].find((i) => i.type && i.type.startsWith('image/'));
    if (!f) return;
    e.preventDefault();
    addPhoto(f.getAsFile());
  });

  /* ---------- Hari ini: the Referensi card ---------- */
  /** Every kept copy a note or Baru dihapus still points at. Anything else on disk is nobody's and can go. */
  function liveFiles() {
    const ids = [];
    for (const n of all()) for (const f of n.fl || []) if (f.k) ids.push(f.k);
    for (const e of S.trash || []) {
      const d = e.data;
      if (e.kind === 'ntfile' && d && d.f && d.f.k) ids.push(d.f.k);
      if (e.kind === 'note2') for (const f of ((d && d.n ? d.n : d || {}).fl) || []) if (f.k) ids.push(f.k);
    }
    return ids;
  }

  window.Notes = {
    /** Asks Android to throw away kept copies nothing points at any more. Runs once, a moment after start. */
    sweep() {
      if (!BRIDGE || !BRIDGE.aioKeepOnly) return;
      try { BRIDGE.aioKeepOnly(JSON.stringify(liveFiles())); } catch (e) { /* a sweep that fails costs only room */ }
    },
    liveFiles,
    /** Called at the end of every render: the box always shows the whole note, from the moment it opens. */
    afterRender() { fit($('.nt-body')); },
    /** Notes marked "Tampilin di Hari ini", with their tick-boxes ready to use. */
    homeCard() {
      rollAll();
      const list = sorted(all().filter((n) => n.ref));
      if (!list.length) return '';
      return list.map((n) => {
        const ls = lines(n), bx = ls.filter((l) => l.c != null), done = bx.filter((l) => l.c).length;
        const body = isOpen(n)
          ? ls.map((l, i) => (l.c == null
            ? (l.x.trim() ? `<p class="nt-ht">${rich(l.x)}</p>` : '')
            : `<div class="nt-cb small${l.c ? ' on' : ''}" data-act="ntTickHome" data-id="${n.id}" data-i="${i}"><i class="ck${l.c ? ' on' : ''}"></i><span>${rich(l.x)}</span></div>`)).join('')
          : '<p class="nt-lock">🔒 Terkunci — buka di tab Catatan</p>';
        return `<section class="card nt-home c-${n.col || 'none'}"><header><h3>${NI.star}${esc(title(n))}</h3>${bx.length ? `<span class="count${done === bx.length ? ' full' : ''}">${done}/${bx.length}</span>` : ''}<button class="link" data-act="ntOpen" data-id="${n.id}">Buka</button></header>${body}</section>`;
      }).join('');
    },
    /** A new day empties the ticks of the notes that repeat. */
    newDay() { return rollAll(); },
    count: () => all().length,
  };
})();
