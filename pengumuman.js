/* ============================================================================
   PENGUMUMAN (v43z99x)
   GURU  : Portal Guru > "Pengumuman": tulis, pilih penerima (semua / kelas tertentu), batas tanggal tayang
           (opsional), ubah, dan hapus.
   SISWA : kartu di Beranda + pop-up sekali untuk pengumuman baru / yang diubah. Hanya tampil di portal
           siswa (#sw-screen), tidak pernah di layar ujian.
   DATA  : Server -> sheet "Pengumuman" (aksi getPengumuman, simpanPengumuman, hapusPengumuman,
           getPengumumanSiswa di Code.gs). Lokal -> localStorage 'cbt_pengumuman_v1'.
   Berdiri sendiri; dimuat SETELAH saran.js.
   ============================================================================ */
'use strict';
const Pengumuman = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const MAKS_JUDUL = 120, MAKS_ISI = 5000;
  const AKSI = ['getPengumuman', 'simpanPengumuman', 'hapusPengumuman', 'getPengumumanSiswa'];
  const urutKelas = (a, b) => String(a).localeCompare(String(b), 'id', { numeric: true });
  const hariIni = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const tgl = (v) => { const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T00:00:00' : v); return isNaN(d) ? '-' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const pesanGalat = (res, bawaan) => /Aksi tidak dikenal/i.test(String(res && res.error)) ? 'Server belum diperbarui. Pasang Code.gs terbaru lalu Deploy ulang (New version).' : ((res && res.error) || bawaan);

  // ---------------- mode lokal (URL server kosong) ----------------
  const KEY = 'cbt_pengumuman_v1';
  const bacaLokal = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const tulisLokal = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* abaikan */ } };
  function rutLokal(action, d) {
    const semua = bacaLokal();
    if (action === 'getPengumuman') return { ok: true, data: semua };
    if (action === 'getPengumumanSiswa') {
      const kelas = String((state.user && state.user.kelas) || '').trim();
      return { ok: true, data: semua.filter((p) => (!p.sampai || p.sampai >= hariIni()) && (!p.kelas.length || p.kelas.includes(kelas))) };
    }
    if (action === 'hapusPengumuman') { tulisLokal(semua.filter((p) => p.id !== d.id)); return { ok: true }; }
    const isi = { judul: String(d.judul || '').trim().slice(0, MAKS_JUDUL), isi: String(d.isi || '').trim().slice(0, MAKS_ISI), kelas: JSON.parse(d.kelas || '[]'), sampai: d.sampai || '', diubah: new Date().toISOString() };
    if (!isi.judul || !isi.isi) return { ok: false, error: 'Judul dan isi pengumuman wajib diisi.' };
    if (d.id) {
      const p = semua.find((x) => x.id === d.id);
      if (!p) return { ok: false, error: 'Pengumuman tidak ditemukan.' };
      Object.assign(p, isi);
    } else semua.push(Object.assign({ id: 'PG_' + Date.now().toString(36), guruNama: (state.user && state.user.nama) || '', dibuat: isi.diubah }, isi));
    tulisLokal(semua);
    return { ok: true };
  }
  if (typeof LocalBackend !== 'undefined' && LocalBackend && typeof LocalBackend.route === 'function') {
    const asli = LocalBackend.route;
    LocalBackend.route = async function (action, data) {
      return AKSI.includes(action) ? rutLokal(action, data || {}) : asli.call(LocalBackend, action, data);
    };
  }

  // =========================================================================
  // SISI GURU
  // =========================================================================
  const G = { data: [], kelas: [], editId: '' };
  const terbaruDulu = (a, b) => String(b.dibuat).localeCompare(String(a.dibuat));

  function kelasTerpilih() { return [...document.querySelectorAll('#pm-daftar-kelas input:checked')].map((c) => c.value); }
  function gambarKelas(terpilih) {
    // kelas yang tersimpan di pengumuman tetapi sudah tidak ada siswanya tetap ditampilkan
    const semua = [...new Set(G.kelas.concat(terpilih))].sort(urutKelas);
    $('pm-daftar-kelas').innerHTML = semua.length
      ? semua.map((k) => `<label class="pm-cek"><input type="checkbox" value="${esc(k)}"${terpilih.includes(k) ? ' checked' : ''}> <span>${esc(k)}</span></label>`).join('')
      : '<span class="pm-info">Belum ada kelas di Data Siswa.</span>';
  }
  function pilihPenerima() { $('pm-daftar-kelas').classList.toggle('hidden', $('pm-penerima').value !== 'kelas'); }

  function isiForm(p) {
    G.editId = p ? p.id : '';
    $('pm-judul').value = p ? p.judul : '';
    $('pm-isi').value = p ? p.isi : '';
    $('pm-sampai').value = p ? p.sampai : '';
    $('pm-penerima').value = p && p.kelas.length ? 'kelas' : 'semua';
    gambarKelas(p ? p.kelas : []);
    pilihPenerima();
    $('pm-judul-form').textContent = p ? 'Ubah Pengumuman' : 'Tulis Pengumuman';
    $('pm-kirim').querySelector('span').textContent = p ? 'Simpan Perubahan' : 'Kirim Pengumuman';
    $('pm-batal').classList.toggle('hidden', !p);
  }

  function render() {
    const l = $('pm-daftar');
    if (!G.data.length) { l.innerHTML = '<p class="pm-kosong">Belum ada pengumuman.</p>'; return; }
    l.innerHTML = G.data.slice().sort(terbaruDulu).map((p) => {
      const berakhir = p.sampai && p.sampai < hariIni();
      return `<article class="pm-item${berakhir ? ' berakhir' : ''}">
        <header><b>${esc(p.judul)}</b><span class="pm-status">${berakhir ? 'Sudah berakhir' : 'Sedang tayang'}</span></header>
        <p class="pm-teks">${esc(p.isi)}</p>
        <footer>
          <span>Untuk: <b>${p.kelas.length ? 'Kelas ' + esc(p.kelas.join(', ')) : 'Semua siswa'}</b> &middot; ${p.sampai ? 'sampai ' + esc(tgl(p.sampai)) : 'tanpa batas tanggal'} &middot; dibuat ${esc(tgl(p.dibuat))}${p.guruNama ? ' oleh ' + esc(p.guruNama) : ''}</span>
          <span class="pm-aksi">
            <button type="button" class="secondary small" data-ubah="${esc(p.id)}"><i class="fa-solid fa-pen"></i> Ubah</button>
            <button type="button" class="danger small" data-hapus="${esc(p.id)}"><i class="fa-solid fa-trash-can"></i> Hapus</button>
          </span>
        </footer>
      </article>`;
    }).join('');
  }

  async function muat() {
    const [rp, rs] = await Promise.all([api('getPengumuman', {}), api('getDaftarSiswa', {})]);
    if (rs && rs.ok) G.kelas = [...new Set((rs.data || []).map((s) => String(s.kelas || '').trim()).filter(Boolean))].sort(urutKelas);
    if (!G.editId) gambarKelas(kelasTerpilih());
    if (!rp || !rp.ok) { $('pm-daftar').innerHTML = `<p class="pm-kosong">${esc(pesanGalat(rp, 'Gagal memuat pengumuman.'))}</p>`; return; }
    G.data = rp.data || [];
    render();
  }

  async function kirim() {
    const btn = $('pm-kirim');
    if (btn.disabled) return;
    const judul = $('pm-judul').value.trim(), isi = $('pm-isi').value.trim(), sampai = $('pm-sampai').value;
    const keKelas = $('pm-penerima').value === 'kelas', kelas = keKelas ? kelasTerpilih() : [];
    if (!judul || !isi) { toast('Judul dan isi pengumuman wajib diisi.', 'error'); return; }
    if (keKelas && !kelas.length) { toast('Pilih minimal satu kelas.', 'error'); return; }
    if (sampai && sampai < hariIni()) { toast('Batas tanggal tayang sudah lewat.', 'error'); return; }
    btn.disabled = true;
    try {
      const res = await api('simpanPengumuman', { id: G.editId, judul, isi, kelas: JSON.stringify(kelas), sampai });
      if (!res || !res.ok) { toast(pesanGalat(res, 'Gagal menyimpan pengumuman.'), 'error'); return; }
      toast(G.editId ? 'Pengumuman diperbarui.' : 'Pengumuman dikirim.', 'success');
      isiForm(null);
      await muat();
    } finally { btn.disabled = false; }
  }

  async function hapus(id) {
    const p = G.data.find((x) => x.id === id);
    if (!p) return;
    if (!(await Dialog.konfirmasi({ judul: 'Hapus Pengumuman?', tipe: 'danger', ikon: 'fa-trash-can', pesan: `**${p.judul}** akan dihapus dan tidak lagi tampil di akun siswa.`, teksYa: 'Ya, Hapus' }))) return;
    const res = await api('hapusPengumuman', { id });
    if (!res || !res.ok) { toast(pesanGalat(res, 'Gagal menghapus pengumuman.'), 'error'); return; }
    if (G.editId === id) isiForm(null);
    toast('Pengumuman dihapus.', 'success');
    await muat();
  }

  if ($('tab-pengumuman')) {
    $('pm-penerima').addEventListener('change', pilihPenerima);
    $('pm-kirim').addEventListener('click', kirim);
    $('pm-batal').addEventListener('click', () => isiForm(null));
    $('pm-segarkan').addEventListener('click', muat);
    $('pm-daftar').addEventListener('click', (e) => {
      const u = e.target.closest('[data-ubah]'), h = e.target.closest('[data-hapus]');
      if (u) { const p = G.data.find((x) => x.id === u.dataset.ubah); if (p) { isiForm(p); $('pm-judul').scrollIntoView({ block: 'center' }); $('pm-judul').focus(); } }
      if (h) hapus(h.dataset.hapus);
    });
    const _ganti = UI.gantiTabGuru;
    UI.gantiTabGuru = function (tabId) { _ganti.call(UI, tabId); if (tabId === 'tab-pengumuman') muat(); };
  }

  // =========================================================================
  // SISI SISWA
  // =========================================================================
  const S = { siswaId: '', data: [], waktu: 0, memuat: false };
  const kunciDibaca = () => 'cbt_pengumuman_dibaca_' + S.siswaId;
  const tanda = (p) => p.id + '@' + p.diubah;
  const dibaca = () => { try { const a = JSON.parse(localStorage.getItem(kunciDibaca()) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return S.dibaca || []; } };
  const tandaiDibaca = (daftar) => {
    S.dibaca = [...new Set(dibaca().concat(daftar.map(tanda)))].slice(-200);
    try { localStorage.setItem(kunciDibaca(), JSON.stringify(S.dibaca)); } catch (e) { /* penyimpanan penuh/dimatikan */ }
  };
  const portalTampil = () => { const el = $('sw-screen'); return !!el && !el.classList.contains('hidden') && el.offsetParent !== null; };
  const butir = (p) => `<div class="pm-butir"><b>${esc(p.judul)}</b><small>${esc(tgl(p.dibuat))}${p.guruNama ? ' &middot; ' + esc(p.guruNama) : ''}</small><p class="pm-teks">${esc(p.isi)}</p></div>`;

  const tutupPopup = () => { const m = document.querySelector('.pm-backdrop'); if (m) m.remove(); };
  function popup() {
    if (!portalTampil() || document.querySelector('.pm-backdrop, .dlg-backdrop')) return;
    const sudah = new Set(dibaca().concat(S.dibaca || []));
    const baru = S.data.filter((p) => !sudah.has(tanda(p)));
    if (!baru.length) return;
    const m = document.createElement('div');
    m.className = 'pm-backdrop';
    m.innerHTML = `<div class="pm-popup" role="dialog" aria-modal="true" aria-labelledby="pm-pop-judul">
      <h2 id="pm-pop-judul"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i> Pengumuman Baru</h2>
      <div class="pm-popup-isi">${baru.map(butir).join('')}</div>
      <button type="button" class="pm-mengerti">Mengerti</button></div>`;
    document.body.appendChild(m);
    m.querySelector('.pm-mengerti').addEventListener('click', () => { tandaiDibaca(baru); m.remove(); });
    m.querySelector('.pm-mengerti').focus();
  }

  function pasangKartu() {
    const dash = document.querySelector('#sw-screen .sw-dash');
    if (!dash) return;
    const lama = dash.querySelector(':scope > .pm-kartu');
    if (!S.data.length) { if (lama) lama.remove(); return; }
    const isi = `<h3><i class="fa-solid fa-bullhorn" aria-hidden="true"></i> Pengumuman</h3>${S.data.map(butir).join('')}`;
    if (lama) { if (lama._isi !== isi) { lama.innerHTML = lama._isi = isi; } return; }
    const kartu = document.createElement('div');
    kartu.className = 'sw-card pm-kartu';
    kartu.innerHTML = kartu._isi = isi;
    dash.insertBefore(kartu, dash.firstChild);
  }

  async function periksaSiswa() {
    const u = (typeof state !== 'undefined' && state.user) || null;
    if (!portalTampil()) { tutupPopup(); return; }
    if (!u || u.role !== 'siswa' || !document.querySelector('#sw-screen .sw-dash')) return;
    if (S.siswaId !== u.id) { S.siswaId = u.id; S.data = []; S.dibaca = []; S.waktu = 0; tutupPopup(); }
    pasangKartu();
    if (S.memuat || Date.now() - S.waktu < 30000) return;
    S.memuat = true;
    try {
      const res = await api('getPengumumanSiswa', { siswaId: u.id });
      if (res && res.ok && state.user && state.user.id === u.id) {
        S.data = (res.data || []).slice().sort(terbaruDulu);
        pasangKartu();
        popup();
      }
    } catch (e) { /* tanpa pengumuman; portal tetap berjalan */ } finally { S.memuat = false; S.waktu = Date.now(); }
  }

  // dipicu setiap kali portal siswa digambar ulang atau ditampilkan / disembunyikan
  if ($('sw-screen')) {
    let jadwal = null;
    const minta = () => { if (!jadwal) jadwal = setTimeout(() => { jadwal = null; periksaSiswa(); }, 150); };
    new MutationObserver(minta).observe($('sw-screen'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    minta();
  }

  return { muat, periksaSiswa };
})();
