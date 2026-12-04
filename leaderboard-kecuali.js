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
.lbk-modal { position: fixed; inset: 0; z-index: 2147482000; display: grid; place-items: center; padding: 14px; overflow-y: auto;
  background: radial-gradient(70% 60% at 50% 35%, rgba(120, 20, 40, .34), rgba(8, 14, 34, .7)); -webkit-backdrop-filter: blur(6px) saturate(1.15); backdrop-filter: blur(6px) saturate(1.15); animation: lbk-fade .22s ease-out both; }
.lbk-isi { position: relative; width: min(540px, 100%); max-height: 94vh; overflow: auto; border-radius: 26px; border: 2px solid transparent; isolation: isolate;
  background: radial-gradient(120% 40% at 50% 0%, rgba(255, 214, 120, .26), transparent 62%), linear-gradient(165deg, #ffffff 0%, #fffaf0 55%, #fbefcf 100%) padding-box,
    linear-gradient(150deg, #f6dc8e, #fffbe9 30%, #d9a83c 55%, #f4d27a 80%, #fff3c4) border-box;
  box-shadow: 0 0 0 5px rgba(255, 255, 255, .13), 0 32px 70px -16px rgba(40, 6, 16, .7), 0 0 50px rgba(224, 80, 100, .28); animation: lbk-naik .45s cubic-bezier(.2, .9, .3, 1.15) both; scrollbar-width: thin; scrollbar-color: rgba(201, 162, 74, .6) transparent; }
.lbk-isi::before { content: ""; position: absolute; inset: 6px; border-radius: 20px; border: 1px solid rgba(217, 168, 60, .36); pointer-events: none; z-index: -1; }
.lbk-kepala { display: flex; align-items: center; gap: .9rem; padding: 1.35rem 1.4rem .9rem; border: 0; color: #5a1020; }
.lbk-medali { position: relative; flex: 0 0 auto; width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; color: #fff3d6; font-size: 1.3rem;
  background: radial-gradient(circle at 32% 24%, #ff93a5 0%, #dc2f4d 44%, #8e1229 80%, #5c0a1a 100%);
  box-shadow: 0 0 0 2.5px #fff, 0 0 0 4.5px #d9a83c, 0 0 20px rgba(224, 60, 85, .5), inset 0 -6px 10px rgba(60, 4, 14, .5), inset 0 3px 6px rgba(255, 200, 205, .5); }
.lbk-medali::after { content: ""; position: absolute; inset: -9px; border-radius: 50%; border: 1.5px dashed rgba(217, 168, 60, .6); animation: lbk-putar 20s linear infinite; }
.lbk-kepala small { display: block; font-size: .62rem; font-weight: 600; letter-spacing: .24em; text-transform: uppercase; color: #b0293f; }
.lbk-kepala h3 { margin: .1rem 0 0; font-family: 'Playfair Display', Georgia, 'Times New Roman', serif; font-size: 1.32rem; font-weight: 700; color: #3a0d18; letter-spacing: .01em; line-height: 1.2; }
.lbk-garis { display: flex; align-items: center; gap: .6rem; margin: 0 1.4rem; color: #d9a83c; }
.lbk-garis::before, .lbk-garis::after { content: ""; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, #d9a83c); }
.lbk-garis::after { background: linear-gradient(270deg, transparent, #d9a83c); }
.lbk-garis i { width: 6px; height: 6px; background: #d9a83c; transform: rotate(45deg); }
.lbk-badan { padding: 1rem 1.4rem .4rem; display: grid; gap: .85rem; font-size: .88rem; color: #46526b; }
.lbk-nama { display: flex; flex-wrap: wrap; gap: .4rem; max-height: 118px; overflow: auto; padding: .1rem; }
.lbk-nama span { background: linear-gradient(180deg, #fff3f5, #fde3e8); color: #8a1c2e; border: 1px solid #f0bcc6; border-radius: 999px; padding: .2rem .75rem; font-size: .78rem; font-weight: 600; box-shadow: 0 1px 0 rgba(255, 255, 255, .8) inset; }
.lbk-badan .lbk-judul-kecil { font-size: .66rem; font-weight: 600; letter-spacing: .2em; text-transform: uppercase; color: #8c6a1a; margin-bottom: -.35rem; }
.lbk-chips { display: flex; flex-wrap: wrap; gap: .45rem; }
.lbk-chip { cursor: pointer; border: 1px solid #e2cf9c; background: #fffdf6; color: #6b5420; border-radius: 999px; padding: .38rem .85rem; font: 600 .78rem 'Poppins', system-ui, sans-serif; transition: all .18s; }
.lbk-chip:hover { border-color: #d9a83c; background: #fff6da; transform: translateY(-1px); }
.lbk-chip.on { color: #fff8e6; border-color: transparent; background: linear-gradient(180deg, #e8334f, #a3182f); box-shadow: 0 6px 14px -6px rgba(200, 40, 70, .7), 0 0 0 1.5px #e8cd8c; }
.lbk-badan textarea { width: 100%; box-sizing: border-box; border: 1px solid #e2cf9c; border-radius: 14px; background: #fffdf6; padding: .65rem .8rem; font: 400 .86rem 'Poppins', system-ui, sans-serif; color: #33445f; resize: vertical; transition: border-color .18s, box-shadow .18s; }
.lbk-badan textarea:focus { outline: 0; border-color: #d9a83c; box-shadow: 0 0 0 3px rgba(217, 168, 60, .22); }
.lbk-info { display: flex; gap: .6rem; align-items: flex-start; background: linear-gradient(180deg, #fffbee, #fff4d3); border: 1px solid #ecd48c; border-left: 3px solid #d9a83c; color: #5c4510; border-radius: 14px; padding: .65rem .8rem; font-size: .78rem; line-height: 1.55; }
.lbk-info i { color: #c0902a; margin-top: .15rem; }
.lbk-aksi { display: flex; justify-content: flex-end; gap: .7rem; padding: 1rem 1.4rem 1.4rem; flex-wrap: wrap; }
.lbk-aksi button { min-height: 46px; cursor: pointer; border-radius: 14px; padding: .65rem 1.35rem; font: 600 .76rem 'Poppins', system-ui, sans-serif; letter-spacing: .16em; text-transform: uppercase; transition: transform .15s, box-shadow .2s, filter .2s; }
.lbk-aksi .lbk-batal { color: #7a5c1c; background: #fffdf6; border: 1.5px solid #e2cf9c; }
.lbk-aksi .lbk-batal:hover { background: #fff6da; border-color: #d9a83c; }
.lbk-bahaya { position: relative; overflow: hidden; color: #fff4ea; border: 1.5px solid transparent !important; flex: 1 1 200px;
  background: linear-gradient(180deg, #e8334f 0%, #b81836 48%, #7d0c22 100%) padding-box, linear-gradient(180deg, #fbeabb, #d7b068 45%, #f4dba0) border-box !important;
  box-shadow: 0 12px 22px -10px rgba(190, 30, 60, .75), inset 0 1px 0 rgba(255, 255, 255, .28); }
.lbk-bahaya::after { content: ""; position: absolute; top: 0; left: -70%; width: 40%; height: 100%; background: linear-gradient(100deg, transparent, rgba(255, 255, 255, .4), transparent); transform: skewX(-18deg); animation: lbk-kilau 4s ease-in-out 1s infinite; }
.lbk-bahaya:hover { transform: translateY(-1px); filter: brightness(1.08); }
.lbk-aksi button:active { transform: scale(.97); }
.lbk-aksi button:disabled { opacity: .6; cursor: progress; }
.lbk-aksi button:focus-visible, .lbk-chip:focus-visible { outline: 2px solid #d9a83c; outline-offset: 3px; }
@keyframes lbk-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes lbk-naik { from { opacity: 0; transform: translateY(18px) scale(.93); } to { opacity: 1; transform: none; } }
@keyframes lbk-putar { to { transform: rotate(360deg); } }
@keyframes lbk-kilau { 0% { left: -70%; } 55%, 100% { left: 140%; } }

/* bilah pilih di atas tabel */
#guru-portal .lb-root .lbk-bar { display: flex; align-items: center; justify-content: space-between; gap: .8rem; flex-wrap: wrap; margin: 0 0 .8rem; padding: .65rem .9rem; border: 1px solid #e8cfa0; border-radius: 16px; font-size: .82rem; color: #6b2a35;
  background: linear-gradient(180deg, #fffdf7, #fff4e2); box-shadow: 0 1px 0 rgba(255, 255, 255, .9) inset, 0 6px 16px -12px rgba(120, 60, 20, .5); }
#guru-portal .lb-root .lbk-bar > span > i { color: #c0334a; margin-right: .3rem; }
#guru-portal .lb-root .lbk-bar button { cursor: pointer; border-radius: 12px; padding: .5rem 1.05rem; font: 600 .74rem 'Poppins', system-ui, sans-serif; letter-spacing: .1em; text-transform: uppercase; color: #fff4ea; border: 1.5px solid transparent;
  background: linear-gradient(180deg, #e8334f, #a3182f) padding-box, linear-gradient(180deg, #fbeabb, #d7b068 50%, #f4dba0) border-box; box-shadow: 0 8px 16px -9px rgba(190, 30, 60, .8); transition: transform .15s, filter .2s; }
#guru-portal .lb-root .lbk-bar button:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.08); }
#guru-portal .lb-root .lbk-bar button:disabled { opacity: .45; cursor: not-allowed; box-shadow: none; filter: grayscale(.5); }

/* tombol Kecualikan / Kembalikan di tiap baris */
#guru-portal .lb-root .lbk-btn-baris { position: relative; display: inline-flex; align-items: center; gap: .35rem; cursor: pointer; white-space: nowrap; border-radius: 999px; padding: .3rem .8rem; font: 600 .7rem 'Poppins', system-ui, sans-serif; letter-spacing: .04em;
  color: #9c1d34; background: linear-gradient(180deg, #fffdf9, #fff0f2); border: 1px solid #ecbcc5; box-shadow: 0 1px 0 #fff inset, 0 3px 8px -5px rgba(160, 30, 55, .5); transition: all .18s; }
#guru-portal .lb-root .lbk-btn-baris i { font-size: .68rem; }
#guru-portal .lb-root .lbk-btn-baris:hover { color: #fff4ea; border-color: transparent; transform: translateY(-1px);
  background: linear-gradient(180deg, #e8334f, #a3182f) padding-box, linear-gradient(180deg, #fbeabb, #d7b068 50%, #f4dba0) border-box; box-shadow: 0 8px 14px -8px rgba(190, 30, 60, .85); }
#guru-portal .lb-root .lbk-panel h4 + .lb-scroll .lbk-btn-baris, #guru-portal .lb-root .lbk-tabel .lbk-btn-baris { color: #7a5c1c; border-color: #e2cf9c; background: linear-gradient(180deg, #fffdf6, #fff6da); box-shadow: 0 1px 0 #fff inset, 0 3px 8px -5px rgba(150, 110, 20, .5); }
#guru-portal .lb-root .lbk-tabel .lbk-btn-baris:hover, #guru-portal .lb-root .lbk-panel h4 .lbk-btn-baris:hover { color: #3d2a00; border-color: transparent;
  background: linear-gradient(180deg, #f8dc8a, #d9a83c) padding-box, linear-gradient(180deg, #fbeabb, #d7b068 50%, #f4dba0) border-box; box-shadow: 0 8px 14px -8px rgba(160, 110, 10, .8); }
#guru-portal .lb-root .lbk-panel h4 .lbk-btn-baris { color: #7a5c1c; border-color: #e2cf9c; background: linear-gradient(180deg, #fffdf6, #fff6da); }

/* panel "Dikecualikan dari Leaderboard" */
#guru-portal .lb-root .lbk-panel { margin-top: 1.2rem; border: 1px solid #ecd9a8; border-radius: 20px; background: linear-gradient(180deg, #fffefb, #fffaf0); box-shadow: 0 14px 30px -22px rgba(120, 70, 20, .6); }
#guru-portal .lb-root .lbk-panel h4 { margin: 0 0 .7rem; color: #5a1020; font-family: 'Playfair Display', Georgia, serif; font-size: 1.05rem; display: flex; gap: .55rem; align-items: center; flex-wrap: wrap; }
#guru-portal .lb-root .lbk-panel h4 > i { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; font-size: .78rem; color: #fff3d6; background: radial-gradient(circle at 32% 24%, #ff93a5, #b81836 70%); box-shadow: 0 0 0 2px #fff, 0 0 0 3.5px #d9a83c; }
#guru-portal .lb-root .lbk-tabel { width: 100%; border-collapse: separate; border-spacing: 0; font-size: .84rem; }
#guru-portal .lb-root .lbk-tabel th { text-align: left; padding: .55rem .7rem; background: linear-gradient(180deg, #fff6e2, #fdecc4); color: #6b4d10; font-size: .66rem; font-weight: 600; text-transform: uppercase; letter-spacing: .14em; border-bottom: 1px solid #e8cf92; }
#guru-portal .lb-root .lbk-tabel th:first-child { border-top-left-radius: 12px; } #guru-portal .lb-root .lbk-tabel th:last-child { border-top-right-radius: 12px; }
#guru-portal .lb-root .lbk-tabel td { padding: .65rem .7rem; border-top: 1px solid #f4e7c8; vertical-align: top; }
#guru-portal .lb-root .lbk-tabel tr.lbk-mati td:first-child b { text-decoration: line-through; text-decoration-color: #c0334a; text-decoration-thickness: 1.5px; color: #7a6a5a; }
#guru-portal .lb-root .lbk-alasan { display: inline-block; color: #8a1c2e; font-weight: 600; background: #fde8ec; border: 1px solid #f0bcc6; border-radius: 999px; padding: .1rem .6rem; font-size: .76rem; }
#guru-portal .lb-root .lbk-cat { display: block; color: #8a7d68; font-size: .74rem; margin-top: .2rem; }
@media (max-width: 480px) { .lbk-kepala h3 { font-size: 1.12rem; } .lbk-medali { width: 48px; height: 48px; } .lbk-aksi button { flex: 1 1 100%; } }
@media (prefers-reduced-motion: reduce) { .lbk-modal, .lbk-isi, .lbk-medali::after, .lbk-bahaya::after { animation: none !important; } }`;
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
      m.innerHTML = '<div class="lbk-isi" role="dialog" aria-modal="true" aria-labelledby="lbk-jdl"><header class="lbk-kepala"><span class="lbk-medali" aria-hidden="true"><i class="fa-solid fa-user-slash"></i></span><div><small>Moderasi Peringkat</small><h3 id="lbk-jdl">Kecualikan dari Leaderboard</h3></div></header><div class="lbk-garis" aria-hidden="true"><i></i></div><div class="lbk-badan">' +
        '<div>' + valid.length + ' siswa akan dikeluarkan dari peringkat (Portal Guru &amp; Portal Siswa):</div><div class="lbk-nama">' + valid.map((x) => '<span>' + esc(x.nama) + (x.kelas ? ' · ' + esc(x.kelas) : '') + '</span>').join('') + '</div>' +
        (tanpaId ? '<div class="lbk-info"><i class="fa-solid fa-circle-info"></i><span>' + tanpaId + ' siswa dilewati karena tidak punya ID akun.</span></div>' : '') +
        '<div class="lbk-judul-kecil">Alasan</div><div class="lbk-chips" role="radiogroup" aria-label="Alasan">' + ALASAN.map((a, i) => '<button type="button" class="lbk-chip' + (i === 0 ? ' on' : '') + '" role="radio" aria-checked="' + (i === 0) + '" data-a="' + esc(a) + '">' + esc(a) + '</button>').join('') + '</div><input type="hidden" id="lbk-alasan" value="' + esc(ALASAN[0]) + '">' +
        '<div class="lbk-judul-kecil">Catatan (opsional)</div><textarea id="lbk-catatan" rows="2" maxlength="160" placeholder="mis. jawaban identik dengan teman, dikerjakan orang lain..."></textarea>' +
        '<div class="lbk-info"><i class="fa-solid fa-shield-halved"></i><span>Nilai asli siswa di Rekap Nilai <b>tidak berubah</b>; hanya peringkat Leaderboard yang dikeluarkan. Anda bisa mengembalikannya kapan saja.</span></div></div>' +
        '<div class="lbk-aksi"><button type="button" class="lbk-batal" id="lbk-batal">Batal</button><button type="button" class="lbk-bahaya" id="lbk-ya"><i class="fa-solid fa-user-slash"></i> Kecualikan</button></div></div>';
      m.addEventListener('click', (e) => { if (e.target === m) { tutup(); resolve(false); } });
      document.body.appendChild(m); document.body.style.overflow = 'hidden';
      m.querySelectorAll('.lbk-chip').forEach((c) => { c.onclick = () => { m.querySelectorAll('.lbk-chip').forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-checked', 'false'); }); c.classList.add('on'); c.setAttribute('aria-checked', 'true'); $('lbk-alasan').value = c.dataset.a; }; });
      $('lbk-batal').onclick = () => { tutup(); resolve(false); };
      $('lbk-ya').onclick = async () => {
        const btn = $('lbk-ya'), semula = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan';
        const alasan = $('lbk-alasan').value, catatan = $('lbk-catatan').value.trim();
        const ada = kunciSet(), tgl = new Date().toISOString(), oleh = (state.user && state.user.nama) || '';
        const baru = L.daftar.slice();
        valid.forEach((x) => { if (!ada.has(x.k)) baru.push({ k: x.k, nama: String(x.nama || '').slice(0, 80), kelas: String(x.kelas || '').slice(0, 20), alasan, catatan, tgl, oleh }); });
        const ok = await simpan(baru); btn.disabled = false; btn.innerHTML = semula;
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
