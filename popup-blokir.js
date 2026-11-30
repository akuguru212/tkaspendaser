/* ============================================================================
   POP UP AKUN DIBLOKIR — Portal Siswa
   Dipanggil dari Auth.login() saat siswa berhasil masuk tetapi akunnya sedang diblokir guru.
   Menampilkan peringatan + ALASAN dari guru, dengan dua tombol:
     - "Kembali" : menutup pop up dan kembali ke portal (kolom token tetap terkunci, banner blokir tetap tampil).
     - "Keluar"  : keluar dari akun (Auth.logout).
   Server tetap menolak ujian untuk akun diblokir; modul ini hanya tampilan.
   ============================================================================ */
'use strict';
const PopupBlokir = (function () {
  let el = null;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function tutup() {
    if (!el) return;
    const e = el; el = null;
    document.removeEventListener('keydown', onKey, true);
    e.classList.add('pb-tutup');
    setTimeout(() => e.remove(), 240);
  }
  function onKey(ev) { if (ev.key === 'Escape') { ev.preventDefault(); tutup(); } }

  function tampil(b) {
    if (!b || !b.aktif) return;
    if (el) el.remove();
    const alasan = String(b.alasan || '').trim();
    const nama = String((typeof state !== 'undefined' && state.user && state.user.nama) || '').trim();
    const tSejak = b.sejak ? new Date(b.sejak) : null;
    const sejak = (tSejak && !isNaN(tSejak.getTime()))
      ? tSejak.toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':')
      : '';
    el = document.createElement('div');
    el.className = 'pb-backdrop';
    el.innerHTML =
      '<div class="pb-card" role="alertdialog" aria-modal="true" aria-labelledby="pb-judul" aria-describedby="pb-pesan">' +
        '<div class="pb-ikon" aria-hidden="true"><i class="fa-solid fa-user-lock"></i></div>' +
        '<span class="pb-lencana">Peringatan</span>' +
        '<h2 class="pb-judul" id="pb-judul">Akun Anda Diblokir</h2>' +
        '<p class="pb-pesan" id="pb-pesan">' + (nama ? 'Akun <strong>' + esc(nama) + '</strong>' : 'Akun ini') + ' sedang diblokir oleh guru sehingga belum dapat mengikuti ujian. Silakan hubungi guru untuk membuka blokir.</p>' +
        '<div class="pb-garis" aria-hidden="true"><i class="fa-solid fa-diamond"></i></div>' +
        '<div class="pb-alasan"><small>Alasan dari guru</small><p>' + (alasan ? esc(alasan) : 'Guru tidak mencantumkan alasan.') + '</p>' +
          (sejak ? '<div class="pb-meta"><i class="fa-solid fa-clock" aria-hidden="true"></i> Diblokir sejak ' + esc(sejak) + '</div>' : '') + '</div>' +
        '<div class="pb-aksi">' +
          '<button type="button" class="pb-kembali">Kembali</button>' +
          '<button type="button" class="pb-keluar">Keluar</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    el.querySelector('.pb-kembali').addEventListener('click', tutup);
    el.querySelector('.pb-keluar').addEventListener('click', () => {
      tutup();
      try { Auth.logout(); } catch (e) { location.reload(); }
    });
    document.addEventListener('keydown', onKey, true);
    setTimeout(() => { const t = el && el.querySelector('.pb-keluar'); if (t) t.focus({ preventScroll: true }); }, 60);
  }
  return { tampil, tutup };
})();
