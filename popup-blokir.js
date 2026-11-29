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
    el = document.createElement('div');
    el.className = 'pb-backdrop';
    el.innerHTML =
      '<div class="pb-card" role="alertdialog" aria-modal="true" aria-labelledby="pb-judul" aria-describedby="pb-pesan">' +
        '<div class="pb-ikon" aria-hidden="true"><i class="fa-solid fa-user-lock"></i></div>' +
        '<span class="pb-lencana">Peringatan</span>' +
        '<h2 class="pb-judul" id="pb-judul">Akun Anda Diblokir</h2>' +
        '<p class="pb-pesan" id="pb-pesan">Akun ini sedang diblokir oleh guru sehingga belum dapat mengikuti ujian. Silakan hubungi guru untuk membuka blokir.</p>' +
        '<div class="pb-garis" aria-hidden="true"><i class="fa-solid fa-diamond"></i></div>' +
        '<div class="pb-alasan"><small>Alasan dari guru</small><p>' + (alasan ? esc(alasan) : 'Guru tidak mencantumkan alasan.') + '</p></div>' +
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
    setTimeout(() => { const t = el && el.querySelector('.pb-keluar'); if (t) t.focus(); }, 60);
  }
  return { tampil, tutup };
})();
