/* ============================================================================
   NONAKTIFKAN APLIKASI SEMENTARA (Pengaturan > Pemeliharaan Aplikasi)
   Saklar untuk guru. Saat AKTIF:
     - semua siswa tidak bisa login (guru tetap bisa masuk & mengatur),
     - siswa yang sedang di portal diminta keluar lewat pop up mewah,
     - siswa yang SEDANG mengerjakan ujian tidak diputus (jawaban aman); pop up muncul setelah ujiannya selesai.
   Penegakan ada di server (Code.gs: statusAplikasi_, actionLogin_, actionPing_, actionCekToken_)
   dan di Mode Lokal (app.js). Modul ini menggambar pop up + panel pengaturan guru. Dimuat SETELAH app.js.
   Gaya disuntik dari JS (bukan berkas CSS) supaya cache browser lama tidak membuat pop up tampil tanpa gaya.
   ============================================================================ */
'use strict';
const NonaktifApp = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const PESAN = 'Mohon maaf atas ketidaknyamanannya. Saat ini aplikasi sedang dinonaktifkan sementara untuk keperluan pembaruan sistem.';
  const PESAN_LANJUT = 'Silakan mencoba kembali beberapa saat lagi.';
  const BATAS_CATATAN = 300;
  let el = null, modeSesi = false, pantau = 0, sibukCek = false;
  let statusGuru = { nonaktif: false, catatan: '' }, sibukSimpan = false;

  // ---------------------------------------------------------------- gaya
  function gaya() {
    if ($('na-style')) return;
    const st = document.createElement('style'); st.id = 'na-style';
    st.textContent = `
      html.na-terkunci, html.na-terkunci body { overflow: hidden; }
      .na-backdrop { position: fixed; inset: 0; z-index: 31000; display: flex; align-items: center; justify-content: center; padding: 1.1rem; overflow-y: auto;
        background: radial-gradient(120% 90% at 50% 0%, rgba(20, 34, 66, .78), rgba(6, 8, 20, .93)); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
        animation: na-fade .35s ease-out both; }
      .na-card { position: relative; width: min(460px, 100%); margin: auto; text-align: center; color: #f6efe1; padding: 2.5rem 1.7rem 1.6rem; border-radius: 26px; overflow: hidden;
        background: radial-gradient(130% 60% at 50% 0%, rgba(214, 170, 82, .17), transparent 60%), linear-gradient(165deg, #14213d 0%, #0f1830 55%, #0a1022 100%);
        border: 1px solid rgba(226, 190, 112, .58);
        box-shadow: 0 0 0 5px rgba(226, 190, 112, .08), 0 34px 80px rgba(0, 0, 0, .65), inset 0 1px 0 rgba(255, 238, 200, .2);
        animation: na-naik .55s cubic-bezier(.2, .9, .3, 1.15) both; }
      .na-card::before { content: ""; position: absolute; inset: 8px; border-radius: 19px; pointer-events: none; border: 1px solid rgba(226, 190, 112, .24); }
      .na-card::after { content: ""; position: absolute; top: 0; left: -60%; width: 40%; height: 100%; pointer-events: none;
        background: linear-gradient(100deg, transparent, rgba(255, 236, 190, .1), transparent); transform: skewX(-18deg); animation: na-kilau 5.5s ease-in-out 1s infinite; }
      .na-sudut { position: absolute; width: 26px; height: 26px; pointer-events: none; border: 1.5px solid rgba(226, 190, 112, .7); }
      .na-sudut.a { top: 14px; left: 14px; border-right: 0; border-bottom: 0; border-top-left-radius: 8px; }
      .na-sudut.b { top: 14px; right: 14px; border-left: 0; border-bottom: 0; border-top-right-radius: 8px; }
      .na-sudut.c { bottom: 14px; left: 14px; border-right: 0; border-top: 0; border-bottom-left-radius: 8px; }
      .na-sudut.d { bottom: 14px; right: 14px; border-left: 0; border-top: 0; border-bottom-right-radius: 8px; }
      .na-ikon { position: relative; width: 104px; height: 104px; margin: 0 auto 1.2rem; display: grid; place-items: center; border-radius: 50%;
        background: radial-gradient(circle at 32% 28%, #fff1c9, #e2be70 48%, #b98a35 100%);
        box-shadow: 0 0 0 7px rgba(226, 190, 112, .14), 0 0 40px rgba(226, 190, 112, .4), inset 0 -5px 10px rgba(120, 78, 10, .35); animation: na-denyut 2.9s ease-in-out infinite; }
      .na-ikon svg { width: 70px; height: 70px; overflow: visible; }
      .na-gigi-besar { transform-origin: 40px 56px; animation: na-putar 9s linear infinite; }
      .na-gigi-kecil { transform-origin: 78px 28px; animation: na-putar 6s linear infinite reverse; }
      .na-gigi-besar path, .na-gigi-kecil path { fill: #14213d; }
      .na-gigi-besar circle, .na-gigi-kecil circle { fill: #e9c982; }
      .na-lencana { display: inline-block; margin-bottom: .6rem; padding: .24rem .9rem; border-radius: 999px; font: 600 .68rem/1.4 'Poppins', system-ui, sans-serif;
        letter-spacing: .24em; text-transform: uppercase; color: #f0cf8a; background: rgba(226, 190, 112, .1); border: 1px solid rgba(226, 190, 112, .42); }
      .na-judul { margin: 0 0 .6rem; font: 700 1.6rem/1.25 'Playfair Display', Georgia, 'Times New Roman', serif; letter-spacing: .01em;
        background: linear-gradient(180deg, #fff3d2, #e2be70 70%, #c99a45); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: #e2be70; }
      .na-pesan { margin: 0 auto; max-width: 36ch; font: 400 .94rem/1.7 'Poppins', system-ui, sans-serif; color: rgba(246, 239, 225, .88); }
      .na-pesan strong { color: #f6dc9c; font-weight: 600; }
      .na-garis { display: flex; align-items: center; gap: .7rem; margin: 1.2rem 0 1rem; color: #e2be70; font-size: .6rem; }
      .na-garis::before, .na-garis::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(226, 190, 112, .6)); }
      .na-garis::after { transform: scaleX(-1); }
      .na-catatan { padding: .9rem 1rem; border-radius: 14px; text-align: left; margin-bottom: 1rem; background: rgba(255, 255, 255, .05);
        border: 1px solid rgba(226, 190, 112, .28); border-left: 3px solid #e2be70; }
      .na-catatan small { display: block; margin-bottom: .25rem; font: 600 .66rem/1.4 'Poppins', system-ui, sans-serif; letter-spacing: .16em; text-transform: uppercase; color: #e2be70; }
      .na-catatan p { margin: 0; max-height: 26vh; overflow-y: auto; font: 500 .93rem/1.55 'Poppins', system-ui, sans-serif; color: #fff7e6; overflow-wrap: anywhere; white-space: pre-wrap; }
      .na-proses { position: relative; height: 5px; margin: 0 auto; max-width: 260px; border-radius: 999px; overflow: hidden; background: rgba(226, 190, 112, .16); }
      .na-proses::before { content: ""; position: absolute; top: 0; bottom: 0; width: 42%; border-radius: 999px;
        background: linear-gradient(90deg, transparent, #f6dc9c, #d3a64f, transparent); animation: na-geser 1.9s ease-in-out infinite; }
      .na-ket { margin: .7rem 0 0; font: 400 .74rem/1.5 'Poppins', system-ui, sans-serif; letter-spacing: .04em; color: rgba(246, 239, 225, .6); min-height: 1.1em; }
      .na-aksi { display: flex; gap: .7rem; margin-top: 1.3rem; }
      .na-aksi button { flex: 1; min-height: 46px; padding: .7rem 1rem; border-radius: 999px; cursor: pointer; font: 600 .92rem/1 'Poppins', system-ui, sans-serif;
        letter-spacing: .03em; transition: transform .15s, box-shadow .2s, filter .2s, background .2s; }
      .na-aksi button:active { transform: scale(.97); }
      .na-aksi button:disabled { opacity: .6; cursor: progress; }
      .na-aksi .na-cek { color: #f0cf8a; background: transparent; border: 1px solid rgba(226, 190, 112, .6); }
      .na-aksi .na-cek:hover:not(:disabled) { background: rgba(226, 190, 112, .12); box-shadow: 0 0 0 4px rgba(226, 190, 112, .1); }
      .na-aksi .na-ok { color: #14213d; border: 1px solid #e2be70; background: linear-gradient(180deg, #f6dc9c, #d3a64f); box-shadow: 0 8px 20px rgba(201, 154, 69, .35); }
      .na-aksi .na-ok:hover { filter: brightness(1.07); box-shadow: 0 10px 26px rgba(201, 154, 69, .5); }
      .na-aksi button:focus-visible { outline: 2px solid #fff1c9; outline-offset: 3px; }
      .na-tutup { animation: na-fade .25s ease-in reverse both; }
      @keyframes na-fade { from { opacity: 0; } to { opacity: 1; } }
      @keyframes na-naik { from { opacity: 0; transform: translateY(28px) scale(.94); } to { opacity: 1; transform: none; } }
      @keyframes na-putar { to { transform: rotate(360deg); } }
      @keyframes na-geser { 0% { left: -45%; } 100% { left: 105%; } }
      @keyframes na-kilau { 0%, 60% { left: -60%; } 100% { left: 130%; } }
      @keyframes na-denyut { 0%, 100% { box-shadow: 0 0 0 7px rgba(226, 190, 112, .14), 0 0 40px rgba(226, 190, 112, .4), inset 0 -5px 10px rgba(120, 78, 10, .35); }
        50% { box-shadow: 0 0 0 12px rgba(226, 190, 112, .06), 0 0 56px rgba(226, 190, 112, .58), inset 0 -5px 10px rgba(120, 78, 10, .35); } }
      @media (max-width: 420px) { .na-card { padding: 2.1rem 1.15rem 1.3rem; } .na-judul { font-size: 1.38rem; } .na-aksi { flex-direction: column-reverse; } .na-ikon { width: 92px; height: 92px; } }
      @media (prefers-reduced-motion: reduce) { .na-backdrop, .na-card, .na-ikon, .na-card::after, .na-gigi-besar, .na-gigi-kecil, .na-proses::before { animation: none !important; } }

      /* ---------- panel pengaturan guru ---------- */
      .na-panel .na-status { display: flex; align-items: center; gap: .8rem; flex-wrap: wrap; margin: .2rem 0 1rem; padding: .85rem 1rem; border-radius: 14px;
        background: color-mix(in srgb, var(--c-primary, #1d4577) 6%, #fff); border: 1px solid color-mix(in srgb, var(--c-primary, #1d4577) 18%, transparent); }
      .na-panel .na-status.nonaktif { background: #fff6e6; border-color: #e2be70; }
      .na-lencana-status { display: inline-flex; align-items: center; gap: .45rem; padding: .28rem .8rem; border-radius: 999px; font-weight: 700; font-size: .8rem; letter-spacing: .04em; }
      .na-lencana-status.hidup { color: #14663a; background: #e3f6ea; border: 1px solid #9bd8b2; }
      .na-lencana-status.mati { color: #7a4a00; background: #fde9bd; border: 1px solid #e2be70; }
      .na-panel .na-status span.na-ket-status { font-size: .88rem; opacity: .85; }
      .na-panel textarea { width: 100%; min-height: 76px; resize: vertical; }
      .na-hitung { display: block; text-align: right; font-size: .75rem; opacity: .65; margin-top: .25rem; }
      .na-panel .na-catatan-info { margin: .6rem 0 0; font-size: .82rem; opacity: .8; }
      .na-panel .na-tombol { display: flex; gap: .7rem; flex-wrap: wrap; margin-top: 1rem; }
      .na-btn-mati { color: #fff7de; border: 1px solid #c9a24a; background: linear-gradient(135deg, #0f2a52, #1d4577); box-shadow: 0 6px 16px -6px rgba(15, 42, 82, .6); }
      .na-btn-mati:hover { filter: brightness(1.12); }
      .na-btn-hidup { color: #14213d; border: 1px solid #c9a24a; background: linear-gradient(180deg, #f6dc9c, #d3a64f); }
    `;
    document.head.appendChild(st);
  }

  // ---------------------------------------------------------------- ikon (dua roda gigi, bentuk dihitung)
  function jalurGigi(cx, cy, rDalam, rLuar, n) {
    const langkah = (Math.PI * 2) / n, d = [];
    for (let i = 0; i < n; i++) {
      const a = i * langkah;
      [[rDalam, -0.30], [rLuar, -0.17], [rLuar, 0.17], [rDalam, 0.30]].forEach(([r, k]) => {
        d.push((d.length ? 'L' : 'M') + (cx + r * Math.cos(a + k * langkah)).toFixed(2) + ' ' + (cy + r * Math.sin(a + k * langkah)).toFixed(2));
      });
    }
    return d.join('') + 'Z';
  }
  const IKON = '<svg viewBox="0 0 100 100" focusable="false" aria-hidden="true">' +
    '<g class="na-gigi-besar"><path d="' + jalurGigi(40, 56, 24, 31, 10) + '"/><circle cx="40" cy="56" r="10"/></g>' +
    '<g class="na-gigi-kecil"><path d="' + jalurGigi(76, 26, 13, 18, 8) + '"/><circle cx="76" cy="26" r="6"/></g></svg>';

  // ---------------------------------------------------------------- pop up
  function onKey(e) {
    if (!el) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); aksiUtama(); return; }
    if (e.key === 'Tab') { // fokus terkunci di dalam kartu
      const t = [...el.querySelectorAll('button:not(:disabled)')]; if (!t.length) return;
      const i = t.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); t[t.length - 1].focus(); }
      else if (!e.shiftKey && (i === t.length - 1)) { e.preventDefault(); t[0].focus(); }
    }
  }

  function tutup() {
    clearInterval(pantau); pantau = 0;
    if (!el) return;
    const e = el; el = null;
    document.removeEventListener('keydown', onKey, true);
    document.documentElement.classList.remove('na-terkunci');
    e.classList.add('na-tutup');
    setTimeout(() => e.remove(), 240);
  }

  // Tombol utama: mode sesi -> keluar dari akun & kembali ke halaman login; mode login -> cukup tutup.
  async function aksiUtama() {
    if (!modeSesi) { tutup(); const u = $('login-username'); if (u) { try { u.focus(); } catch (e) { /* abaikan */ } } return; }
    const tbl = el && el.querySelector('.na-ok'); if (tbl) { tbl.disabled = true; tbl.textContent = 'Keluar...'; }
    try { await Auth.logout(); }
    catch (e) { try { sessionStorage.removeItem('cbt_user'); } catch (x) { /* abaikan */ } location.reload(); }
  }

  // Cek ulang status ke server. Bila aplikasi sudah dibuka kembali: pop up tutup dan siswa dipersilakan login.
  async function cekLagi(diam) {
    if (sibukCek || !el) return;
    sibukCek = true;
    const tbl = el.querySelector('.na-cek'), ket = el.querySelector('.na-ket');
    if (!diam && tbl) { tbl.disabled = true; tbl.textContent = 'Memeriksa...'; }
    try {
      const res = await api('getStatusAplikasi', {});
      if (!el) return;
      if (res && res.ok && !res.nonaktif) {
        const dariSesi = modeSesi;
        tutup();
        toast(dariSesi ? 'Aplikasi telah aktif kembali. Anda dapat melanjutkan.' : 'Aplikasi telah aktif kembali. Silakan masuk.', 'success');
        return;
      }
      if (ket && !diam) ket.textContent = 'Layanan masih dinonaktifkan. Terakhir diperiksa pukul ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '.';
    } catch (e) { /* abaikan, coba lagi pada pemeriksaan berikutnya */ }
    finally {
      sibukCek = false;
      const t2 = el && el.querySelector('.na-cek'); if (t2) { t2.disabled = false; t2.innerHTML = '<i class="fa-solid fa-rotate"></i> Periksa Kembali'; }
    }
  }

  // opsi: { catatan, sesi, pratinjau }
  function tampil(opsi) {
    opsi = opsi || {};
    gaya();
    if (el) return; // sudah tampil: jangan ditumpuk
    modeSesi = !!opsi.sesi;
    const catatan = String(opsi.catatan || '').trim();
    const pratinjau = !!opsi.pratinjau;
    el = document.createElement('div');
    el.className = 'na-backdrop';
    el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'na-judul'); el.setAttribute('aria-describedby', 'na-pesan');
    el.innerHTML =
      '<div class="na-card">' +
        '<i class="na-sudut a"></i><i class="na-sudut b"></i><i class="na-sudut c"></i><i class="na-sudut d"></i>' +
        '<div class="na-ikon">' + IKON + '</div>' +
        '<span class="na-lencana">Pemeliharaan Sistem</span>' +
        '<h2 class="na-judul" id="na-judul">Layanan Dinonaktifkan Sementara</h2>' +
        '<p class="na-pesan" id="na-pesan">' + esc(PESAN) + ' ' + esc(PESAN_LANJUT) + '</p>' +
        '<div class="na-garis"><i class="fa-solid fa-diamond"></i></div>' +
        (catatan ? '<div class="na-catatan"><small>Informasi Tambahan</small><p>' + esc(catatan) + '</p></div>' : '') +
        '<div class="na-proses" aria-hidden="true"></div>' +
        '<p class="na-ket">' + (pratinjau ? 'Ini hanya pratinjau. Siswa belum terpengaruh.' : (modeSesi ? 'Anda akan dikembalikan ke halaman login.' : 'Terima kasih atas pengertian dan kesabaran Anda.')) + '</p>' +
        '<div class="na-aksi">' +
          (pratinjau ? '' : '<button type="button" class="na-cek"><i class="fa-solid fa-rotate"></i> Periksa Kembali</button>') +
          '<button type="button" class="na-ok">' + (pratinjau ? 'Tutup Pratinjau' : (modeSesi ? 'Keluar' : 'Mengerti')) + '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    document.documentElement.classList.add('na-terkunci');
    document.addEventListener('keydown', onKey, true);
    // Klik di luar kartu tidak menutup pop up (siswa harus memilih tombolnya).
    el.querySelector('.na-ok').addEventListener('click', () => { if (pratinjau) tutup(); else aksiUtama(); });
    const bc = el.querySelector('.na-cek'); if (bc) bc.addEventListener('click', () => cekLagi(false));
    try { el.querySelector('.na-ok').focus(); } catch (e) { /* abaikan */ }
    // Periksa otomatis tiap 30 detik; pop up tutup sendiri begitu aplikasi dibuka kembali.
    if (!pratinjau) pantau = setInterval(() => cekLagi(true), 30000);
  }

  // ---------------------------------------------------------------- panel pengaturan guru
  function gambarPanel() {
    const st = $('na-status'), btn = $('na-btn-saklar'), tx = $('na-catatan');
    if (!st || !btn) return;
    const mati = !!statusGuru.nonaktif;
    st.classList.toggle('nonaktif', mati);
    st.innerHTML = mati
      ? '<span class="na-lencana-status mati"><i class="fa-solid fa-screwdriver-wrench"></i> Dinonaktifkan</span><span class="na-ket-status">Siswa <b>tidak bisa login</b>. Hanya guru yang dapat masuk.</span>'
      : '<span class="na-lencana-status hidup"><i class="fa-solid fa-circle-check"></i> Aktif</span><span class="na-ket-status">Aplikasi berjalan normal; siswa bisa login seperti biasa.</span>';
    btn.className = mati ? 'na-btn-hidup' : 'na-btn-mati';
    btn.innerHTML = mati ? '<i class="fa-solid fa-power-off"></i> Aktifkan Kembali Aplikasi' : '<i class="fa-solid fa-screwdriver-wrench"></i> Nonaktifkan Aplikasi Sementara';
    btn.disabled = sibukSimpan;
    if (tx && document.activeElement !== tx) tx.value = statusGuru.catatan || '';
    hitung();
  }
  function hitung() {
    const tx = $('na-catatan'), h = $('na-hitung'); if (!tx || !h) return;
    h.textContent = tx.value.length + ' / ' + BATAS_CATATAN;
  }

  async function muatPanel() {
    gaya();
    const res = await api('getStatusAplikasi', {});
    if (res && res.ok) statusGuru = { nonaktif: !!res.nonaktif, catatan: String(res.catatan || '') };
    gambarPanel();
  }

  async function simpan(nonaktif) {
    if (sibukSimpan) return;
    const tx = $('na-catatan');
    const catatan = tx ? tx.value.replace(/\s+/g, ' ').trim().slice(0, BATAS_CATATAN) : '';
    sibukSimpan = true; gambarPanel();
    try {
      const res = await api('simpanStatusAplikasi', { nonaktif, catatan });
      if (res && res.ok) {
        statusGuru = { nonaktif: !!res.nonaktif, catatan: String(res.catatan || '') };
        toast(res.nonaktif ? 'Aplikasi dinonaktifkan sementara. Siswa tidak bisa login.' : 'Aplikasi diaktifkan kembali. Siswa bisa login.', 'success');
      } else {
        toast('Gagal menyimpan pengaturan: ' + ((res && res.error) || 'tidak diketahui'), 'error');
      }
    } finally { sibukSimpan = false; gambarPanel(); }
  }

  async function ubahSaklar() {
    if (sibukSimpan) return;
    if (!statusGuru.nonaktif) {
      const ya = await Dialog.konfirmasi({
        judul: 'Nonaktifkan Aplikasi?', tipe: 'warning', ikon: 'fa-screwdriver-wrench',
        pesan: 'Semua siswa **tidak akan bisa login** dan siswa yang sedang di portal akan diminta keluar. Siswa yang sedang mengerjakan ujian tidak diputus, tetapi akan diminta keluar setelah selesai.\n\nGuru tetap bisa login dan mengaktifkan kembali kapan saja.',
        teksYa: 'Ya, Nonaktifkan', teksBatal: 'Batal'
      });
      if (!ya) return;
      await simpan(true);
    } else {
      await simpan(false);
    }
  }

  function pratinjau() { const tx = $('na-catatan'); tampil({ pratinjau: true, catatan: tx ? tx.value : '' }); }

  // Panel tidak ada di HTML lama -> dipasang sendiri (aman bila index.html belum diganti), tapi index.html baru sudah memuatnya.
  function pasangEvent() {
    const btn = $('na-btn-saklar'), tx = $('na-catatan'), pv = $('na-btn-pratinjau');
    if (btn && !btn.dataset.na) { btn.dataset.na = '1'; btn.addEventListener('click', ubahSaklar); }
    if (tx && !tx.dataset.na) { tx.dataset.na = '1'; tx.maxLength = BATAS_CATATAN; tx.addEventListener('input', hitung); }
    if (pv && !pv.dataset.na) { pv.dataset.na = '1'; pv.addEventListener('click', pratinjau); }
  }
  document.addEventListener('DOMContentLoaded', () => { gaya(); pasangEvent(); });
  if (document.readyState !== 'loading') { gaya(); pasangEvent(); }

  return { tampil, tutup, muatPanel, ubahSaklar, pratinjau };
})();
