/* ============================================================================
   NOTIFIKASI MEWAH (v43z184)
   Mengganti SEMUA tulisan kecil di pojok kanan atas (toast hijau / merah / biru) dengan pop up kartu emas di tengah layar.
   Cara kerja (tanpa mengubah app.js dan modul lain):
   - window.toast(pesan, jenis) dibungkus. jenis: 'success' | 'error' | 'info' | 'warn' (atau kosong = info).
   - Pesan progres ("Menyimpan...", tanpa jenis) dan hasil proses yang sedang tampil di Pop Up Proses (proses-mewah.js)
     tetap ditangani Pop Up Proses; pop up proses tidak ditimpa.
   - Success / info tutup otomatis (batang waktu emas, berhenti saat disorot); error / warn menunggu tombol OK.
   - Beberapa pesan berurutan diantrekan, tidak saling menimpa. Esc / klik di luar kartu / tombol OK menutup.
   Dimuat SESUDAH proses-mewah.js. Dapat dipanggil manual: Notif.tampil({ jenis, pesan, judul }).
   ============================================================================ */
(function () {
  'use strict';
  if (window.Notif) return;

  const IKON = {
    sukses: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9 21l8 8 15-17"/></svg>',
    gagal: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M11 11l18 18M29 11L11 29"/></svg>',
    info: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="10.5" r="3"/><path d="M20 18v14"/></svg>',
    warn: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 8v15"/><path d="M20 31.5v.2"/></svg>',
  };
  const TEMA = {
    sukses: { kelas: '', lencana: 'Selesai', judul: 'Berhasil', manual: false },
    gagal: { kelas: 'nf-gagal', lencana: 'Gagal', judul: 'Terjadi Kendala', manual: true },
    info: { kelas: 'nf-info', lencana: 'Informasi', judul: 'Informasi', manual: false },
    warn: { kelas: 'nf-warn', lencana: 'Perhatian', judul: 'Perhatian', manual: true },
  };
  const bersih = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const petaJenis = (j) => (j === 'success' || j === 'sukses' ? 'sukses' : j === 'error' || j === 'gagal' ? 'gagal' : j === 'warn' || j === 'warning' ? 'warn' : 'info');

  let antre = [];
  let tampilNow = null; // { el, item, tutupTimer }
  let jedaAntre = false;

  function durasi(item) {
    const n = item.pesan.length;
    return item.jenis === 'sukses' ? 2200 + Math.min(2800, n * 28) : 3200 + Math.min(4000, n * 32);
  }

  function bangun(item) {
    const t = TEMA[item.jenis];
    const el = document.createElement('div');
    el.className = 'nf-latar';
    el.innerHTML =
      '<div class="nf-kartu ' + t.kelas + (t.manual ? ' nf-manual' : '') + '" role="alertdialog" aria-modal="true" aria-live="assertive">' +
        '<span class="nf-sudut s1"></span><span class="nf-sudut s2"></span><span class="nf-sudut s3"></span><span class="nf-sudut s4"></span>' +
        '<div class="nf-medali" aria-hidden="true">' + IKON[item.jenis] + '</div>' +
        '<span class="nf-lencana"></span>' +
        '<h2 class="nf-judul"></h2>' +
        '<p class="nf-pesan"></p>' +
        '<div class="nf-garis" aria-hidden="true"><i></i></div>' +
        '<div class="nf-aksi"><button type="button" class="nf-ok">' + (t.manual ? 'Mengerti' : 'OK') + '</button></div>' +
        (t.manual ? '' : '<div class="nf-waktu" aria-hidden="true"><i></i></div>') +
      '</div>';
    el.querySelector('.nf-lencana').textContent = t.lencana;
    el.querySelector('.nf-judul').textContent = item.judul || t.judul;
    el.querySelector('.nf-pesan').textContent = item.pesan;
    el.querySelector('.nf-ok').addEventListener('click', () => tutup());
    el.addEventListener('mousedown', (e) => { if (e.target === el) tutup(); });
    const bar = el.querySelector('.nf-waktu i');
    if (bar) {
      el.querySelector('.nf-kartu').style.setProperty('--nf-dur', durasi(item) + 'ms');
      bar.addEventListener('animationend', () => tutup());
    }
    return el;
  }

  function onKey(ev) {
    if (!tampilNow) return;
    if (ev.key === 'Escape' || ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); tutup(); }
  }

  function tayang() {
    if (tampilNow || jedaAntre || !antre.length || !document.body) return;
    const item = antre.shift();
    const el = bangun(item);
    document.body.appendChild(el);
    tampilNow = { el, item };
    document.addEventListener('keydown', onKey, true);
    if (TEMA[item.jenis].manual) setTimeout(() => { const b = el.querySelector('.nf-ok'); if (b && tampilNow && tampilNow.el === el) b.focus({ preventScroll: true }); }, 120);
  }

  function tutup() {
    const cur = tampilNow; if (!cur) return;
    tampilNow = null;
    document.removeEventListener('keydown', onKey, true);
    cur.el.classList.add('nf-keluar');
    jedaAntre = true;
    setTimeout(() => { cur.el.remove(); jedaAntre = false; tayang(); }, 230);
  }

  function tampil(opsi) {
    opsi = opsi || {};
    const item = { jenis: petaJenis(opsi.jenis), pesan: bersih(opsi.pesan), judul: opsi.judul || '' };
    if (!item.pesan) return;
    const sama = (x) => x && x.jenis === item.jenis && x.pesan === item.pesan;
    if ((tampilNow && sama(tampilNow.item)) || sama(antre[antre.length - 1])) return; // pesan kembar beruntun diabaikan
    antre.push(item);
    if (antre.length > 6) antre.shift();
    tayang();
  }

  // ---- bungkus toast (sesudah pembungkus milik proses-mewah.js) ----
  const toastSebelum = window.toast;
  if (typeof toastSebelum === 'function') {
    window.toast = function (pesan, jenis) {
      try {
        const teks = bersih(pesan);
        const P = window.Proses;
        const proses = P && P.aktif && P.aktif() ? P.saatIni() : null;
        const prosesKerja = !!(proses && proses.mode === 'kerja');
        // 1) pesan progres -> Pop Up Proses
        if (!jenis && /\.\.\.|…/.test(teks)) return toastSebelum.apply(this, arguments);
        // 2) hasil untuk Pop Up Proses yang sedang tampil -> ubah pop up itu menjadi Selesai / Gagal
        if (prosesKerja && proses.el && (jenis === 'success' || jenis === 'error')) return toastSebelum.apply(this, arguments);
        // 3) proses cepat yang belum sempat tampil -> tutup diam-diam, tampilkan notifikasi mewah
        if (prosesKerja && !proses.el) { try { P.tutup(); } catch (e) { /* abaikan */ } }
        tampil({ jenis: jenis, pesan: teks });
        return;
      } catch (e) { /* bila gagal, pakai toast bawaan */ }
      return toastSebelum.apply(this, arguments);
    };
  }

  window.Notif = { tampil, tutup: () => tutup(), aktif: () => !!tampilNow };
})();
