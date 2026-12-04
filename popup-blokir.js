/* ============================================================================
   POP UP AKUN DIBLOKIR — Portal Siswa
   Dipanggil dari Auth.login() saat siswa berhasil masuk tetapi akunnya sedang diblokir guru.
   Menampilkan peringatan + ALASAN dari guru. Siswa yang diblokir TIDAK boleh masuk ke dashboard.
   Dua mode:
     - MODE LOGIN (opsi { login: true, nama }): dipanggil dari Auth.login() saat server menolak login akun
       yang diblokir. Pop up tampil di halaman login; "Kembali"/Esc cukup menutup pop up (tetap di halaman login).
     - MODE SESI (bawaan): akun baru diblokir guru saat siswa sedang di portal. "Kembali"/Esc = keluar dari
       akun & kembali ke halaman login; dashboard di belakangnya disembunyikan.
   Pop up tidak bisa ditutup dengan klik di luar kartu.
   Server tetap menolak ujian untuk akun diblokir; modul ini memastikan tampilannya juga terkunci.
   ============================================================================ */
'use strict';
const PopupBlokir = (function () {
  let el = null;
  // Ikon blokir (lingkaran + garis coret) digambar bertahap oleh CSS (blokir-bahaya.css).
  const IKON_BLOKIR = '<svg class="pb-ban" viewBox="0 0 120 120" focusable="false">' +
    '<defs><linearGradient id="pbb-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#ffeec4"/><stop offset="1" stop-color="#f3d58a"/></linearGradient></defs>' +
    '<circle class="pb-ban-ring" cx="60" cy="60" r="38"/><line class="pb-ban-garis" x1="33" y1="33" x2="87" y2="87"/></svg>';
  // Ikon jam pasir (blokir "terlalu cepat"): dua ruang kaca emas, pasir mengalir, dibalik pelan secara berkala.
  const IKON_CEPAT = '<svg class="pb-jam" viewBox="0 0 120 120" focusable="false">' +
    '<defs><linearGradient id="pbc-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#f6e2ad"/><stop offset="1" stop-color="#d7b068"/></linearGradient></defs>' +
    '<g class="pb-jam-badan"><path class="pb-jam-kaca" d="M36 26h48M36 94h48M40 26c0 20 20 26 20 34s-20 14-20 34M80 26c0 20-20 26-20 34s20 14 20 34"/>' +
    '<path class="pb-jam-pasir-atas" d="M46 31h28c-2 11-10 15-14 21-4-6-12-10-14-21z"/><path class="pb-jam-pasir-bawah" d="M46 90c2-9 8-13 14-13s12 4 14 13z"/><line class="pb-jam-aliran" x1="60" y1="55" x2="60" y2="80"/></g></svg>';
  // Ikon kalender dengan tanda silang (blokir "belum mengikuti ujian"), digambar SVG agar tidak bergantung pada pustaka ikon.
  const IKON_IKUT = '<svg class="pb-kal" viewBox="0 0 120 120" focusable="false">' +
    '<defs><linearGradient id="pbi-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#f6e2ad"/><stop offset="1" stop-color="#d7b068"/></linearGradient></defs>' +
    '<rect class="pb-kal-badan" x="26" y="32" width="68" height="62" rx="9"/><path class="pb-kal-garis" d="M26 52h68M44 24v14M76 24v14"/>' +
    '<path class="pb-kal-silang" d="M50 66l20 20M70 66L50 86"/></svg>';
  let modeLogin = false; // true = ditampilkan di halaman login (belum punya sesi)
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Alasan untuk SISWA: buang lama pengerjaan & batas minimal waktu (data blokir versi lama masih memuatnya).
  function bersih(alasan) {
    return String(alasan == null ? '' : alasan)
      .replace(/\s*\([^()]*(batas\s+minimal|selesai\s+dalam)[^()]*\)/gi, '')
      .replace(/\s*[;,]?\s*batas\s+minimal[^.;)]*/gi, '')
      .replace(/\s+$/, '');
  }
  // Blokir otomatis karena mengumpulkan jawaban terlalu cepat -> pop up bertema tersendiri (safir & emas),
  // berbeda dari blokir oleh guru / pelanggaran (rubi & emas).
  // Blokir karena belum mengikuti ujian (blokir massal / jendela Belum Mengerjakan) -> tema ungu & emas tersendiri.
  const jenisIkut = (b) => !!(b && (b.jenis === 'tidak_ikut' || String(b.alasan || '').trim() === 'Belum pernah mengikuti ujian'));
  const jenisCepat = (b) => !!(b && (b.jenis === 'cepat' || /^\s*Terdeteksi mengerjakan soal tidak serius/i.test(String(b.alasan || ''))));

  function tutup() {
    if (!el) return;
    const e = el; el = null;
    document.removeEventListener('keydown', onKey, true);
    document.documentElement.classList.remove('pb-terkunci');
    e.classList.add('pb-tutup');
    setTimeout(() => e.remove(), 240);
  }
  // Siswa diblokir -> keluar dari akun dan kembali ke halaman login (tidak pernah ke dashboard).
  async function kembaliKeLogin() {
    if (modeLogin) { tutup(); fokusKolomLogin(); return; } // di halaman login: cukup tutup pop up
    // Pop up & kunci dashboard dibiarkan sampai logout benar-benar jalan (halaman dimuat ulang ke login).
    try { await Auth.logout(); }
    catch (e) { try { sessionStorage.removeItem('cbt_user'); } catch (x) { /* abaikan */ } location.reload(); }
  }
  function fokusKolomLogin() {
    setTimeout(() => { const u = document.getElementById('login-username'); if (u) { try { u.focus({ preventScroll: true }); u.select(); } catch (e) { /* abaikan */ } } }, 260);
  }
  function onKey(ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); kembaliKeLogin(); } }

  function tampil(b, opsi) {
    if (!b || !b.aktif) return;
    if (el) el.remove();
    modeLogin = !!(opsi && opsi.login);
    const cepat = jenisCepat(b) && !jenisIkut(b);
    const ikut = !cepat && jenisIkut(b);
    const alasan = bersih(b.alasan).trim();
    const nama = String((opsi && opsi.nama) || (typeof state !== 'undefined' && state.user && state.user.nama) || '').trim();
    const tSejak = b.sejak ? new Date(b.sejak) : null;
    const sejak = (tSejak && !isNaN(tSejak.getTime()))
      ? tSejak.toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':')
      : '';
    el = document.createElement('div');
    el.className = 'pb-backdrop' + (cepat ? ' pb-cepat' : ikut ? ' pb-ikut' : '');
    el.innerHTML =
      '<div class="pb-card" role="alertdialog" aria-modal="true" aria-labelledby="pb-judul" aria-describedby="pb-pesan">' +
        '<div class="pb-partikel" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
        '<span class="pb-sudut s1" aria-hidden="true"></span><span class="pb-sudut s2" aria-hidden="true"></span><span class="pb-sudut s3" aria-hidden="true"></span><span class="pb-sudut s4" aria-hidden="true"></span>' +
        '<div class="pb-ikon" aria-hidden="true">' + (cepat ? IKON_CEPAT : ikut ? IKON_IKUT : IKON_BLOKIR) + '</div>' +
        '<span class="pb-lencana">' + (cepat ? 'Pemberitahuan Sistem' : ikut ? 'Pemberitahuan Ujian' : 'Pemberitahuan') + '</span>' +
        '<h2 class="pb-judul" id="pb-judul">' + (cepat ? 'Pengerjaan Tidak Wajar' : ikut ? 'Belum Mengikuti Ujian' : 'Akun Anda Diblokir') + '</h2>' +
        (ikut
          ? '<p class="pb-pesan" id="pb-pesan">' + (nama ? 'Akun <strong>' + esc(nama) + '</strong>' : 'Akun ini') + ' diblokir karena belum mengikuti ujian yang telah dijadwalkan. Silakan hubungi guru untuk mengatur jadwal ujian dan membuka blokir.</p>'
          : cepat
          ? '<p class="pb-pesan" id="pb-pesan">' + (nama ? 'Akun <strong>' + esc(nama) + '</strong>' : 'Akun ini') + ' diblokir otomatis karena sistem mendeteksi jawaban dikumpulkan terlalu cepat dan terindikasi dikerjakan tanpa membaca soal dengan teliti. Silakan hubungi guru untuk membuka blokir.</p>'
          : '<p class="pb-pesan" id="pb-pesan">' + (nama ? 'Akun <strong>' + esc(nama) + '</strong>' : 'Akun ini') + ' sedang diblokir oleh guru ' + (modeLogin ? 'sehingga belum dapat masuk.' : 'sehingga belum dapat mengikuti ujian.') + ' Silakan hubungi guru untuk membuka blokir.</p>') +
        '<div class="pb-garis" aria-hidden="true"><i class="fa-solid fa-diamond"></i></div>' +
        '<div class="pb-alasan"><small>' + (cepat ? 'Keterangan Sistem' : ikut ? 'Keterangan dari Guru' : 'Alasan dari guru') + '</small><p>' + (alasan ? esc(alasan) : (cepat ? 'Terdeteksi mengerjakan soal tidak serius atau asal jawab.' : ikut ? 'Belum mengikuti ujian yang diwajibkan.' : 'Guru tidak mencantumkan alasan.')) + '</p>' +
          (sejak ? '<div class="pb-meta"><i class="fa-solid fa-' + (cepat ? 'hourglass-half' : ikut ? 'calendar-xmark' : 'clock') + '" aria-hidden="true"></i> ' + (cepat ? 'Diblokir otomatis sejak ' : 'Diblokir sejak ') + esc(sejak) + '</div>' : '') + '</div>' +
        '<div class="pb-aksi">' +
          '<button type="button" class="pb-kembali">' + (modeLogin ? 'Mengerti' : 'Kembali') + '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    if (!modeLogin) document.documentElement.classList.add('pb-terkunci'); // mode sesi: sembunyikan dashboard di belakang pop up
    el.querySelector('.pb-kembali').addEventListener('click', kembaliKeLogin);
    document.addEventListener('keydown', onKey, true);
    setTimeout(() => { const t = el && el.querySelector('.pb-kembali'); if (t) t.focus({ preventScroll: true }); }, 60);
  }
  return { tampil, tutup, kembaliKeLogin, bersih, jenisCepat, jenisIkut };
})();
