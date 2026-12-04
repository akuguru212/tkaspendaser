/* ============================================================================
   KECUALIKAN SISWA DARI LEADERBOARD (v43z182)
   Guru dapat mengecualikan satu atau beberapa siswa dari peringkat karena terdeteksi curang / tidak jujur.
   - Daftar pengecualian tersimpan di server (sheet Config, kunci lb_kecuali), berlaku untuk SEMUA guru dan untuk
     Leaderboard di Portal Siswa (server menyaringnya sebelum menghitung peringkat). Nilai asli di Rekap Nilai TIDAK diubah.
   - Tiap catatan: kunci siswa (id:<siswaId>), nama, kelas, alasan, tanggal, nama guru yang mengecualikan.
   - Siswa yang dikecualikan tampil di panel "Dikecualikan dari Leaderboard" (dengan alasan) dan bisa DIKEMBALIKAN kapan saja.
   - Dipakai leaderboard.js. Aksi server: getLbKecuali, simpanLbKecuali (Code.gs).
   Dimuat SEBELUM leaderboard.js.
   ============================================================================ */
'use strict';
const LbKecuali = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const L = { daftar: [], dimuat: false, galat: '' };
  const ALASAN = ['Terdeteksi curang', 'Tidak jujur / dikerjakan orang lain', 'Menggunakan alat bantu terlarang', 'Pelanggaran tata tertib ujian', 'Lainnya'];

  (function () {
    if (document.getElementById('lbk-css')) return;
    const st = document.createElement('style'); st.id = 'lbk-css';
    st.textContent = `
.lbk-modal { position: fixed; inset: 0; z-index: 2147482000; background: rgba(8,16,32,.62); display: grid; place-items: center; padding: 14px; }
.lbk-isi { width: min(520px, 100%); max-height: 92vh; overflow: auto; background: #fff; border-radius: 18px; box-shadow: 0 30px 60px -20px rgba(0,0,0,.55); }
.lbk-kepala { padding: .95rem 1.1rem; border-bottom: 1px solid #edf0f5; display: flex; align-items: center; gap: .6rem; font-weight: 800; color: #7a1f2b; }
.lbk-kepala i { color: #c0334a; }
.lbk-badan { padding: .9rem 1.1rem; display: grid; gap: .7rem; font-size: .88rem; color: #33445f; }
.lbk-nama { display: flex; flex-wrap: wrap; gap: .35rem; max-height: 120px; overflow: auto; }
.lbk-nama span { background: #fdecef; color: #8a1c2e; border-radius: 999px; padding: .15rem .65rem; font-size: .78rem; font-weight: 700; }
.lbk-badan label { display: grid; gap: .25rem; font-weight: 700; font-size: .78rem; color: #5b7396; }
.lbk-badan select, .lbk-badan textarea { width: 100%; font-weight: 400; font-size: .88rem; }
.lbk-info { background: #fff8e6; border: 1px solid #ecd48c; color: #5c4510; border-radius: 10px; padding: .55rem .7rem; font-size: .78rem; line-height: 1.5; font-weight: 400; }
.lbk-aksi { display: flex; justify-content: flex-end; gap: .6rem; padding: .8rem 1.1rem; border-top: 1px solid #edf0f5; flex-wrap: wrap; }
.lbk-bahaya { border: 0; cursor: pointer; border-radius: 10px; padding: .55rem 1.05rem; font-weight: 700; font-size: .86rem; color: #fff; background: linear-gradient(135deg, #a3182f, #d6455d); }
#guru-portal .lb-root .lbk-bar { display: flex; align-items: center; justify-content: space-between; gap: .7rem; flex-wrap: wrap; margin: 0 0 .6rem; padding: .5rem .75rem; border: 1px dashed #d9b1b8; border-radius: 12px; background: #fff7f8; font-size: .82rem; color: #7a1f2b; }
#guru-portal .lb-root .lbk-bar button { background: #fff; color: #a3182f; border: 1px solid #d9b1b8; border-radius: 9px; padding: .35rem .8rem; font-weight: 700; font-size: .8rem; cursor: pointer; }
#guru-portal .lb-root .lbk-bar button:disabled { opacity: .45; cursor: not-allowed; }
#guru-portal .lb-root .lbk-btn-baris { background: transparent; border: 1px solid #e3c4ca; color: #a3182f; border-radius: 8px; padding: .2rem .55rem; font-size: .72rem; font-weight: 700; cursor: pointer; white-space: nowrap; }
#guru-portal .lb-root .lbk-btn-baris:hover { background: #fdecef; }
#guru-portal .lb-root .lbk-panel { margin-top: 1rem; }
#guru-portal .lb-root .lbk-panel h4 { margin: 0 0 .5rem; color: #7a1f2b; font-size: .98rem; display: flex; gap: .5rem; align-items: center; }
#guru-portal .lb-root .lbk-tabel { width: 100%; border-collapse: collapse; font-size: .84rem; }
#guru-portal .lb-root .lbk-tabel th { text-align: left; padding: .45rem .6rem; background: #fdf3f4; color: #7a1f2b; font-size: .72rem; text-transform: uppercase; letter-spacing: .05em; }
#guru-portal .lb-root .lbk-tabel td { padding: .5rem .6rem; border-top: 1px solid #f3e1e4; vertical-align: top; }
#guru-portal .lb-root .lbk-tabel tr.lbk-mati td:first-child { text-decoration: line-through; text-decoration-color: #c0334a; }
#guru-portal .lb-root .lbk-alasan { color: #7a1f2b; font-weight: 700; }
#guru-portal .lb-root .lbk-cat { display: block; color: #6c757d; font-size: .76rem; margin-top: .1rem; }`;
    document.head.appendChild(st);
  })();

  async function muat() {
    try {
      const r = await api('getLbKecuali', { guruId: state.user.id });
      if (r && r.ok) { L.daftar = Array.isArray(r.data) ? r.data : []; L.dimuat = true; L.galat = ''; }
      else L.galat = (r && /tidak dikenal/i.test(r.error || '')) ? 'Fitur pengecualian belum aktif di server. Tempel ulang Code.gs di Apps Script lalu deploy versi baru.' : ((r && r.error) || 'Gagal memuat daftar pengecualian.');
    } catch (e) { L.galat = 'Gagal memuat daftar pengecualian.'; }
    return L.dimuat;
  }
  const daftar = () => L.daftar.slice();
  const galat = () => L.galat;
  const kunciSet = () => new Set(L.daftar.map((x) => x.k));
  const cari = (k) => L.daftar.find((x) => x.k === k) || null;

  async function simpan(arr) {
    const r = await api('simpanLbKecuali', { guruId: state.user.id, isi: JSON.stringify(arr) });
    if (!r || !r.ok) { toast((r && r.error) || 'Gagal menyimpan pengecualian.', 'error'); return false; }
    L.daftar = arr; L.dimuat = true; return true;
  }

  function tutup() { const m = $('lbk-modal'); if (m) m.remove(); document.body.style.overflow = ''; }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutup(); });

  // items: [{ k, nama, kelas }]  -> membuka jendela konfirmasi + alasan; resolve true bila tersimpan
  function kecualikan(items) {
    return new Promise((resolve) => {
      const valid = items.filter((x) => x && /^id:/.test(String(x.k)));
      const tanpaId = items.length - valid.length;
      if (!valid.length) { toast('Siswa ini tidak punya ID akun, jadi tidak bisa dikecualikan.', 'error'); resolve(false); return; }
      tutup(); const m = document.createElement('div'); m.id = 'lbk-modal'; m.className = 'lbk-modal';
      m.innerHTML = '<div class="lbk-isi" role="dialog" aria-modal="true"><div class="lbk-kepala"><i class="fa-solid fa-user-slash"></i> Kecualikan dari Leaderboard</div><div class="lbk-badan">' +
        '<div>' + valid.length + ' siswa akan dikeluarkan dari peringkat (Portal Guru &amp; Portal Siswa):</div><div class="lbk-nama">' + valid.map((x) => '<span>' + esc(x.nama) + (x.kelas ? ' · ' + esc(x.kelas) : '') + '</span>').join('') + '</div>' +
        (tanpaId ? '<div class="lbk-info">' + tanpaId + ' siswa dilewati karena tidak punya ID akun.</div>' : '') +
        '<label>Alasan<select id="lbk-alasan">' + ALASAN.map((a) => '<option>' + esc(a) + '</option>').join('') + '</select></label>' +
        '<label>Catatan (opsional)<textarea id="lbk-catatan" rows="2" maxlength="160" placeholder="mis. jawaban identik dengan teman, dikerjakan orang lain..."></textarea></label>' +
        '<div class="lbk-info">Nilai asli siswa di Rekap Nilai <b>tidak berubah</b>; hanya peringkat Leaderboard yang dikeluarkan. Anda bisa mengembalikannya kapan saja.</div></div>' +
        '<div class="lbk-aksi"><button type="button" class="secondary" id="lbk-batal">Batal</button><button type="button" class="lbk-bahaya" id="lbk-ya"><i class="fa-solid fa-user-slash"></i> Kecualikan</button></div></div>';
      m.addEventListener('click', (e) => { if (e.target === m) { tutup(); resolve(false); } });
      document.body.appendChild(m); document.body.style.overflow = 'hidden';
      $('lbk-batal').onclick = () => { tutup(); resolve(false); };
      $('lbk-ya').onclick = async () => {
        const btn = $('lbk-ya'); btn.disabled = true;
        const alasan = $('lbk-alasan').value, catatan = $('lbk-catatan').value.trim();
        const ada = kunciSet(), tgl = new Date().toISOString(), oleh = (state.user && state.user.nama) || '';
        const baru = L.daftar.slice();
        valid.forEach((x) => { if (!ada.has(x.k)) baru.push({ k: x.k, nama: String(x.nama || '').slice(0, 80), kelas: String(x.kelas || '').slice(0, 20), alasan, catatan, tgl, oleh }); });
        const ok = await simpan(baru); btn.disabled = false;
        if (ok) { tutup(); toast(valid.length + ' siswa dikecualikan dari Leaderboard.', 'success'); }
        resolve(ok);
      };
    });
  }

  async function kembalikan(keys) {
    const set = new Set(keys); const baru = L.daftar.filter((x) => !set.has(x.k)); if (baru.length === L.daftar.length) return false;
    const ya = await Dialog.konfirmasi({ judul: 'Kembalikan ke Leaderboard?', tipe: 'info', ikon: 'fa-rotate-left', pesan: (keys.length > 1 ? keys.length + ' siswa' : '**' + ((cari(keys[0]) || {}).nama || 'Siswa') + '**') + ' akan ikut peringkat Leaderboard lagi dengan nilai aslinya.', teksYa: 'Ya, Kembalikan' });
    if (!ya) return false;
    const ok = await simpan(baru); if (ok) toast('Dikembalikan ke Leaderboard.', 'success'); return ok;
  }

  return { muat, daftar, galat, kunciSet, cari, kecualikan, kembalikan };
})();
