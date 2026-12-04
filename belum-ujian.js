/* ============================================================================
   BELUM MENGERJAKAN (v43z170) — Portal Guru > Rekap Nilai
   Tombol "Belum Mengerjakan" membuka daftar siswa yang BELUM mengerjakan ujian yang sedang dipilih
   di Rekap Nilai. Dari daftar ini guru dapat:
   - memblokir satu siswa (alasan bisa ditulis / dipilih),
   - memblokir SEMUA yang belum mengerjakan (mengikuti ujian dan Filter Kelas di jendela ini),
   - membuka blokir satu siswa, atau membuka SEMUA blokir yang DIBUAT JENDELA INI pada daftar yang sama
     (blokir manual, sebab lain, atau karena ujian lain tidak ikut dibuka; penanda blokir_massal = 'ujian:<id ujian>').
   ATURAN
   * "Belum mengerjakan" = siswa tidak punya sesi apa pun pada ujian itu. Siswa yang SEDANG mengerjakan
     tidak dimasukkan (dihitung terpisah) supaya tidak ikut terblokir.
   * Satuan memakai aksi lama blokirSiswa; massal memakai aksi baru blokirBelumUjian / bukaBlokirBelumUjian
     (perlu tempel ulang Code.gs di Mode Server). Syarat diperiksa ulang di server.
   Dimuat SETELAH alasan-blokir.js.
   ============================================================================ */
'use strict';
const BelumUjian = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const norm = (t) => String(t == null ? '' : t).trim().toLowerCase().replace(/\s+/g, ' ');
  const kelasDari = (s) => String(s.kelas == null || String(s.kelas).trim() === '' ? '-' : s.kelas).trim();
  const S = { ujianId: '', judul: '', daftar: [], sedang: 0, sudah: 0, total: 0, kelas: '', cari: '', sibuk: false, seq: 0 };
  const ALASAN_BAWAAN = 'Tidak mengikuti ujian yang dijadwalkan';

  function bukaWadah() {
    let el = $('bu-modal');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'bu-modal'; el.className = 'bu-latar'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'bu-judul');
    el.innerHTML = `<div class="bu-kartu">
      <header class="bu-kepala">
        <span class="bu-medali" aria-hidden="true"><i class="fa-solid fa-user-clock"></i></span>
        <div class="bu-kepala-teks"><h3 id="bu-judul">Belum Mengerjakan</h3><p id="bu-sub"></p></div>
        <button type="button" class="bu-tutup" aria-label="Tutup" onclick="BelumUjian.tutup()"><i class="fa-solid fa-xmark"></i></button>
      </header>
      <div class="bu-badan" id="bu-badan"></div>
    </div>`;
    el.addEventListener('mousedown', (e) => { if (e.target === el) tutup(); });
    document.body.appendChild(el);
    return el;
  }
  const tutup = () => { const el = $('bu-modal'); if (el) el.remove(); document.removeEventListener('keydown', tombolEsc, true); };
  const tombolEsc = (e) => { if (e.key === 'Escape' && !document.querySelector('.dlg-backdrop')) tutup(); };

  async function ambilData() {
    const seq = ++S.seq;
    const [rs, rr, rp] = await Promise.all([
      api('getDaftarSiswa', {}), api('getRekapNilai', { ujianId: S.ujianId }), api('getPemantauanUjian', { ujianId: S.ujianId })
    ]);
    if (seq !== S.seq) return false;
    if (!rs || !rs.ok) throw new Error((rs && rs.error) || 'Gagal memuat daftar siswa.');
    if (!rr || !rr.ok) throw new Error((rr && rr.error) || 'Gagal memuat rekap nilai.');
    const sudah = new Set((rr.data || []).map(x => String(x.siswaId)));
    const sedang = new Set(((rp && rp.ok ? rp.data : []) || []).filter(x => x.status === 'berlangsung').map(x => String(x.siswaId)));
    const semua = rs.data || [];
    S.total = semua.length; S.sudah = semua.filter(s => sudah.has(String(s.id))).length;
    S.sedang = semua.filter(s => !sudah.has(String(s.id)) && sedang.has(String(s.id))).length;
    S.daftar = semua.filter(s => !sudah.has(String(s.id)) && !sedang.has(String(s.id)))
      .sort((a, b) => kelasDari(a).localeCompare(kelasDari(b), 'id', { numeric: true }) || String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
    return true;
  }

  // Lingkup tindakan massal = kelas + kata pencarian yang sedang aktif (supaya label tidak menyesatkan)
  const lingkup = () => (S.kelas ? 'kelas ' + S.kelas : 'semua kelas') + (norm(S.cari) ? ' · pencarian "' + String(S.cari).trim() + '"' : '');
  const tersaring = () => {
    const q = norm(S.cari);
    return S.daftar.filter(s => (!S.kelas || kelasDari(s) === S.kelas) && (!q || norm(s.nama).indexOf(q) >= 0));
  };

  function gambar() {
    const badan = $('bu-badan'); if (!badan) return;
    const sub = $('bu-sub'); if (sub) sub.textContent = S.judul;
    const kelasAda = [...new Set(S.daftar.map(kelasDari))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
    if (S.kelas && kelasAda.indexOf(S.kelas) < 0) S.kelas = '';
    const tampil = tersaring();
    const diblok = tampil.filter(s => s.blokir), diblokTanda = diblok.filter(s => s.blokirUjianId === S.ujianId), bebas = tampil.filter(s => !s.blokir);
    const jmlDiblokSemua = S.daftar.filter(s => s.blokir).length;
    const pilihan = '<option value="">Semua Kelas</option>' + kelasAda.map(k => `<option value="${esc(k)}"${k === S.kelas ? ' selected' : ''}>${esc(k)}</option>`).join('');
    const baris = tampil.map(s => {
      const inisial = esc(String(s.nama || '?').trim().charAt(0).toUpperCase() || '?');
      const status = s.blokir
        ? `<span class="bu-lencana bu-blok" title="${esc(s.blokirAlasan || 'Tanpa alasan')}"><i class="fa-solid fa-ban"></i> Diblokir</span>`
        : '<span class="bu-lencana bu-bebas"><i class="fa-solid fa-circle-check"></i> Belum diblokir</span>';
      const alasan = s.blokir && s.blokirAlasan ? `<small class="bu-alasan"><i class="fa-solid fa-quote-left"></i> ${esc(s.blokirAlasan)}</small>` : '';
      const aksi = s.blokir
        ? `<button type="button" class="bu-btn bu-buka" onclick="BelumUjian.buka1('${esc(s.id)}')"><i class="fa-solid fa-lock-open"></i> Buka Blokir</button>`
        : `<button type="button" class="bu-btn bu-blokir" onclick="BelumUjian.blokir('${esc(s.id)}')"><i class="fa-solid fa-user-lock"></i> Blokir Akun</button>`;
      return `<li class="bu-baris${s.blokir ? ' diblokir' : ''}">
        <span class="bu-avatar" aria-hidden="true">${inisial}</span>
        <div class="bu-info"><b class="bu-nama">${esc(s.nama)}</b><span class="bu-kelas">Kelas ${esc(kelasDari(s))}</span>${alasan}</div>
        <div class="bu-status">${status}</div>
        <div class="bu-aksi">${aksi}</div>
      </li>`;
    }).join('');
    badan.innerHTML = `
      <div class="bu-statistik">
        <div class="bu-stat gelap"><b>${S.daftar.length}</b><span>Belum mengerjakan</span></div>
        <div class="bu-stat"><b>${S.sudah}</b><span>Sudah mengerjakan</span></div>
        <div class="bu-stat"><b>${S.sedang}</b><span>Sedang mengerjakan</span></div>
        <div class="bu-stat merah"><b>${jmlDiblokSemua}</b><span>Sudah diblokir</span></div>
      </div>
      <div class="bu-kontrol">
        <label class="bu-cari"><i class="fa-solid fa-magnifying-glass"></i><input type="search" id="bu-cari" placeholder="Cari nama siswa" value="${esc(S.cari)}" autocomplete="off" oninput="BelumUjian.cariUbah(this.value)"></label>
        <select id="bu-kelas" title="Filter kelas" onchange="BelumUjian.kelasUbah(this.value)">${pilihan}</select>
      </div>
      <div class="bu-massal">
        <button type="button" class="bu-btn-besar bu-blokir-semua" ${bebas.length ? '' : 'disabled'} onclick="BelumUjian.blokirSemua()"><i class="fa-solid fa-user-lock"></i><span>Blokir Semua yang Belum Mengerjakan<small>${bebas.length} akun · ${esc(lingkup())}</small></span></button>
        <button type="button" class="bu-btn-besar bu-buka-semua" ${diblok.length ? '' : 'disabled'} onclick="BelumUjian.bukaSemua()"><i class="fa-solid fa-lock-open"></i><span>Buka Semua Blokir<small>${diblokTanda.length} akun${diblok.length > diblokTanda.length ? ' (+' + (diblok.length - diblokTanda.length) + ' blokir lain tetap)' : ''} · ${esc(lingkup())}</small></span></button>
      </div>
      ${tampil.length ? `<ul class="bu-daftar">${baris}</ul>` : `<div class="bu-kosong"><i class="fa-solid fa-champagne-glasses"></i><b>${S.daftar.length ? 'Tidak ada siswa yang cocok dengan filter.' : 'Semua siswa sudah mengerjakan ujian ini.'}</b><span>${S.daftar.length ? 'Ubah kelas atau kata pencarian.' : 'Tidak ada yang perlu diblokir.'}</span></div>`}`;
  }

  async function muat(tampilPesan) {
    const badan = $('bu-badan'); if (!badan) return;
    if (tampilPesan) badan.innerHTML = '<div class="bu-memuat"><i class="fa-solid fa-circle-notch fa-spin"></i> Memuat daftar siswa...</div>';
    try { if ((await ambilData()) !== false) gambar(); }
    catch (e) { if ($('bu-badan')) $('bu-badan').innerHTML = `<div class="bu-kosong"><i class="fa-solid fa-triangle-exclamation"></i><b>${esc((e && e.message) || 'Gagal memuat.')}</b><button type="button" class="bu-btn bu-buka" onclick="BelumUjian.muat(true)"><i class="fa-solid fa-rotate"></i> Coba lagi</button></div>`; }
  }

  function buka() {
    if (typeof state === 'undefined' || !state.user || state.user.role === 'siswa') return;
    const sel = $('pilih-ujian-rekap');
    if (!sel || !sel.value) { toast('Pilih ujian terlebih dahulu.', 'error'); return; }
    S.ujianId = sel.value; S.judul = (sel.selectedOptions[0] && sel.selectedOptions[0].textContent || '').trim();
    S.kelas = ($('kelas-rekap') || {}).value || ''; S.cari = '';
    bukaWadah(); document.addEventListener('keydown', tombolEsc, true);
    muat(true);
  }

  async function jalankan(fn) {
    if (S.sibuk) return; S.sibuk = true;
    try { await fn(); } finally { S.sibuk = false; }
  }
  const cari = (id) => S.daftar.find(s => String(s.id) === String(id));

  const blokir = (id) => jalankan(async () => {
    const s = cari(id); if (!s) return;
    const alasan = await Dialog.input({
      judul: 'Blokir Akun Siswa', tipe: 'danger', ikon: 'fa-user-lock',
      pesan: `Akun **${s.nama}** belum mengerjakan ujian ini. Selama diblokir, siswa tidak bisa masuk ke ujian apa pun.`,
      rincian: [['Siswa', s.nama], ['Kelas', kelasDari(s)], ['Ujian', S.judul]],
      label: 'Alasan blokir (pilih salah satu atau ketik sendiri — tampil di pop up siswa)', nilai: ALASAN_BAWAAN, multiline: true,
      chips: [ALASAN_BAWAAN, 'Tidak hadir pada hari pelaksanaan ujian', 'Tidak login selama masa ujian', 'Belum mengerjakan ' + S.judul],
      teksYa: 'Blokir Akun'
    });
    if (alasan === null) return;
    const res = await api('blokirBelumUjian', { ujianId: S.ujianId, siswaIds: JSON.stringify([s.id]), alasan: String(alasan).trim() || ALASAN_BAWAAN });
    if (res && res.ok && res.count > 0) { toast(`Akun ${s.nama} diblokir.`, 'success'); await muat(false); }
    else if (res && res.ok) { toast(`${s.nama} tidak diblokir (sudah mulai mengerjakan atau sudah diblokir).`, 'error'); await muat(false); }
    else toast('Gagal memblokir: ' + ((res && res.error) || 'Tempel ulang Code.gs terbaru di Mode Server.'), 'error');
  });

  const buka1 = (id) => jalankan(async () => {
    const s = cari(id); if (!s) return;
    if (!(await Dialog.konfirmasi({
      judul: 'Buka Blokir Akun?', tipe: 'success', ikon: 'fa-lock-open',
      pesan: `Blokir akun **${s.nama}** akan dibuka. Siswa bisa login dan mengikuti ujian lagi.`,
      rincian: [['Siswa', s.nama], ['Kelas', kelasDari(s)], ['Alasan blokir', s.blokirAlasan || '-']],
      teksYa: 'Ya, Buka Blokir'
    }))) return;
    const res = await api('blokirSiswa', { siswaId: s.id, aktif: false });
    if (res && res.ok) { toast(`Blokir akun ${s.nama} dibuka.`, 'success'); await muat(false); }
    else toast('Gagal membuka blokir: ' + ((res && res.error) || ''), 'error');
  });

  const blokirSemua = () => jalankan(async () => {
    const target = tersaring().filter(s => !s.blokir);
    if (!target.length) { toast('Tidak ada akun yang bisa diblokir.', 'error'); return; }
    const label = lingkup();
    const alasan = await Dialog.input({
      judul: 'Blokir Semua yang Belum Mengerjakan?', tipe: 'danger', ikon: 'fa-user-lock',
      pesan: `**${target.length} siswa** di ${label} belum mengerjakan **${S.judul}**. Akun mereka akan diblokir sampai blokirnya dibuka.`,
      daftar: target.map(s => `${s.nama} (${kelasDari(s)})`),
      label: 'Alasan blokir (pilih salah satu atau ketik sendiri — tampil di pop up siswa)', nilai: ALASAN_BAWAAN, multiline: true,
      chips: [ALASAN_BAWAAN, 'Tidak hadir pada hari pelaksanaan ujian', 'Tidak login selama masa ujian', 'Belum mengerjakan ' + S.judul],
      teksYa: `Blokir ${target.length} Akun`
    });
    if (alasan === null) return;
    const res = await api('blokirBelumUjian', { ujianId: S.ujianId, siswaIds: JSON.stringify(target.map(s => s.id)), alasan: String(alasan).trim() || ALASAN_BAWAAN });
    if (res && res.ok) { toast(`${res.count} akun siswa diblokir.`, 'success'); await muat(false); }
    else toast('Gagal memblokir: ' + ((res && res.error) || 'Tempel ulang Code.gs terbaru di Mode Server.'), 'error');
  });

  const bukaSemua = () => jalankan(async () => {
    const terblokir = tersaring().filter(s => s.blokir);
    const target = terblokir.filter(s => s.blokirUjianId === S.ujianId);
    const lain = terblokir.filter(s => s.blokirUjianId !== S.ujianId);
    if (!terblokir.length) { toast('Tidak ada blokir untuk dibuka.', 'error'); return; }
    const label = lingkup();
    const ringkas = `**${target.length} akun** akan dibuka, **${lain.length} akun** diblokir dengan cara lain (manual, sebab lain, atau ujian lain) tidak ikut dibuka.`;
    const catatLain = lain.length ? '\n\nBuka satu per satu lewat tombol Buka Blokir di baris masing-masing bila perlu.' : '';
    if (!target.length) {
      await Dialog.info({ judul: 'Tidak Ada Blokir untuk Dibuka', tipe: 'info', pesan: `Di ${label} tidak ada akun yang diblokir lewat jendela ini.\n\n${ringkas}${catatLain}` });
      return;
    }
    if (!(await Dialog.konfirmasi({
      judul: 'Buka Semua Blokir?', tipe: 'success', ikon: 'fa-lock-open',
      pesan: `Lingkup: ${label} · ujian **${S.judul}**.\n\n${ringkas}${catatLain}`,
      daftar: target.map(s => `${s.nama} (${kelasDari(s)})${s.blokirAlasan ? ' — ' + s.blokirAlasan : ''}`),
      teksYa: `Buka ${target.length} Blokir`
    }))) return;
    const res = await api('bukaBlokirBelumUjian', { ujianId: S.ujianId, siswaIds: JSON.stringify(target.map(s => s.id)) });
    if (res && res.ok) { toast(`Blokir ${res.count} akun dibuka.`, 'success'); await muat(false); }
    else toast('Gagal membuka blokir: ' + ((res && res.error) || 'Tempel ulang Code.gs terbaru di Mode Server.'), 'error');
  });

  return {
    buka, tutup, muat, blokir, buka1, blokirSemua, bukaSemua,
    kelasUbah(v) { S.kelas = v || ''; gambar(); },
    cariUbah(v) { S.cari = v || ''; gambar(); const i = $('bu-cari'); if (i) { i.focus(); const n = i.value.length; try { i.setSelectionRange(n, n); } catch (e) { } } }
  };
})();
