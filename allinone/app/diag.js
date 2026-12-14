/* A1O — Info & tes: what this build is, what the Android side gives it, and a way to try the parts that only work
 * on a phone. It exists because the parts that reach outside the page (the file picker, notifications) cannot be
 * tried anywhere but a real phone: when one of them misbehaves, this turns "it doesn't work" into a line that says
 * which step failed, ready to copy and send. */
'use strict';
(() => {
  const ver = () => window.A1O_VERSION || 'web';
  const kb = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
  function stored() {
    try { return kb((localStorage.getItem(LS_KEY) || '').length + (localStorage.getItem('aio.snap') || '').length); } catch (e) { return '?'; }
  }
  const has = (m) => !!(BRIDGE && BRIDGE[m]);
  const mb = (n) => (n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
  function att() {
    if (!has('aioAttachInfo')) return BRIDGE ? 'nggak ada di versi ini' : 'cuma di aplikasi Android';
    try {
      const a = JSON.parse(BRIDGE.aioAttachInfo() || '{}');
      return `${a.n || 0} file · ${mb(a.bytes || 0)} (batas ${mb(a.maxOne || 0)} per file, ${mb(a.maxAll || 0)} total)`;
    } catch (e) { return 'nggak kebaca'; }
  }
  function lines() {
    let st = null;
    try { st = BRIDGE && BRIDGE.aioStatus ? JSON.parse(BRIDGE.aioStatus() || 'null') : null; } catch (e) { st = null; }
    const files = (S.nts || []).reduce((n, x) => n + ((x.fl || []).length), 0);
    return [
      ['Versi', 'A1O ' + ver()],
      ['Jalan di', BRIDGE ? 'aplikasi Android' : 'browser'],
      ['Lampiran file', has('aioPickDoc') && has('aioOpenDoc') ? 'didukung' : BRIDGE ? 'NGGAK ADA di versi ini' : 'cuma di aplikasi Android'],
      ['Notifikasi', !BRIDGE ? 'cuma di aplikasi Android' : st ? (st.notif ? 'diizinkan' : 'BELUM diizinkan') + (st.exact === false ? ' · alarm tepat waktu belum diizinkan' : '') : 'nggak kebaca'],
      ['Simpan file', has('aioSaveFile') ? 'didukung' : 'nggak ada'],
      ['Data kesimpan', stored()],
      ['File tersimpan', att()],
      ['Isi', `${(S.todos || []).length} to-do · ${(S.nts || []).length} catatan · ${files} lampiran · ${(S.tasks || []).length} jadwal`],
      ['Layar', `${window.innerWidth}×${window.innerHeight}`],
    ];
  }
  const text = () => lines().map(([k, v]) => k + ': ' + v).join('\n') + (UI.diag && UI.diag.last ? '\nTes file: ' + UI.diag.last : '');

  function sheet() {
    const rows = lines().map(([k, v]) => `<div class="rowline"><div class="grow"><b>${esc(k)}</b><small>${esc(v)}</small></div></div>`).join('');
    const last = UI.diag && UI.diag.last;
    return `<h2>Info & tes</h2>
      <div class="card" style="margin-bottom:12px">${rows}
        ${last ? `<div class="rowline"><div class="grow"><b>Tes file</b><small>${esc(last)}</small></div></div>` : ''}</div>
      <p class="muted small" style="margin-bottom:10px">Kalau ada yang aneh di HP, pencet <b>Tes pilih file</b>, terus <b>Salin</b> dan kirim hasilnya.</p>
      <div class="btnrow"><button class="btn wide" data-act="diagFile">Tes pilih file</button>
        ${UI.diag && UI.diag.file ? '<button class="btn wide" data-act="diagOpenFile">Tes buka file</button>' : ''}
        <button class="btn ghost wide" data-act="diagCopy">Salin</button></div>`;
  }
  ACT.diagOpen = () => { UI.diag = UI.diag || {}; openSheet(sheet()); };
  ACT.diagCopy = () => A1O.copyText(text(), 'Info');
  /** Runs the real picker and writes down what came back, without touching any note. */
  ACT.diagFile = () => {
    UI.diag = UI.diag || {};
    if (!BRIDGE) { UI.diag.last = 'cuma jalan di aplikasi Android'; return openSheet(sheet()); }
    if (!has('aioPickDoc')) { UI.diag.last = 'aioPickDoc nggak ada di versi ini'; return openSheet(sheet()); }
    const keep = window.onDocPicked;
    let answered = false;
    window.onDocPicked = (json) => {
      answered = true;
      window.onDocPicked = keep;
      let f = null;
      try { f = JSON.parse(json); } catch (e) { f = null; }
      UI.diag.file = f && !f.cancel && f.u ? f : null;
      UI.diag.last = !f ? 'jawabannya nggak kebaca'
        : f.cancel ? 'dibatalin (nggak ada yang dipilih)'
          : `${f.k ? 'oke, DISALIN ke aplikasi' : 'oke, tapi CUMA LINK (kegedean / nggak kebaca)'} — ${f.n || '?'} · ${f.m || 'tanpa tipe'}${f.size ? ' · ' + Math.round(f.size / 1024) + ' KB' : ''}`;
      openSheet(sheet());
    };
    setTimeout(() => { if (!answered) { window.onDocPicked = keep; UI.diag.last = 'pemilih file nggak jawab dalam 2 menit'; } }, 120000);
    UI.diag.last = 'nunggu kamu milih file…';
    closeSheet();
    try { BRIDGE.aioPickDoc(); } catch (e) { window.onDocPicked = keep; UI.diag.last = 'pemilih file nggak kebuka: ' + (e && e.message ? e.message : e); openSheet(sheet()); }
  };

  /** Opens the copy the test just made, which is the one step a phone alone can prove. */
  ACT.diagOpenFile = () => {
    const f = UI.diag && UI.diag.file;
    if (!f) return;
    if (!has('aioOpenDoc')) { UI.diag.last = 'aioOpenDoc nggak ada di versi ini'; return openSheet(sheet()); }
    UI.diag.last = (UI.diag.last || '') + (f.k ? ' · nyoba buka salinannya…' : ' · nyoba buka file aslinya…');
    closeSheet();
    try { BRIDGE.aioOpenDoc(f.u, f.m || '', f.k || ''); } catch (e) { UI.diag.last = 'gagal buka: ' + (e && e.message ? e.message : e); openSheet(sheet()); }
  };

  /* A row at the bottom of Lainnya, under the other settings. */
  const more = VIEWS.more;
  VIEWS.more = (v) => more(v) + `<div class="card" style="margin-bottom:28px">
    <button class="navrow" data-act="diagOpen"><span class="ico">🩺</span><span class="grow"><b>Info & tes</b><small>Versi ${esc(ver())} · cek lampiran file & notifikasi</small></span><span class="chev">›</span></button></div>`;
})();
