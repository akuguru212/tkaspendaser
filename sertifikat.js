/* ============================================================================
   SERTIFIKAT SISWA KELAS 9 (v43z180, diperbaiki v43z188) — menu "Sertifikat" di Portal Guru dan Portal Siswa
   SUMBER NILAI (v43z188): nilai di sertifikat adalah hasil UJIAN ASLI Literasi dan Numerasi (rekap nilai ujian di server),
   BUKAN riwayat latihan siswa. Sumbernya sama dengan menu Leaderboard: getDaftarUjian + getRekapNilai. Ujian yang judulnya
   (atau kategorinya) memuat kata Literasi / Numerasi dikelompokkan menjadi "Tes 1", "Tes 2", ... (pengaturan "Atur Tes" di
   Leaderboard ikut dipakai bila ada di browser ini). Bila satu ujian dikerjakan lebih dari sekali, dipakai nilai TERTINGGI.
   Sesi yang diblokir / ditandai terlalu cepat tidak dihitung.
   ALUR
   1. Guru membuka Portal Guru > Sertifikat, mengisi PENANDATANGAN (nama, NIP PPPK, jabatan, kota, tanggal, TTD gambar/unggah,
      cap guru otomatis) dan memilih KATEGORI. Tiap kategori punya desain mewah sendiri.
   2. Halaman menghitung siswa yang BERHAK = siswa kelas 9 (awalan kelas bisa diubah) yang LULUS SEMUA ujian Literasi & Numerasi
      yang dihitung (nilai terbaik tiap ujian >= nilai lulus). Kategori lain mengambil dari siswa yang lulus semua ujian.
   3. Guru menekan "Terbitkan ke Siswa" (menyimpan daftar penerima) dan mengaktifkan sakelar "Aktif untuk siswa".
      Siswa baru bisa melihat/mengunduh sertifikatnya setelah guru mengaktifkan.
   4. Siswa membuka Portal Siswa > Sertifikat: pratinjau + unduh PDF. Guru juga bisa mengunduh PDF per siswa atau ZIP semuanya.
   KATEGORI BAWAAN: Rata-rata Nilai Tertinggi, Nilai Literasi Tertinggi, Nilai Numerasi Tertinggi, Peningkatan Nilai Terbesar,
   Nilai Sempurna, Peserta Literasi & Numerasi. Guru bisa menambah KATEGORI KHUSUS (nama + keterangan + desain + pilih penerima).
   Server: aksi getSertifikatGuru, simpanSertifikat, getSertifikatSaya (Code.gs). Sejak v43z189 simpanSertifikat (bagian penerima) memverifikasi
   ulang nilai tiap penerima terhadap sheet sesi (sertVerifikasi_). Mesin gambar: sertifikat-gambar.js.
   Dimuat SETELAH latihan-guru.js, leaderboard-kecuali.js dan sertifikat-gambar.js.
   ============================================================================ */
'use strict';
const Sertifikat = (function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => escapeHtml_(String(s == null ? '' : s));
  const norm = (t) => String(t == null ? '' : t).trim().toLowerCase().replace(/\s+/g, ' ');
  const G = () => SertifikatGambar;
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const fmt = (n) => r2(n).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const BULAN_ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const KATEGORI_BERPERINGKAT = { rata: 1, literasi: 1, numerasi: 1, maju: 1 };

  const KATEGORI_BAWAAN = [
    { id: 'rata', nama: 'Rata-rata Nilai Tertinggi', tipe: 'rata', gaya: 'kerajaan', palet: 'navy', jumlah: 3, aktif: true, deskripsi: '', syarat: 'lulus' },
    { id: 'literasi', nama: 'Nilai Literasi Tertinggi', tipe: 'literasi', gaya: 'deco', palet: 'zamrud', jumlah: 3, aktif: true, deskripsi: '', syarat: 'lulus' },
    { id: 'numerasi', nama: 'Nilai Numerasi Tertinggi', tipe: 'numerasi', gaya: 'cincin', palet: 'ametis', jumlah: 3, aktif: true, deskripsi: '', syarat: 'lulus' },
    { id: 'peserta', nama: 'Peserta Literasi & Numerasi', tipe: 'peserta', gaya: 'gelombang', palet: 'safir', jumlah: 0, aktif: true, deskripsi: '', syarat: 'selesai' },
    { id: 'maju', nama: 'Peningkatan Nilai Terbesar', tipe: 'maju', gaya: 'damask', palet: 'rubi', jumlah: 3, aktif: true, deskripsi: '', syarat: 'lulus' },
    { id: 'sempurna', nama: 'Nilai Sempurna', tipe: 'sempurna', gaya: 'kerajaan', palet: 'malam', jumlah: 0, aktif: true, deskripsi: '', syarat: 'lulus' }
  ];
  const HURUF = { klasik: 'Klasik (Playfair + Great Vibes)', anggun: 'Anggun (Cinzel + Pinyon Script)', modern: 'Modern (Montserrat + Playfair)' };
  const HIASAN = { medali: 'Medali + pita + laurel', segel: 'Segel emas bulat', tanpa: 'Tanpa medali (garis hias)' };
  const KUSTOM_BAWAAN = { utama: '#10264d', aksen: '#c9a24a', kertas: '#fbf6e9', gelap: false };
  function lengkapiKat(k) {
    const L = G().LEGACY[k.tema]; if (!k.gaya) k.gaya = L ? L[0] : 'kerajaan'; if (!k.palet) k.palet = L ? L[1] : 'navy';
    if (!G().GAYA[k.gaya]) k.gaya = 'kerajaan'; if (k.palet !== 'kustom' && !G().PALET[k.palet]) k.palet = 'navy';
    k.huruf = HURUF[k.huruf] ? k.huruf : 'klasik'; k.medali = HIASAN[k.medali] ? k.medali : 'medali'; k.judul = String(k.judul || 'SERTIFIKAT').slice(0, 30);
    k.kustom = Object.assign({}, KUSTOM_BAWAAN, k.kustom || {}); k.syarat = k.syarat === 'selesai' || k.syarat === 'lulus' ? k.syarat : (k.tipe === 'peserta' ? 'selesai' : 'lulus');
    delete k.tema; return k;
  }

  const KETERANGAN_TIPE = {
    rata: 'Peringkat berdasarkan rata-rata nilai ujian asli Literasi dan Numerasi (nilai terbaik tiap ujian; nilai sama: yang lebih cepat mengerjakan).',
    literasi: 'Peringkat berdasarkan nilai ujian asli Literasi (rata-rata bila ada beberapa tes).',
    numerasi: 'Peringkat berdasarkan nilai ujian asli Numerasi (rata-rata bila ada beberapa tes).',
    maju: 'Peringkat berdasarkan kenaikan nilai terbesar dari tes pertama hingga tes terakhir yang diikuti (butuh minimal 2 tes).',
    sempurna: 'Semua siswa yang pernah meraih nilai 100 pada ujian asli Literasi atau Numerasi.',
    peserta: 'Semua peserta yang telah mengikuti seluruh ujian Literasi dan Numerasi (syarat bisa diubah: lulus atau cukup mengikuti).',
    kustom: 'Kategori khusus: Anda memilih penerimanya sendiri.'
  };

  // ---------------- keadaan ----------------
  const R = { guruId: null, set: null, gambar: { ttd: '' }, penerima: [], ujian: [], siswa: [], rekap: {}, dimuat: false, memuat: false, waktu: 0, tab: 'penerima', filterKat: '', cari: '', hasil: null, galat: '' };
  const S = { data: null, memuat: false, galat: '', waktu: 0, el: null };

  // ---------------- tanggal & teks ----------------
  const hariIni = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  function tahunPelajaran(d) { d = d || new Date(); const y = d.getFullYear(); return d.getMonth() >= 6 ? y + '/' + (y + 1) : (y - 1) + '/' + y; }
  function tglIndo(iso) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return String(iso || '');
    return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function nomorBaru(set, urut) {
    const d = new Date(); return String(urut).padStart(3, '0') + '/' + (set.awalan || 'SERT-LITNUM') + '/' + BULAN_ROMAWI[d.getMonth()] + '/' + d.getFullYear();
  }
  function namaBerkasAman(s) { return String(s || '').replace(/[^\w\s.-]+/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'berkas'; }
  const klon = (o) => JSON.parse(JSON.stringify(o));

  // ---------------- pengaturan ----------------
  function setBawaan() {
    const u = (typeof state !== 'undefined' && state.user) || {};
    return {
      versi: 2, aturTes: {}, aktif: false, kelas: '9', nilaiLulus: 60, pakaiLulusPaket: true, paketKecuali: [],
      program: 'Ujian Literasi dan Numerasi', tp: tahunPelajaran(), sekolah: 'SMP Negeri 2 Seririt', kop2: '', kota: 'Seririt', tanggal: hariIni(),
      guruNama: u.nama || '', guruNip: '', labelNip: 'NIP PPPK', jabatan: 'Guru Mata Pelajaran', logo: true,
      cap: { tampil: true, bentuk: 'bulat', warna: 'biru' }, awalan: 'SERT-LITNUM', nomorTerakhir: 0, terbit: '', kategori: klon(KATEGORI_BAWAAN).map(lengkapiKat)
    };
  }
  function gabungSet(tersimpan) {
    const b = setBawaan(); if (!tersimpan || typeof tersimpan !== 'object') return b;
    const o = Object.assign({}, b, tersimpan); o.cap = Object.assign({}, b.cap, tersimpan.cap || {});
    o.paketKecuali = Array.isArray(o.paketKecuali) ? o.paketKecuali : [];
    const ada = Array.isArray(tersimpan.kategori) ? tersimpan.kategori : null;
    let kat = (ada ? ada.filter((k) => k && k.id) : b.kategori).map(lengkapiKat);
    // MIGRASI v43z188: pengaturan lama (berbasis latihan) -> berbasis ujian asli Literasi & Numerasi
    if (!(Number(tersimpan.versi) >= 2)) {
      o.versi = 2; o.paketKecuali = []; // id paket latihan lama tidak relevan lagi
      if (o.program === 'Latihan Soal TKA') o.program = 'Ujian Literasi dan Numerasi';
      if (o.awalan === 'SERT-LAT' && !(Number(o.nomorTerakhir) > 0)) o.awalan = 'SERT-LITNUM';
      if (ada) {
        kat = kat.filter((k) => k.tipe !== 'rajin'); // "Siswa Terajin" (jumlah percobaan latihan) tidak berlaku untuk ujian asli
        kat.forEach((k) => { if (k.tipe === 'peserta' && k.nama === 'Peserta Latihan TKA') k.nama = 'Peserta Literasi & Numerasi'; });
        ['literasi', 'numerasi'].forEach((t) => { if (!kat.some((k) => k.tipe === t)) { const bw = b.kategori.find((k) => k.tipe === t); if (bw) { const i = kat.findIndex((k) => k.tipe === (t === 'numerasi' ? 'literasi' : 'rata')); kat.splice(i >= 0 ? i + 1 : kat.length, 0, klon(bw)); } } });
      }
    }
    o.kategori = kat;
    return o;
  }
  const bacaJson = (s, cadangan) => { try { const v = JSON.parse(s); return v == null ? cadangan : v; } catch (e) { return cadangan; } };

  // ---------------- perhitungan penerima (sisi guru) ----------------
  function sesuaiKelas(kelas, set) {
    const k = norm(kelas); if (!k) return false;
    const awalan = String(set.kelas || '9').split(',').map(norm).filter(Boolean);
    return awalan.some((a) => k.indexOf(a) === 0 || (a === '9' && /^ix\b/.test(k)));
  }
  // Siswa yang akunnya SEDANG diblokir otomatis karena mengerjakan terlalu cepat tidak mendapat sertifikat; kembali setelah blokir dibuka.
  function blokirTerlaluCepat(s) { return !!(s && s.blokir && /^\s*Terdeteksi mengerjakan soal tidak serius/i.test(String(s.blokirAlasan || ''))); }
  // ---- pengelompokan ujian -> Tes 1, Tes 2, ... (aturan sama dengan Leaderboard) ----
  function jenisDari(teks) {
    const t = norm(teks), a = t.indexOf('literasi'), b = t.indexOf('numerasi');
    if (a < 0 && b < 0) return '';
    if (a >= 0 && b >= 0) return a < b ? 'literasi' : 'numerasi';
    return a >= 0 ? 'literasi' : 'numerasi';
  }
  function labelTes(judul) {
    let t = String(judul || '').replace(/literasi|numerasi/gi, ' ');
    t = t.replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/^[\s\-–—:|\/,_.]+|[\s\-–—:|\/,_.]+$/g, '').trim();
    t = t.replace(/[+&]?\s*\b(survei\s+karakter|survei|sulingjar)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/^[\s+&\-–—:|\/,_.]+|[\s+&\-–—:|\/,_.]+$/g, '').trim();
    const m = t.match(/^\(?\s*(\d+)\s*\)?$/); if (m) return 'Rerata Litnum ' + m[1];
    return t || 'Tes';
  }
  // pengaturan manual "Atur Tes" milik Leaderboard (tersimpan di browser ini) ikut dihormati agar sertifikat sejalan dengan Leaderboard
  function aturLokal() { try { return JSON.parse(localStorage.getItem('cbt_leaderboard_atur_v1:' + ((typeof state !== 'undefined' && state.user && state.user.id) || '')) || '{}') || {}; } catch (e) { return {}; } }
  // pengelompokan tes yang dipakai: pengaturan Leaderboard di browser ini bila ada; bila tidak (mis. browser/perangkat lain) pakai salinan yang tersimpan di server (R.set.aturTes)
  function aturLeaderboard() { const l = aturLokal(); if (Object.keys(l).length) return l; return (R.set && R.set.aturTes && typeof R.set.aturTes === 'object') ? R.set.aturTes : {}; }
  // salinan ringkas (hanya jenis/tes) yang ikut disimpan ke server bersama pengaturan sertifikat
  function salinAturTes() {
    const a = aturLeaderboard(), o = {}, milik = R.idUjian || null;
    Object.keys(a).forEach((id) => { if (milik && !milik[id]) return; const v = a[id] || {}, r = {}; if (v.jenis) r.jenis = String(v.jenis); if (v.tes) r.tes = String(v.tes); if (r.jenis || r.tes) o[id] = r; });
    return o;
  }
  function susunUjian(daftar) {
    const atur = aturLeaderboard(), out = [];
    (daftar || []).forEach((u) => {
      const ov = atur[u.id] || {}; if (ov.jenis === 'abaikan') return;
      const jenis = ov.jenis || jenisDari(u.judul) || jenisDari(u.kategori); if (jenis !== 'literasi' && jenis !== 'numerasi') return;
      const label = ov.tes ? 'Tes ' + ov.tes : labelTes(u.judul), key = ov.tes ? 'n:' + ov.tes : 'a:' + norm(label);
      const lat = String(u.latihan == null ? '' : u.latihan).trim().toLowerCase(); // Ujian.latihan = ujian yang SAMA dijadikan bahan latihan; nilai ujian aslinya (sheet sesi) tetap yang dipakai
      out.push({ id: String(u.id), judul: String(u.judul || ''), jenis, tes: key, tesLabel: label, nilaiLulus: Number(u.nilai_lulus) || 0, waktu: Date.parse(u.mulai) || 0, dijadikanLatihan: lat === '1' || lat === 'true' || lat === 'ya', miripLatihan: /\b(latihan|uji ?coba|simulasi|try ?out|percobaan)\b/i.test(String(u.judul || '')) });
    });
    const semuaAngka = out.every((x) => /\d/.test(x.tesLabel)), angka = (x) => { const m = String(x.tesLabel).match(/\d+/); return m ? parseFloat(m[0]) : 0; };
    const awal = {}; out.forEach((x) => { if (x.waktu && (!awal[x.tes] || x.waktu < awal[x.tes])) awal[x.tes] = x.waktu; });
    out.sort((a, b) => {
      if (a.tes !== b.tes) return semuaAngka ? ((angka(a) - angka(b)) || String(a.tesLabel).localeCompare(String(b.tesLabel), 'id')) : (((awal[a.tes] || 0) - (awal[b.tes] || 0)) || String(a.tesLabel).localeCompare(String(b.tesLabel), 'id'));
      return (a.jenis === b.jenis ? 0 : (a.jenis === 'literasi' ? -1 : 1)) || String(a.judul).localeCompare(String(b.judul), 'id', { numeric: true });
    });
    return out;
  }
  // nilai TERBAIK tiap siswa pada tiap ujian (sesi selesai, bukan diblokir/ditandai terlalu cepat); seri nilai -> yang lebih cepat
  function nilaiTerbaik(paket) {
    const best = {};
    paket.forEach((u) => (R.rekap[u.id] || []).forEach((r) => {
      if (String(r.status) !== 'selesai' || r.ditandai || !r.siswaId) return;
      if (r.nilai === '' || r.nilai == null) return; const n = Number(r.nilai); if (isNaN(n)) return;
      let d = (Date.parse(r.selesai) - Date.parse(r.mulai)) / 1000; if (!isFinite(d) || d < 0) d = null;
      const k = String(r.siswaId) + '|' + u.id, b = best[k];
      if (!b || n > b.n || (n === b.n && d != null && (b.d == null || d < b.d))) best[k] = { n, d };
    }));
    return best;
  }
  function hitungSemua() {
    const set = R.set, paket = R.ujian.filter((u) => set.paketKecuali.indexOf(u.id) < 0);
    const ambang = (u) => (set.pakaiLulusPaket && Number(u.nilaiLulus) > 0) ? Number(u.nilaiLulus) : Number(set.nilaiLulus) || 0;
    // siswa yang dikecualikan dari Leaderboard (curang / tidak jujur) otomatis TIDAK mendapat sertifikat apa pun
    const kc = (typeof LbKecuali !== 'undefined') ? LbKecuali.kunciSet() : new Set();
    const sesuai = R.siswa.filter((s) => !s.nonaktif && sesuaiKelas(s.kelas, set)), target = sesuai.filter((s) => !kc.has('id:' + s.id) && !blokirTerlaluCepat(s)), nKecuali = sesuai.length - target.length;
    const best = nilaiTerbaik(paket), rata = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    const tesKeys = []; paket.forEach((u) => { if (tesKeys.indexOf(u.tes) < 0) tesKeys.push(u.tes); });
    const semua = target.map((s) => {
      let lulusSemua = paket.length > 0, selesaiSemua = paket.length > 0, sempurna = 0; const L = [], N = [], W = [], akhirTes = [];
      paket.forEach((u) => {
        const b = best[s.id + '|' + u.id]; if (!b) { lulusSemua = false; selesaiSemua = false; return; }
        (u.jenis === 'literasi' ? L : N).push(b.n); W.push(b.d);
        if (b.n < ambang(u)) lulusSemua = false;
        if (b.n >= 100) sempurna++;
      });
      tesKeys.forEach((tk) => { // nilai akhir tiap tes = rata-rata Literasi & Numerasi tes itu (urut tes)
        const v = paket.filter((u) => u.tes === tk && best[s.id + '|' + u.id]).map((u) => best[s.id + '|' + u.id].n); if (v.length) akhirTes.push(rata(v));
      });
      const lit = rata(L), num = rata(N), ada = []; if (lit != null) ada.push(lit); if (num != null) ada.push(num);
      const akhir = ada.length ? rata(ada) : 0, wkt = (W.length && W.every((v) => v != null)) ? rata(W) : null;
      const naik = akhirTes.length >= 2 ? akhirTes[akhirTes.length - 1] - akhirTes[0] : 0;
      return { s, lulus: lulusSemua, selesai: selesaiSemua, rata: akhir, lit, num, wkt, jumlahTes: akhirTes.length, sempurna, naik, adaNaik: akhirTes.length >= 2 };
    });
    const lulusAll = semua.filter((x) => x.lulus), selesaiAll = semua.filter((x) => x.selesai);
    const penerima = []; const nomorLama = {}; R.penerima.forEach((p) => { nomorLama[p.s + '|' + p.c] = p.no; });
    const tambah = (k, x, r, m) => penerima.push({ s: String(x.s.id), n: String(x.s.nama || ''), k: String(x.s.kelas || ''), nisn: String(x.s.nisn || ''), c: k.id, r: r || 0, m: r2(m), li: x.lit == null ? null : r2(x.lit), nu: x.num == null ? null : r2(x.num), e: [paket.length, x.jumlahTes, r2(x.naik), x.sempurna, 0], no: nomorLama[x.s.id + '|' + k.id] || '' });
    const peringkat = (k, daftar, urut, sama, nilai) => {
      const maks = Math.max(1, Number(k.jumlah) || 3); const d = daftar.slice().sort(urut); let rank = 0;
      d.forEach((x, i) => { if (i === 0 || !sama(d[i - 1], x)) rank = i + 1; if (rank <= maks) tambah(k, x, rank, nilai(x)); });
    };
    const wk = (w) => (w == null || isNaN(w)) ? Infinity : Math.round(w), cmpW = (a, b) => { const x = wk(a.wkt), y = wk(b.wkt); return x === y ? 0 : (x < y ? -1 : 1); };
    const nm = (a, b) => String(a.s.nama).localeCompare(String(b.s.nama), 'id');
    set.kategori.filter((k) => k.aktif).forEach((k) => {
      const dasar = k.syarat === 'selesai' ? selesaiAll : lulusAll;
      if (k.tipe === 'rata') peringkat(k, dasar, (a, b) => (r2(b.rata) - r2(a.rata)) || cmpW(a, b) || nm(a, b), (a, b) => r2(a.rata) === r2(b.rata) && cmpW(a, b) === 0, (x) => x.rata);
      else if (k.tipe === 'literasi') peringkat(k, dasar.filter((x) => x.lit != null), (a, b) => (r2(b.lit) - r2(a.lit)) || cmpW(a, b) || nm(a, b), (a, b) => r2(a.lit) === r2(b.lit) && cmpW(a, b) === 0, (x) => x.lit);
      else if (k.tipe === 'numerasi') peringkat(k, dasar.filter((x) => x.num != null), (a, b) => (r2(b.num) - r2(a.num)) || cmpW(a, b) || nm(a, b), (a, b) => r2(a.num) === r2(b.num) && cmpW(a, b) === 0, (x) => x.num);
      else if (k.tipe === 'maju') peringkat(k, dasar.filter((x) => x.adaNaik && r2(x.naik) > 0), (a, b) => (r2(b.naik) - r2(a.naik)) || (r2(b.rata) - r2(a.rata)) || nm(a, b), (a, b) => r2(a.naik) === r2(b.naik) && r2(a.rata) === r2(b.rata), (x) => x.naik);
      else if (k.tipe === 'sempurna') dasar.filter((x) => x.sempurna > 0).sort(nm).forEach((x) => tambah(k, x, 0, x.sempurna));
      else if (k.tipe === 'peserta') dasar.slice().sort(nm).forEach((x) => tambah(k, x, 0, x.rata));
      else if (k.tipe === 'kustom') { const pilih = {}; (k.penerima || []).forEach((id) => { pilih[id] = 1; }); dasar.filter((x) => pilih[x.s.id]).sort(nm).forEach((x) => tambah(k, x, 0, x.rata)); }
    });
    const ambangPeta = {}, tesPeta = {}; paket.forEach((u) => { ambangPeta[u.id] = ambang(u); tesPeta[u.id] = u.tes; });
    // ujian yang patut dicek guru: judul mirip latihan/uji coba, atau BELUM ada satu pun nilai (membuat semua siswa gagal "lulus semua ujian")
    const adaNilai = {}; Object.keys(best).forEach((k) => { adaNilai[k.slice(k.indexOf('|') + 1)] = true; });
    const cek = []; paket.forEach((u) => { const a = []; if (u.miripLatihan) a.push('judulnya mirip latihan/uji coba'); if (!adaNilai[u.id]) a.push('belum ada siswa yang menyelesaikannya'); if (a.length) cek.push({ id: u.id, judul: u.judul, alasan: a.join(' dan ') }); });
    return { cek, paket, tes: tesKeys.length, urutTes: tesKeys, ambang: ambangPeta, tesPeta, target, semua, lulus: lulusAll, selesai: selesaiAll, penerima, nKecuali };
  }

  // ---------------- kalimat & data gambar ----------------
  function kalimat(k, a, set) {
    const prog = (set.program || 'Ujian Literasi dan Numerasi') + ' Tahun Pelajaran ' + (set.tp || '');
    const nu = a.e ? a.e[0] : 0;
    const rinci = (a.li != null && a.nu != null) ? ' (Literasi ' + fmt(a.li) + ' dan Numerasi ' + fmt(a.nu) + ')' : '';
    switch (k.tipe) {
      case 'rata': return 'atas prestasinya meraih Peringkat ke-' + a.r + ' dalam kategori ' + k.nama + ', dengan nilai rata-rata ' + fmt(a.m) + rinci + ' pada program ' + prog + '.';
      case 'literasi': return 'atas prestasinya meraih Peringkat ke-' + a.r + ' dalam kategori ' + k.nama + ', dengan nilai Literasi ' + fmt(a.m) + ' pada program ' + prog + '.';
      case 'numerasi': return 'atas prestasinya meraih Peringkat ke-' + a.r + ' dalam kategori ' + k.nama + ', dengan nilai Numerasi ' + fmt(a.m) + ' pada program ' + prog + '.';
      case 'maju': return 'atas peningkatan nilai terbesar Peringkat ke-' + a.r + ', dengan kenaikan ' + fmt(a.m) + ' poin dari tes pertama hingga tes terakhir pada program ' + prog + '.';
      case 'sempurna': return 'yang berhasil meraih nilai sempurna 100 pada ' + a.e[3] + ' ujian Literasi/Numerasi dalam program ' + prog + '.';
      case 'peserta': return 'yang telah mengikuti seluruh ' + nu + ' ujian Literasi dan Numerasi' + (k.syarat === 'lulus' ? ' dengan nilai lulus' : '') + ', dengan rata-rata nilai ' + fmt(a.m) + rinci + ', pada program ' + prog + '.';
      default: return 'atas ' + (k.deskripsi || 'prestasi dan dedikasinya') + ' pada program ' + prog + '.';
    }
  }
  function dataGambar(set, k, a, ttd) {
    return {
      gaya: k.gaya, palet: k.palet, kustom: k.kustom, huruf: k.huruf, medali: k.medali, judul: k.judul, tema: k.tema, label: k.nama, siswa: { nama: a.n, kelas: a.k, nisn: a.nisn }, peringkat: a.r || 0, kalimat: kalimat(k, a, set),
      sekolah: set.sekolah, kop2: set.kop2 || ('Program ' + set.program + ' Kelas ' + (String(set.kelas || '9').split(',')[0] || '9')),
      nomor: a.no, kota: set.kota, tanggal: tglIndo(set.tanggal), jabatan: set.jabatan, guruNama: set.guruNama, guruNip: set.guruNip, labelNip: set.labelNip,
      ttd: ttd || '', cap: { tampil: set.cap.tampil !== false, bentuk: set.cap.bentuk, warna: set.cap.warna, teksSekolah: String(set.sekolah || '').toUpperCase() }, logo: set.logo !== false
    };
  }
  const contohAward = (k) => ({ s: 'x', n: 'Nama Siswa Contoh', k: '9A', nisn: '0012345678', c: k.id, r: KATEGORI_BERPERINGKAT[k.tipe] ? 1 : 0, m: k.tipe === 'maju' ? 8.5 : 92.5, li: 90, nu: 95, e: [4, 2, 8.5, 2, 0], no: '001/' + (R.set && R.set.awalan || 'SERT-LITNUM') + '/' + BULAN_ROMAWI[new Date().getMonth()] + '/' + new Date().getFullYear() });

  // ---------------- PDF / ZIP ----------------
  async function kanvasKe(data, skala) { const c = document.createElement('canvas'); await G().render(c, data, { skala: skala || 1 }); return c; }
  async function pdfDari(daftarData, judul) {
    await muatPustaka_('jspdf'); const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    for (let i = 0; i < daftarData.length; i++) {
      const c = await kanvasKe(daftarData[i], 1); const img = c.toDataURL('image/jpeg', 0.92); c.width = c.height = 1;
      if (i > 0) doc.addPage('a4', 'landscape'); doc.addImage(img, 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
    }
    try { doc.setProperties({ title: judul || 'Sertifikat', subject: 'Sertifikat siswa', creator: 'CBT ANBK' }); } catch (e) { /* abaikan */ }
    return doc;
  }
  async function unduhPdf(set, k, a, ttd) {
    try {
      toast('Menyiapkan PDF sertifikat...', 'info');
      const doc = await pdfDari([dataGambar(set, k, a, ttd)], 'Sertifikat ' + k.nama + ' - ' + a.n);
      doc.save('Sertifikat_' + namaBerkasAman(k.nama) + '_' + namaBerkasAman(a.n) + '.pdf'); toast('PDF sertifikat diunduh.', 'success');
    } catch (e) { toast('Gagal membuat PDF: ' + ((e && e.message) || e), 'error'); }
  }
  async function unduhZip(set, daftar, ttd, namaZip) {
    if (!daftar.length) { toast('Tidak ada sertifikat untuk diunduh.', 'error'); return; }
    try {
      await muatPustaka_('jszip'); const zip = new JSZip();
      for (let i = 0; i < daftar.length; i++) {
        toast('Membuat PDF ' + (i + 1) + ' dari ' + daftar.length + '...', 'info');
        const { k, a } = daftar[i]; const doc = await pdfDari([dataGambar(set, k, a, ttd)], 'Sertifikat ' + k.nama + ' - ' + a.n);
        zip.file(namaBerkasAman(k.nama) + '/' + namaBerkasAman(a.k) + '/Sertifikat_' + namaBerkasAman(a.n) + '.pdf', doc.output('arraybuffer'));
      }
      const blob = await zip.generateAsync({ type: 'blob' }); unduhBlobBerkas_(blob, namaZip || 'Sertifikat.zip'); toast('ZIP sertifikat diunduh (' + daftar.length + ' berkas).', 'success');
    } catch (e) { toast('Gagal membuat ZIP: ' + ((e && e.message) || e), 'error'); }
  }

  // ---------------- jendela pratinjau ----------------
  function bukaPratinjau(data, judul, aksi) {
    tutupModal(); const m = document.createElement('div'); m.id = 'sert-modal'; m.className = 'sert-modal';
    m.innerHTML = '<div class="sert-modal-isi" role="dialog" aria-modal="true"><div class="sert-modal-kepala"><b>' + esc(judul || 'Pratinjau Sertifikat') + '</b><button type="button" class="sert-x" aria-label="Tutup" onclick="Sertifikat.tutupModal()"><i class="fa-solid fa-xmark"></i></button></div><div class="sert-modal-kanvas"><div class="sert-muat"><i class="fa-solid fa-spinner fa-spin"></i> Menggambar sertifikat...</div></div><div class="sert-modal-aksi">' + (aksi || '') + '</div></div>';
    m.addEventListener('click', (e) => { if (e.target === m) tutupModal(); }); document.body.appendChild(m); document.body.style.overflow = 'hidden';
    kanvasKe(data, 0.5).then((c) => { const w = m.querySelector('.sert-modal-kanvas'); if (!w) return; w.innerHTML = ''; c.className = 'sert-besar'; w.appendChild(c); }).catch((e) => { const w = m.querySelector('.sert-modal-kanvas'); if (w) w.innerHTML = '<div class="sert-muat">Gagal menggambar: ' + esc(e && e.message) + '</div>'; });
  }
  function tutupModal() { const m = $('sert-modal'); if (m) m.remove(); const p = $('sert-pad-modal'); if (p) p.remove(); document.body.style.overflow = ''; }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ($('sert-modal') || $('sert-pad-modal'))) tutupModal(); });

  // ============================================================================
  //  PORTAL GURU
  // ============================================================================
  async function muatRekap(ujian, popup) {
    const baru = {}; let i = 0, selesaiN = 0; const gagal = [];
    const kerja = async () => {
      while (i < ujian.length) {
        const u = ujian[i++]; let r = null;
        try { r = await api('getRekapNilai', { ujianId: u.id }); } catch (e) { r = null; }
        if (popup && ujian.length > 1 && window.MuatPopup) MuatPopup.kemajuan(popup, 'Memuat nilai ujian ' + Math.min(++selesaiN, ujian.length) + '/' + ujian.length, 'Memuat Sertifikat', 'fa-award');
        if (r && r.ok) baru[u.id] = r.data || []; else if (R.rekap[u.id]) baru[u.id] = R.rekap[u.id]; else gagal.push(u.judul);
      }
    };
    await Promise.all([kerja(), kerja(), kerja(), kerja()]);
    // jangan menghitung dari data sebagian: siswa bisa salah dianggap belum mengerjakan
    if (gagal.length) throw new Error('Nilai ujian gagal dimuat (' + gagal.slice(0, 3).join(', ') + (gagal.length > 3 ? ', ...' : '') + '). Tekan Segarkan untuk mencoba lagi.');
    R.rekap = baru;
  }
  async function muatDasar() {
    const [dl, rs, rg] = await Promise.all([api('getDaftarUjian', { guruId: state.user.id }), api('getDaftarSiswa', {}), api('getSertifikatGuru', { guruId: state.user.id }), (typeof LbKecuali !== 'undefined' ? LbKecuali.muat() : null)]);
    if (!dl || !dl.ok) throw new Error((dl && dl.error) || 'Gagal memuat daftar ujian.');
    if (!rs || !rs.ok) throw new Error((rs && rs.error) || 'Gagal memuat daftar siswa.');
    if (!rg || !rg.ok) throw new Error((rg && /tidak dikenal/i.test(rg.error || '')) ? 'Menu Sertifikat belum aktif di server. Tempel ulang Code.gs di Apps Script lalu deploy versi baru.' : ((rg && rg.error) || 'Gagal memuat pengaturan sertifikat.'));
    R.idUjian = {}; (dl.data || []).forEach((u) => { R.idUjian[String(u.id)] = 1; });
    R.set = gabungSet(bacaJson(rg.pengaturan, null)); R.ujian = susunUjian(dl.data || []); R.siswa = rs.data || [];
    const popup = window.MuatPopup ? MuatPopup.mulai('Memuat Sertifikat', 'Mengambil nilai ujian Literasi dan Numerasi', 'fa-award') : null;
    try { await muatRekap(R.ujian, popup); } finally { if (popup) MuatPopup.akhiri(popup); }
    R.gambar = Object.assign({ ttd: '' }, bacaJson(rg.gambar, {})); R.penerima = bacaJson(rg.penerima, []);
    if (!Array.isArray(R.penerima)) R.penerima = [];
  }
  async function muat(tombol) {
    if (R.memuat) return false;
    if (typeof state === 'undefined' || !state.user || state.user.role === 'siswa') return false;
    R.memuat = true; const btn = (tombol && tombol.classList) ? tombol : $('sg-segarkan'); if (btn) { btn.classList.add('sedang'); btn.setAttribute('aria-busy', 'true'); }
    try {
      if (R.guruId !== state.user.id) { R.guruId = state.user.id; R.dimuat = false; }
      await muatDasar(); R.dimuat = true; R.waktu = Date.now(); R.galat = ''; render();
    } catch (e) {
      R.galat = (e && e.message) || 'Gagal memuat.';
      if (!R.dimuat) { const c = $('sg-isi'); if (c) c.innerHTML = '<div class="sg-kosong">' + esc(R.galat) + '</div>'; } else toast(R.galat, 'error');
    } finally { R.memuat = false; if (btn) { btn.classList.remove('sedang'); btn.removeAttribute('aria-busy'); } }
    return true;
  }
  const buka = () => { if (!R.dimuat || Date.now() - R.waktu > 90000) muat(); else render(); };

  async function simpanBagian(bagian, isi, konteks) {
    const body = { guruId: state.user.id, bagian, isi: typeof isi === 'string' ? isi : JSON.stringify(isi) };
    if (konteks) body.konteks = JSON.stringify(konteks); // dipakai server untuk memverifikasi nilai penerima (lihat sertVerifikasi_ di Code.gs)
    const res = await api('simpanSertifikat', body);
    R.galatSimpan = (res && res.error) || '';
    if (!res || !res.ok) { toast((res && res.error) || 'Gagal menyimpan.', 'error'); return false; }
    return true;
  }
  const simpanSet = () => { R.set.aturTes = salinAturTes(); return simpanBagian('pengaturan', R.set); };

  // ---- banding hasil hitung terbaru vs sertifikat yang SUDAH TERBIT (sertifikat siswa adalah salinan saat terbit) ----
  const nilaiBanding = (v) => (v == null || v === '') ? null : r2(v);
  function bandingTerbit(h) {
    const terbit = {}, baru = {}; R.penerima.forEach((p) => { terbit[p.s + '|' + p.c] = p; }); h.penerima.forEach((p) => { baru[p.s + '|' + p.c] = p; });
    const katAda = {}; R.set.kategori.forEach((k) => { katAda[k.id] = k; });
    const nama = (p) => String(p.n || '?'), out = { baru: [], hilang: [], berubah: [], lama: 0, pernah: R.penerima.length > 0 };
    Object.keys(baru).forEach((k) => {
      const b = baru[k], t = terbit[k];
      if (!t) { out.baru.push(b); return; }
      if (t.li === undefined && t.nu === undefined) out.lama++; // format lama (berbasis latihan): belum membawa nilai Literasi/Numerasi
      if (nilaiBanding(t.m) !== nilaiBanding(b.m) || (t.r || 0) !== (b.r || 0) || nilaiBanding(t.li) !== nilaiBanding(b.li) || nilaiBanding(t.nu) !== nilaiBanding(b.nu)) out.berubah.push(b);
    });
    Object.keys(terbit).forEach((k) => { if (!baru[k]) out.hilang.push(terbit[k]); });
    out.total = out.baru.length + out.hilang.length + out.berubah.length; out.nama = nama;
    return out;
  }
  function htmlPeringatan(h) {
    const set = R.set, d = bandingTerbit(h), cuplik = (a) => { const u = []; a.forEach((p) => { const n = d.nama(p); if (u.indexOf(n) < 0) u.push(n); }); return u.slice(0, 5).map(esc).join(', ') + (u.length > 5 ? ' dan ' + (u.length - 5) + ' lainnya' : ''); };
    if (!d.pernah) return (set.aktif && h.penerima.length) ? '<div class="sg-info sg-peringatan"><i class="fa-solid fa-triangle-exclamation"></i><div><b>Sertifikat belum diterbitkan.</b> Sakelar <b>Aktif untuk siswa</b> sudah menyala, tetapi siswa belum melihat apa pun sampai Anda menekan <b>Terbitkan ke Siswa</b> (' + h.penerima.length + ' sertifikat siap).</div></div>' : '';
    if (!d.total) return '';
    const baris = [];
    if (d.lama) baris.push('<b>' + d.lama + '</b> sertifikat masih berformat lama (berbasis latihan), belum memuat nilai ujian asli.');
    if (d.berubah.length) baris.push('<b>' + d.berubah.length + '</b> sertifikat nilainya/peringkatnya berubah: ' + cuplik(d.berubah) + '.');
    if (d.baru.length) baris.push('<b>' + d.baru.length + '</b> sertifikat baru belum terbit: ' + cuplik(d.baru) + '.');
    if (d.hilang.length) baris.push('<b>' + d.hilang.length + '</b> sertifikat yang sudah terbit tidak lagi memenuhi syarat: ' + cuplik(d.hilang) + '.');
    return '<div class="sg-info sg-peringatan"><i class="fa-solid fa-triangle-exclamation"></i><div><b>Data terbaru berbeda dari sertifikat yang sudah diterbitkan.</b> Siswa masih melihat sertifikat lama sampai Anda menekan <b>Terbitkan ke Siswa</b> lagi.<ul>' + baris.map((x) => '<li>' + x + '</li>').join('') + '</ul></div></div>';
  }

  function htmlPeringatanUjian(h) {
    if (!h.cek.length) return '';
    return '<div class="sg-info sg-peringatan"><i class="fa-solid fa-triangle-exclamation"></i><div><b>Periksa ujian yang dihitung.</b> Sertifikat hanya memakai nilai <b>ujian asli</b>, tetapi ' + h.cek.length + ' ujian berikut patut dicek: <ul>' +
      h.cek.map((x) => '<li><b>' + esc(x.judul) + '</b>: ' + esc(x.alasan) + '.</li>').join('') + '</ul>Ujian yang belum dikerjakan siapa pun membuat <b>tidak ada siswa yang lulus semua ujian</b>. Bila ujian itu bukan bagian dari penilaian, kecualikan dari perhitungan. <button type="button" class="secondary" onclick="Sertifikat.kecualikanCek()" style="margin-top:.4rem"><i class="fa-solid fa-ban"></i> Kecualikan ujian di atas</button></div></div>';
  }
  async function kecualikanCek() {
    const h = hitungSemua(); if (!h.cek.length) return;
    const ya = await Dialog.konfirmasi({ judul: 'Kecualikan ' + h.cek.length + ' ujian?', tipe: 'info', ikon: 'fa-ban', pesan: 'Ujian berikut tidak akan dihitung untuk sertifikat:\n\n' + h.cek.map((x) => '- ' + x.judul).join('\n') + '\n\nAnda bisa mengaktifkannya lagi di tab Syarat & Teks.', teksYa: 'Kecualikan' });
    if (!ya) return;
    h.cek.forEach((x) => { if (R.set.paketKecuali.indexOf(x.id) < 0) R.set.paketKecuali.push(x.id); });
    if (await simpanSet()) { toast('Ujian dikecualikan dari perhitungan sertifikat.', 'success'); render(); }
  }

  // ---------- tampilan ----------
  function statHtml(label, nilai, kecil, warna) { return '<div class="sg-stat" style="--st:' + warna + '"><span>' + esc(label) + '</span><b>' + esc(nilai) + '</b><small>' + esc(kecil) + '</small></div>'; }
  function render() {
    const c = $('sg-isi'); if (!c || !R.set) return;
    const h = R.hasil = hitungSemua(); const set = R.set;
    const terbit = set.terbit ? new Date(set.terbit).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'Belum pernah';
    const tabs = [['penerima', 'Penerima', 'fa-users'], ['kategori', 'Kategori & Desain', 'fa-palette'], ['ttd', 'Penandatangan', 'fa-signature'], ['aturan', 'Syarat & Teks', 'fa-sliders']];
    c.innerHTML =
      '<div class="panel sg-atas"><div class="sg-aktif"><label class="sg-sakelar"><input type="checkbox" id="sg-aktif" ' + (set.aktif ? 'checked' : '') + ' onchange="Sertifikat.aturAktif(this.checked)"><span class="sg-geser"></span></label><div><b>Aktif untuk siswa</b><small>' + (set.aktif ? 'Siswa yang berhak dapat melihat dan mengunduh sertifikatnya di Portal Siswa.' : 'Nonaktif — menu Sertifikat siswa kosong sampai Anda mengaktifkan.') + '</small></div></div>' +
      '<div class="sg-aksi-atas"><button type="button" class="secondary btn-segarkan" id="sg-segarkan" onclick="Sertifikat.muat(this)"><i class="fa-solid fa-rotate"></i> Segarkan</button><button type="button" class="sg-primer" onclick="Sertifikat.terbitkan()"><i class="fa-solid fa-paper-plane"></i> Terbitkan ke Siswa</button></div></div>' +
      htmlPeringatanUjian(h) + htmlPeringatan(h) +
      '<div class="sg-stats">' + statHtml('Ujian asli dihitung', h.paket.length, h.tes + ' tes' + (R.ujian.length - h.paket.length ? ' · ' + (R.ujian.length - h.paket.length) + ' ujian dikecualikan' : ' · semua ujian Literasi & Numerasi'), '#2563eb') +
      statHtml('Siswa kelas ' + (set.kelas || '9'), h.target.length, 'akun aktif', '#7c3aed') + statHtml('Lulus semua ujian', h.lulus.length, h.selesai.length + ' siswa mengikuti semua ujian', '#198754') +
      statHtml('Sertifikat disiapkan', h.penerima.length, 'terbit terakhir: ' + terbit, '#d97706') + '</div>' +
      '<div class="sg-chips">' + tabs.map((t) => '<button type="button" class="sg-chip' + (R.tab === t[0] ? ' on' : '') + '" onclick="Sertifikat.ganti(\'' + t[0] + '\')"><i class="fa-solid ' + t[2] + '"></i> ' + t[1] + '</button>').join('') + '</div>' +
      '<div class="panel sg-panel" id="sg-badan"></div>';
    $('sg-badan').innerHTML = R.tab === 'kategori' ? htmlKategori() : R.tab === 'ttd' ? htmlTtd() : R.tab === 'aturan' ? htmlAturan() : htmlPenerima(h);
    if (R.tab === 'kategori') gambarMiniKategori(); if (R.tab === 'ttd') { gambarCapContoh(); }
  }
  function ganti(t) { R.tab = t; render(); }

  // ---- tab Penerima ----
  function daftarTersaring(h) {
    const kat = {}; R.set.kategori.forEach((k) => { kat[k.id] = k; }); const q = norm(R.cari);
    return h.penerima.filter((p) => (!R.filterKat || p.c === R.filterKat) && (!q || norm(p.n + ' ' + p.k).indexOf(q) >= 0)).map((p) => ({ k: kat[p.c], a: p })).filter((x) => x.k);
  }
  function htmlPenerima(h) {
    const set = R.set;
    if (!R.ujian.length) return '<div class="sg-kosong">Belum ada ujian Literasi/Numerasi. Buat ujian yang judulnya memuat kata <b>Literasi</b> atau <b>Numerasi</b> di <b>Kelola Ujian</b> (pengelompokan sama dengan menu Leaderboard), lalu siswa kelas 9 mengerjakannya. Nilai sertifikat diambil dari <b>hasil ujian asli</b>, bukan dari latihan.</div>';
    const d = daftarTersaring(h);
    const opsi = '<option value="">Semua kategori</option>' + set.kategori.filter((k) => k.aktif).map((k) => '<option value="' + esc(k.id) + '"' + (R.filterKat === k.id ? ' selected' : '') + '>' + esc(k.nama) + ' (' + h.penerima.filter((p) => p.c === k.id).length + ')</option>').join('');
    const baris = d.slice(0, 400).map((x, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + esc(x.a.n) + '</b></td><td>' + esc(x.a.k) + '</td><td>' + esc(x.k.nama) + '</td><td>' + (x.a.r ? '<span class="sg-lencana">Peringkat ' + x.a.r + '</span>' : '<span class="sg-lencana sg-abu">—</span>') + '</td><td>' + esc(ringkasNilai(x.k, x.a)) + '</td><td class="sg-aksi-sel"><button type="button" class="secondary" onclick="Sertifikat.pratinjau(' + h.penerima.indexOf(x.a) + ')"><i class="fa-solid fa-eye"></i> Lihat</button> <button type="button" class="secondary" onclick="Sertifikat.pdfGuru(' + h.penerima.indexOf(x.a) + ')"><i class="fa-solid fa-file-pdf"></i> PDF</button></td></tr>').join('');
    const belum = h.target.length - h.lulus.length;
    return '<div class="sg-info"><i class="fa-solid fa-circle-info"></i><div>Nilai diambil dari <b>hasil ujian asli Literasi dan Numerasi</b> (nilai tertinggi tiap ujian), <b>bukan</b> dari latihan siswa. Berhak = siswa kelas <b>' + esc(set.kelas) + '</b> yang <b>lulus semua ' + h.paket.length + ' ujian</b> (' + h.tes + ' tes; nilai terbaik ≥ nilai lulus); kategori Peserta Literasi &amp; Numerasi secara bawaan cukup <b>mengikuti semua ujian</b> (syarat tiap kategori bisa diubah). ' + (belum > 0 ? '<b>' + belum + '</b> siswa belum lulus semua ujian. ' : '') + (h.nKecuali > 0 ? '<b>' + h.nKecuali + '</b> siswa <b>dikecualikan dari Leaderboard / diblokir terlalu cepat</b> sehingga otomatis tidak mendapat sertifikat. ' : '') + 'Daftar di bawah dihitung dari data terbaru; tekan <b>Terbitkan ke Siswa</b> agar siswa melihat hasil ini.</div></div>' +
      '<div class="sg-filter"><select onchange="Sertifikat.pilihKat(this.value)">' + opsi + '</select><input type="search" placeholder="🔍 Cari nama / kelas..." value="' + esc(R.cari) + '" oninput="Sertifikat.cariNama(this.value)"><button type="button" class="secondary" onclick="Sertifikat.zipGuru()"><i class="fa-solid fa-file-zipper"></i> Unduh ZIP' + (R.filterKat ? ' (kategori ini)' : ' (semua)') + '</button></div>' +
      (d.length ? '<div class="sg-tabel-bungkus"><table class="sg-tabel"><thead><tr><th>#</th><th>Nama</th><th>Kelas</th><th>Kategori</th><th>Peringkat</th><th>Keterangan</th><th>Aksi</th></tr></thead><tbody>' + baris + '</tbody></table></div>' + (d.length > 400 ? '<p class="sg-kecil">Menampilkan 400 baris pertama dari ' + d.length + '. Gunakan filter untuk mempersempit.</p>' : '') : '<div class="sg-kosong">Belum ada siswa yang memenuhi syarat' + (R.filterKat || R.cari ? ' untuk filter ini' : '') + '.</div>');
  }
  function ringkasNilai(k, a) {
    const lu = (a.li != null && a.nu != null) ? ' · Lit ' + fmt(a.li) + ' · Num ' + fmt(a.nu) : '';
    switch (k.tipe) { case 'rata': return 'Rata-rata ' + fmt(a.m) + lu; case 'literasi': return 'Nilai Literasi ' + fmt(a.m); case 'numerasi': return 'Nilai Numerasi ' + fmt(a.m); case 'maju': return 'Naik ' + fmt(a.m) + ' poin (' + a.e[1] + ' tes)'; case 'sempurna': return a.e[3] + ' ujian bernilai 100'; case 'peserta': return 'Rata-rata ' + fmt(a.m) + lu; default: return 'Dipilih guru'; }
  }
  function pilihKat(v) { R.filterKat = v; render(); }
  function cariNama(v) { R.cari = v; clearTimeout(cariNama.t); cariNama.t = setTimeout(() => { const f = document.activeElement && document.activeElement.type === 'search'; render(); if (f) { const i = document.querySelector('#sg-badan input[type=search]'); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } } }, 250); }
  async function pratinjau(i) {
    const p = R.hasil.penerima[i]; if (!p) return; const k = R.set.kategori.find((x) => x.id === p.c);
    bukaPratinjau(dataGambar(R.set, k, p, R.gambar.ttd), k.nama + ' — ' + p.n, '<button type="button" class="sg-primer" onclick="Sertifikat.pdfGuru(' + i + ')"><i class="fa-solid fa-file-pdf"></i> Unduh PDF</button>');
  }
  function pdfGuru(i) { const p = R.hasil.penerima[i]; if (!p) return; unduhPdf(R.set, R.set.kategori.find((x) => x.id === p.c), p, R.gambar.ttd); }
  function zipGuru() {
    const d = daftarTersaring(R.hasil); unduhZip(R.set, d, R.gambar.ttd, 'Sertifikat_' + namaBerkasAman(R.filterKat ? (R.set.kategori.find((k) => k.id === R.filterKat) || {}).nama : 'Semua') + '.zip');
  }

  // ---- tab Kategori ----
  const opsi = (obj, nilai) => Object.keys(obj).map((x) => '<option value="' + x + '"' + (nilai === x ? ' selected' : '') + '>' + esc(typeof obj[x] === 'string' ? obj[x] : obj[x].nama) + '</option>').join('');
  function desainHtml(k, i) {
    const u = (f) => 'Sertifikat.ubahKat(' + i + ',\'' + f + '\',this.value)', c = k.kustom || KUSTOM_BAWAAN;
    return '<div class="sg-desain"><div class="sg-desain-h"><i class="fa-solid fa-palette"></i> Desain sertifikat</div>' +
      '<div class="sg-baris"><label>Gaya bingkai<select onchange="' + u('gaya') + '">' + opsi(G().GAYA, k.gaya) + '</select></label><label>Palet warna<select onchange="' + u('palet') + '">' + opsi(G().PALET, k.palet) + '<option value="kustom"' + (k.palet === 'kustom' ? ' selected' : '') + '>🎨 Warna sendiri…</option></select></label></div>' +
      (k.palet === 'kustom' ? '<div class="sg-baris sg-warna"><label>Utama<input type="color" value="' + esc(c.utama) + '" onchange="Sertifikat.ubahKat(' + i + ',\'kustom.utama\',this.value)"></label><label>Aksen logam<input type="color" value="' + esc(c.aksen) + '" onchange="Sertifikat.ubahKat(' + i + ',\'kustom.aksen\',this.value)"></label><label>Kertas<input type="color" value="' + esc(c.kertas) + '" onchange="Sertifikat.ubahKat(' + i + ',\'kustom.kertas\',this.value)"></label><label class="sg-cek"><input type="checkbox" ' + (c.gelap ? 'checked' : '') + ' onchange="Sertifikat.ubahKat(' + i + ',\'kustom.gelap\',this.checked)"> Latar gelap</label></div>' : '') +
      '<div class="sg-baris"><label>Huruf<select onchange="' + u('huruf') + '">' + opsi(HURUF, k.huruf) + '</select></label><label>Hiasan penghargaan<select onchange="' + u('medali') + '">' + opsi(HIASAN, k.medali) + '</select></label></div>' +
      '<div class="sg-baris"><label>Judul<input type="text" maxlength="30" value="' + esc(k.judul) + '" onchange="' + u('judul') + '"></label><label>Syarat penerima<select onchange="' + u('syarat') + '"><option value="lulus"' + (k.syarat === 'lulus' ? ' selected' : '') + '>Lulus semua ujian</option><option value="selesai"' + (k.syarat === 'selesai' ? ' selected' : '') + '>Mengikuti semua ujian</option></select></label></div></div>';
  }
  function htmlKategori() {
        const kartu = R.set.kategori.map((k, i) => {
      const kustom = k.tipe === 'kustom';
      return '<div class="sg-kartu' + (k.aktif ? '' : ' mati') + '" data-i="' + i + '"><div class="sg-mini"><canvas id="sg-mini-' + i + '" width="10" height="10"></canvas></div><div class="sg-kartu-isi">' +
        '<div class="sg-kartu-h"><label class="sg-sakelar kecil"><input type="checkbox" ' + (k.aktif ? 'checked' : '') + ' onchange="Sertifikat.ubahKat(' + i + ',\'aktif\',this.checked)"><span class="sg-geser"></span></label>' + (kustom ? '<input type="text" class="sg-nama" value="' + esc(k.nama) + '" maxlength="60" onchange="Sertifikat.ubahKat(' + i + ',\'nama\',this.value)">' : '<b>' + esc(k.nama) + '</b>') + '</div>' +
        '<p class="sg-kecil">' + esc(KETERANGAN_TIPE[k.tipe] || '') + '</p>' +
        desainHtml(k, i) + '<div class="sg-baris">' +
        (KATEGORI_BERPERINGKAT[k.tipe] ? '<label>Jumlah peringkat<input type="number" min="1" max="20" value="' + (Number(k.jumlah) || 3) + '" onchange="Sertifikat.ubahKat(' + i + ',\'jumlah\',this.value)"></label>' : '') + '</div>' +
        (kustom ? '<label class="sg-blok">Keterangan penghargaan<input type="text" maxlength="140" placeholder="mis. kerja sama tim yang luar biasa" value="' + esc(k.deskripsi) + '" onchange="Sertifikat.ubahKat(' + i + ',\'deskripsi\',this.value)"></label><div class="sg-baris"><button type="button" class="secondary" onclick="Sertifikat.pilihPenerima(' + i + ')"><i class="fa-solid fa-user-check"></i> Pilih penerima (' + (k.penerima || []).length + ')</button><button type="button" class="secondary sg-bahaya" onclick="Sertifikat.hapusKat(' + i + ')"><i class="fa-solid fa-trash"></i> Hapus</button></div>' : '') +
        '<div class="sg-baris"><button type="button" class="secondary" onclick="Sertifikat.lihatKat(' + i + ')"><i class="fa-solid fa-eye"></i> Pratinjau besar</button><button type="button" class="secondary" onclick="Sertifikat.acakKat(' + i + ')"><i class="fa-solid fa-dice"></i> Acak desain</button><button type="button" class="secondary" onclick="Sertifikat.gandakanKat(' + i + ')"><i class="fa-solid fa-clone"></i> Gandakan</button>' + (k.salinan && !kustom ? '<button type="button" class="secondary sg-bahaya" onclick="Sertifikat.hapusKat(' + i + ')"><i class="fa-solid fa-trash"></i> Hapus</button>' : '') + '</div></div></div>';
    }).join('');
    return '<div class="sg-kartu-grid">' + kartu + '</div><div class="sg-tombol-bawah"><button type="button" class="secondary" onclick="Sertifikat.tambahKat()"><i class="fa-solid fa-plus"></i> Tambah Kategori Khusus</button><button type="button" class="sg-primer" onclick="Sertifikat.simpanKategori()"><i class="fa-solid fa-floppy-disk"></i> Simpan Kategori</button></div>';
  }
  async function gambarMiniKategori() {
    for (let i = 0; i < R.set.kategori.length; i++) { await gambarMini(i); }
  }
  async function gambarMini(i) {
    const k = R.set.kategori[i], cv = $('sg-mini-' + i); if (!k || !cv) return;
    try { await G().render(cv, dataGambar(R.set, k, contohAward(k), R.gambar.ttd), { skala: 0.16 }); } catch (e) { /* abaikan */ }
  }
  function ubahKat(i, f, v) {
    const k = R.set.kategori[i]; if (!k) return;
    if (f === 'aktif') { k.aktif = !!v; render(); return; }
    if (f.indexOf('kustom.') === 0) { k.kustom = k.kustom || {}; k.kustom[f.slice(7)] = v; gambarMini(i); return; }
    if (f === 'jumlah') k.jumlah = Math.max(1, Math.min(20, parseInt(v, 10) || 3)); else if (f === 'nama') k.nama = String(v).trim() || k.nama; else if (f === 'judul') k.judul = String(v).trim().slice(0, 30) || 'SERTIFIKAT'; else k[f] = v;
    if (f === 'palet' || f === 'syarat') { render(); return; }
    gambarMini(i);
  }
  const pilihAcak = (a) => a[Math.floor(Math.random() * a.length)];
  function acakKat(i) {
    const k = R.set.kategori[i]; if (!k) return;
    k.gaya = pilihAcak(Object.keys(G().GAYA)); k.palet = pilihAcak(Object.keys(G().PALET)); k.huruf = pilihAcak(Object.keys(HURUF)); k.medali = pilihAcak(Object.keys(HIASAN)); render();
  }
  function gandakanKat(i) {
    const k = R.set.kategori[i]; if (!k) return; const b = klon(k); b.id = 'k' + Date.now().toString(36); b.nama = k.nama + ' (salinan)'; b.salinan = true; acakDesain(b);
    R.set.kategori.splice(i + 1, 0, b); render();
  }
  function acakDesain(k) { k.gaya = pilihAcak(Object.keys(G().GAYA)); k.palet = pilihAcak(Object.keys(G().PALET)); }
  function tambahKat() { R.set.kategori.push(lengkapiKat({ id: 'k' + Date.now().toString(36), nama: 'Kategori Khusus', tipe: 'kustom', gaya: pilihAcak(Object.keys(G().GAYA)), palet: pilihAcak(Object.keys(G().PALET)), jumlah: 0, aktif: true, deskripsi: '', penerima: [] })); render(); }
  async function hapusKat(i) {
    const k = R.set.kategori[i]; if (!k) return;
    const ya = await Dialog.konfirmasi({ judul: 'Hapus kategori?', tipe: 'warning', ikon: 'fa-trash', pesan: 'Kategori **' + k.nama + '** akan dihapus dari daftar. Sertifikat yang sudah diterbitkan tidak berubah sampai Anda menerbitkan ulang.', teksYa: 'Ya, Hapus' });
    if (!ya) return; R.set.kategori.splice(i, 1); render();
  }
  function lihatKat(i) { const k = R.set.kategori[i]; bukaPratinjau(dataGambar(R.set, k, contohAward(k), R.gambar.ttd), 'Pratinjau — ' + k.nama + ' (data contoh)'); }
  async function simpanKategori() {
    if (!(await simpanSet())) return; toast('Kategori disimpan.', 'success'); render();
  }
  function pilihPenerima(i) {
    const k = R.set.kategori[i]; const lulus = (k.syarat === 'selesai' ? R.hasil.selesai : R.hasil.lulus).slice().sort((a, b) => String(a.s.nama).localeCompare(String(b.s.nama), 'id')); const pilih = {}; (k.penerima || []).forEach((id) => { pilih[id] = 1; });
    tutupModal(); const m = document.createElement('div'); m.id = 'sert-modal'; m.className = 'sert-modal';
    m.innerHTML = '<div class="sert-modal-isi kecil" role="dialog" aria-modal="true"><div class="sert-modal-kepala"><b>Penerima — ' + esc(k.nama) + '</b><button type="button" class="sert-x" aria-label="Tutup" onclick="Sertifikat.tutupModal()"><i class="fa-solid fa-xmark"></i></button></div><p class="sg-kecil" style="margin:.2rem 1rem">Hanya siswa yang memenuhi syarat kategori ini yang bisa dipilih (' + lulus.length + ' siswa).</p><div class="sg-pilih-daftar">' +
      (lulus.length ? lulus.map((x) => '<label><input type="checkbox" value="' + esc(x.s.id) + '" ' + (pilih[x.s.id] ? 'checked' : '') + '> ' + esc(x.s.nama) + ' <small>' + esc(x.s.kelas) + '</small></label>').join('') : '<div class="sg-kosong">Belum ada siswa yang lulus semua ujian.</div>') +
      '</div><div class="sert-modal-aksi"><button type="button" class="sg-primer" id="sg-pilih-ok"><i class="fa-solid fa-check"></i> Simpan pilihan</button></div></div>';
    m.addEventListener('click', (e) => { if (e.target === m) tutupModal(); }); document.body.appendChild(m); document.body.style.overflow = 'hidden';
    $('sg-pilih-ok').onclick = () => { k.penerima = Array.prototype.slice.call(m.querySelectorAll('input:checked')).map((x) => x.value); tutupModal(); render(); };
  }

  // ---- tab Penandatangan ----
  const fl = (id, label, nilai, opsi) => { opsi = opsi || {}; return '<label class="sg-blok' + (opsi.lebar ? ' lebar' : '') + '">' + label + '<input type="' + (opsi.tipe || 'text') + '" id="sg-f-' + id + '" value="' + esc(nilai) + '" maxlength="' + (opsi.maks || 80) + '" ' + (opsi.ph ? 'placeholder="' + esc(opsi.ph) + '"' : '') + ' oninput="Sertifikat.segarCap()"></label>'; };
  function htmlTtd() {
    const s = R.set, ada = !!R.gambar.ttd;
    return '<div class="sg-form-grid"><div>' +
      '<h4 class="sg-h">Data penandatangan</h4>' + fl('guruNama', 'Nama guru (beserta gelar)', s.guruNama) + fl('labelNip', 'Label NIP', s.labelNip, { maks: 20, ph: 'NIP PPPK' }) + fl('guruNip', 'Nomor NIP', s.guruNip, { maks: 30, ph: 'mis. 198805122022211009' }) + fl('jabatan', 'Jabatan', s.jabatan) + fl('kota', 'Kota penerbitan', s.kota, { maks: 40 }) + fl('tanggal', 'Tanggal terbit', s.tanggal, { tipe: 'date' }) +
      '<h4 class="sg-h">Tanda tangan guru</h4><div class="sg-ttd-kotak" id="sg-ttd-kotak">' + (ada ? '<img src="' + esc(R.gambar.ttd) + '" alt="Tanda tangan">' : '<span>Belum ada tanda tangan</span>') + '</div>' +
      '<div class="sg-baris"><button type="button" class="secondary" onclick="Sertifikat.bukaPad()"><i class="fa-solid fa-pen-nib"></i> Gambar tanda tangan</button><label class="secondary sg-unggah"><i class="fa-solid fa-image"></i> Unggah gambar<input type="file" accept="image/*" onchange="Sertifikat.unggahTtd(this)"></label>' + (ada ? '<button type="button" class="secondary sg-bahaya" onclick="Sertifikat.hapusTtd()"><i class="fa-solid fa-trash"></i> Hapus</button>' : '') + '</div>' +
      '<p class="sg-kecil">Foto tanda tangan di kertas putih juga bisa: latar putihnya dihapus otomatis.</p></div><div>' +
      '<h4 class="sg-h">Cap guru (dibuat otomatis)</h4><label class="sg-cek"><input type="checkbox" id="sg-f-capTampil" ' + (s.cap.tampil !== false ? 'checked' : '') + ' onchange="Sertifikat.segarCap()"> Tampilkan cap pada sertifikat</label>' +
      '<div class="sg-baris"><label>Bentuk<select id="sg-f-capBentuk" onchange="Sertifikat.segarCap()"><option value="bulat"' + (s.cap.bentuk === 'bulat' ? ' selected' : '') + '>Bulat</option><option value="persegi"' + (s.cap.bentuk === 'persegi' ? ' selected' : '') + '>Persegi panjang</option></select></label><label>Warna tinta<select id="sg-f-capWarna" onchange="Sertifikat.segarCap()">' + [['biru', 'Biru'], ['ungu', 'Ungu'], ['merah', 'Merah'], ['hitam', 'Hitam']].map((w) => '<option value="' + w[0] + '"' + (s.cap.warna === w[0] ? ' selected' : '') + '>' + w[1] + '</option>').join('') + '</select></label></div>' +
      '<div class="sg-cap-kotak"><canvas id="sg-cap-contoh" width="10" height="10"></canvas></div><p class="sg-kecil">Cap memuat nama sekolah, jabatan, nama guru, dan NIP — mengikuti isian di samping. Nama sekolah bisa diubah di tab Syarat &amp; Teks.</p>' +
      '<div class="sg-baris"><button type="button" class="secondary" onclick="Sertifikat.lihatContoh()"><i class="fa-solid fa-eye"></i> Pratinjau sertifikat</button><button type="button" class="sg-primer" onclick="Sertifikat.simpanTtd()"><i class="fa-solid fa-floppy-disk"></i> Simpan</button></div></div></div>';
  }
  function bacaFormTtd() {
    const v = (id) => { const e = $('sg-f-' + id); return e ? e.value.trim() : ''; }; const s = R.set;
    s.guruNama = v('guruNama'); s.labelNip = v('labelNip') || 'NIP'; s.guruNip = v('guruNip'); s.jabatan = v('jabatan') || 'Guru'; s.kota = v('kota'); s.tanggal = v('tanggal') || hariIni();
    s.cap = { tampil: !!($('sg-f-capTampil') && $('sg-f-capTampil').checked), bentuk: ($('sg-f-capBentuk') || {}).value || 'bulat', warna: ($('sg-f-capWarna') || {}).value || 'biru' };
  }
  function gambarCapContoh() {
    const cv = $('sg-cap-contoh'); if (!cv) return; bacaFormTtd(); const s = R.set;
    const cap = G().buatCap({ bentuk: s.cap.bentuk, warna: s.cap.warna, sekolah: s.sekolah, nama: s.guruNama, nip: s.guruNip, labelNip: s.labelNip, jabatan: s.jabatan });
    cv.width = cap.width; cv.height = cap.height; cv.getContext('2d').drawImage(cap, 0, 0);
  }
  function segarCap() { clearTimeout(segarCap.t); segarCap.t = setTimeout(gambarCapContoh, 200); }
  async function simpanTtd() {
    bacaFormTtd(); if (!R.set.guruNama) { toast('Nama guru wajib diisi.', 'error'); return; }
    if (!(await simpanSet())) return; toast('Data penandatangan disimpan.', 'success');
  }
  function lihatContoh() { bacaFormTtd(); const k = R.set.kategori[0] || lengkapiKat(klon(KATEGORI_BAWAAN[0])); bukaPratinjau(dataGambar(R.set, k, contohAward(k), R.gambar.ttd), 'Pratinjau (data contoh)'); }

  // tanda tangan: gambar / unggah
  async function simpanGambarTtd(url) {
    if (url.length > 42000) { toast('Gambar tanda tangan terlalu besar. Coba gambar yang lebih sederhana.', 'error'); return false; }
    R.gambar.ttd = url; const ok = await simpanBagian('gambar', R.gambar); if (ok) { toast('Tanda tangan disimpan.', 'success'); bacaFormTtd(); render(); } return ok;
  }
  function pangkasDanKecilkan(cv, maksLebar) {
    const x = cv.getContext('2d'), d = x.getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = 0, y1 = 0;
    for (let y = 0; y < cv.height; y++) for (let xx = 0; xx < cv.width; xx++) if (d[(y * cv.width + xx) * 4 + 3] > 24) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0 || y1 <= y0) return null;
    const p = 6; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(cv.width - 1, x1 + p); y1 = Math.min(cv.height - 1, y1 + p);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, sk = Math.min(1, maksLebar / w), o = document.createElement('canvas'); o.width = Math.max(1, Math.round(w * sk)); o.height = Math.max(1, Math.round(h * sk));
    o.getContext('2d').drawImage(cv, x0, y0, w, h, 0, 0, o.width, o.height); return o;
  }
  function keUrlKecil(cv) {
    let lebar = 520, url = ''; for (let i = 0; i < 5; i++) { const o = pangkasDanKecilkan(cv, lebar); if (!o) return ''; url = o.toDataURL('image/png'); if (url.length <= 40000) return url; lebar = Math.round(lebar * 0.75); }
    return url;
  }
  function unggahTtd(input) {
    const f = input.files && input.files[0]; if (!f) return; if (!/^image\//.test(f.type)) { toast('Pilih berkas gambar.', 'error'); return; }
    const fr = new FileReader(); fr.onload = () => {
      const im = new Image(); im.onload = async () => {
        const sk = Math.min(1, 900 / im.width), cv = document.createElement('canvas'); cv.width = Math.round(im.width * sk); cv.height = Math.round(im.height * sk);
        const x = cv.getContext('2d'); x.drawImage(im, 0, 0, cv.width, cv.height); const dt = x.getImageData(0, 0, cv.width, cv.height), p = dt.data;
        for (let i = 0; i < p.length; i += 4) { // latar terang -> transparan; goresan -> tinta biru tua
          const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; let a = p[i + 3] * Math.max(0, Math.min(1, (225 - lum) / 90));
          p[i] = 11; p[i + 1] = 31; p[i + 2] = 77; p[i + 3] = a;
        }
        x.putImageData(dt, 0, 0); const url = keUrlKecil(cv); if (!url) { toast('Tanda tangan tidak terdeteksi pada gambar. Pastikan goresan terlihat jelas.', 'error'); return; }
        await simpanGambarTtd(url);
      }; im.onerror = () => toast('Gambar tidak bisa dibaca.', 'error'); im.src = fr.result;
    }; fr.readAsDataURL(f); input.value = '';
  }
  async function hapusTtd() {
    const ya = await Dialog.konfirmasi({ judul: 'Hapus tanda tangan?', tipe: 'warning', ikon: 'fa-trash', pesan: 'Tanda tangan guru dihapus dari sertifikat.', teksYa: 'Ya, Hapus' }); if (!ya) return;
    R.gambar.ttd = ''; if (await simpanBagian('gambar', R.gambar)) { bacaFormTtd(); render(); }
  }
  function bukaPad() {
    bacaFormTtd(); tutupModal(); const m = document.createElement('div'); m.id = 'sert-pad-modal'; m.className = 'sert-modal';
    m.innerHTML = '<div class="sert-modal-isi kecil" role="dialog" aria-modal="true"><div class="sert-modal-kepala"><b>Gambar tanda tangan</b><button type="button" class="sert-x" aria-label="Tutup" onclick="Sertifikat.tutupModal()"><i class="fa-solid fa-xmark"></i></button></div><p class="sg-kecil" style="margin:.2rem 1rem">Tanda tangani di kotak putih dengan jari atau mouse.</p><div class="sg-pad-bungkus"><canvas id="sg-pad" width="900" height="320"></canvas></div><div class="sert-modal-aksi"><button type="button" class="secondary" id="sg-pad-hapus"><i class="fa-solid fa-eraser"></i> Ulangi</button><button type="button" class="sg-primer" id="sg-pad-ok"><i class="fa-solid fa-check"></i> Simpan tanda tangan</button></div></div>';
    m.addEventListener('click', (e) => { if (e.target === m) tutupModal(); }); document.body.appendChild(m); document.body.style.overflow = 'hidden';
    const cv = $('sg-pad'), x = cv.getContext('2d'); let gambar = false, last = null, ada = false;
    const reset = () => { x.clearRect(0, 0, cv.width, cv.height); ada = false; };
    x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#0b1f4d';
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', (e) => { gambar = true; last = pos(e); cv.setPointerCapture(e.pointerId); x.lineWidth = 6; x.beginPath(); x.arc(last.x, last.y, 3, 0, 7); x.fillStyle = '#0b1f4d'; x.fill(); ada = true; });
    cv.addEventListener('pointermove', (e) => { if (!gambar) return; const p = pos(e), mid = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 }; const kec = Math.hypot(p.x - last.x, p.y - last.y); x.lineWidth = Math.max(3, 8 - kec / 9); x.beginPath(); x.moveTo(last.x, last.y); x.quadraticCurveTo(last.x, last.y, mid.x, mid.y); x.lineTo(p.x, p.y); x.stroke(); last = p; });
    ['pointerup', 'pointercancel'].forEach((ev) => cv.addEventListener(ev, () => { gambar = false; }));
    $('sg-pad-hapus').onclick = reset;
    $('sg-pad-ok').onclick = async () => { if (!ada) { toast('Belum ada goresan.', 'error'); return; } const url = keUrlKecil(cv); if (!url) { toast('Tanda tangan tidak terdeteksi.', 'error'); return; } tutupModal(); await simpanGambarTtd(url); };
  }

  // ---- tab Syarat & Teks ----
  function htmlAturan() {
    const s = R.set, h = R.hasil;
    const paket = R.ujian.map((u) => '<label class="sg-cek"><input type="checkbox" class="sg-paket" value="' + esc(u.id) + '" ' + (s.paketKecuali.indexOf(u.id) < 0 ? 'checked' : '') + '> ' + esc(u.tesLabel) + ' — <b>' + (u.jenis === 'literasi' ? 'Literasi' : 'Numerasi') + '</b>: ' + esc(u.judul) + (Number(u.nilaiLulus) > 0 ? ' <small>(lulus ≥ ' + u.nilaiLulus + ')</small>' : '') + (u.miripLatihan ? ' <small style="color:#b45309">(judul mirip latihan: pastikan ini ujian asli)</small>' : '') + (u.dijadikanLatihan ? ' <small>(juga dijadikan latihan siswa; yang dipakai tetap nilai ujian aslinya)</small>' : '') + '</label>').join('') || '<div class="sg-kosong">Belum ada ujian Literasi/Numerasi.</div>';
    return '<div class="sg-form-grid"><div><h4 class="sg-h">Syarat penerima</h4>' +
      fl('kelas', 'Awalan kelas yang berhak (pisahkan koma)', s.kelas, { maks: 40, ph: '9' }) + fl('nilaiLulus', 'Nilai lulus minimal tiap ujian', s.nilaiLulus, { tipe: 'number', maks: 3 }) +
      '<label class="sg-cek"><input type="checkbox" id="sg-f-pakaiLulusPaket" ' + (s.pakaiLulusPaket ? 'checked' : '') + '> Pakai nilai lulus (KKM) yang diatur pada tiap ujian (bila ada), selain itu pakai nilai di atas</label>' +
      '<h4 class="sg-h">Ujian Literasi &amp; Numerasi yang dihitung</h4><div class="sg-daftar-cek">' + paket + '</div><p class="sg-kecil">Hanya siswa yang lulus <b>semua ujian yang dicentang</b> yang mendapat sertifikat. Nilai diambil dari hasil ujian asli.</p></div><div>' +
      '<h4 class="sg-h">Teks pada sertifikat</h4>' + fl('sekolah', 'Nama sekolah', s.sekolah, { maks: 80 }) + fl('kop2', 'Baris kop (kosong = otomatis)', s.kop2, { maks: 90, ph: 'Program ' + s.program + ' Kelas ' + (s.kelas.split(',')[0] || '9') }) + fl('program', 'Nama program', s.program, { maks: 60 }) + fl('tp', 'Tahun pelajaran', s.tp, { maks: 12 }) + fl('awalan', 'Awalan nomor sertifikat', s.awalan, { maks: 20 }) +
      '<label class="sg-cek"><input type="checkbox" id="sg-f-logo" ' + (s.logo !== false ? 'checked' : '') + '> Tampilkan logo Tut Wuri Handayani &amp; sekolah</label>' +
      '<div class="sg-baris"><button type="button" class="sg-primer" onclick="Sertifikat.simpanAturan()"><i class="fa-solid fa-floppy-disk"></i> Simpan</button></div></div></div>';
  }
  async function simpanAturan() {
    const s = R.set, v = (id) => { const e = $('sg-f-' + id); return e ? e.value.trim() : ''; };
    s.kelas = v('kelas') || '9'; s.nilaiLulus = Math.max(0, Math.min(100, Number(v('nilaiLulus')) || 0)); s.pakaiLulusPaket = !!$('sg-f-pakaiLulusPaket').checked;
    s.paketKecuali = Array.prototype.slice.call(document.querySelectorAll('#sg-badan .sg-paket:not(:checked)')).map((x) => x.value);
    s.sekolah = v('sekolah') || 'SMP Negeri 2 Seririt'; s.kop2 = v('kop2'); s.program = v('program') || 'Ujian Literasi dan Numerasi'; s.tp = v('tp') || tahunPelajaran(); s.awalan = v('awalan') || 'SERT-LITNUM'; s.logo = !!$('sg-f-logo').checked;
    if (!(await simpanSet())) return; toast('Syarat & teks disimpan.', 'success'); render();
  }

  // ---- aktif & terbitkan ----
  async function aturAktif(nilai) {
    R.set.aktif = !!nilai; const ok = await simpanSet();
    if (!ok) { R.set.aktif = !nilai; render(); return; }
    toast(nilai ? 'Sertifikat diaktifkan untuk siswa.' : 'Sertifikat dinonaktifkan untuk siswa.', 'success');
    if (nilai && !R.penerima.length) toast('Belum ada daftar penerima yang diterbitkan. Tekan "Terbitkan ke Siswa".', 'info');
    render();
  }
  async function terbitkan() {
    const s = R.set, h = hitungSemua();
    if (!s.guruNama) { toast('Isi dulu nama guru di tab Penandatangan.', 'error'); ganti('ttd'); return; }
    if (!h.penerima.length) { toast('Belum ada siswa yang memenuhi syarat untuk diterbitkan.', 'error'); return; }
    const tanpaTtd = !R.gambar.ttd, tanpaNip = !s.guruNip;
    const ya = await Dialog.konfirmasi({ judul: 'Terbitkan sertifikat?', tipe: 'info', ikon: 'fa-paper-plane', pesan: '**' + h.penerima.length + ' sertifikat** untuk **' + new Set(h.penerima.map((p) => p.s)).size + ' siswa** akan diterbitkan.' + (tanpaTtd ? '\n\n⚠ Tanda tangan belum diisi.' : '') + (tanpaNip ? '\n\n⚠ NIP belum diisi.' : '') + (s.aktif ? '' : '\n\nSiswa baru dapat melihatnya setelah sakelar **Aktif untuk siswa** dinyalakan.') + '\n\nMenerbitkan ulang akan memperbarui daftar penerima (nomor sertifikat yang sudah ada tetap).', teksYa: 'Ya, Terbitkan' });
    if (!ya) return;
    let urut = Number(s.nomorTerakhir) || 0; h.penerima.forEach((p) => { if (!p.no) p.no = nomorBaru(s, ++urut); });
    const konteks = { paket: h.paket.map((u) => u.id), jenis: {}, tipe: {}, syarat: {}, kelas: String(s.kelas || '9'), kebijakan: { pakai: !!s.pakaiLulusPaket, nilai: Number(s.nilaiLulus) || 0 }, ambang: h.ambang, tes: h.tesPeta, urutTes: h.urutTes };
    h.paket.forEach((u) => { konteks.jenis[u.id] = u.jenis; }); s.kategori.forEach((k) => { konteks.tipe[k.id] = k.tipe; konteks.syarat[k.id] = k.syarat === 'selesai' ? 'selesai' : 'lulus'; });
    if (!(await simpanBagian('penerima', h.penerima, konteks))) {
      // server menolak karena nilainya tidak cocok (mis. ada siswa yang baru selesai ujian): muat ulang otomatis agar guru tidak perlu menebak
      if (String(R.galatSimpan).indexOf('Verifikasi nilai gagal') === 0) { R.memuat = false; await muat(); toast('Data nilai diperbarui dari server. Periksa daftar penerima, lalu terbitkan lagi.', 'error'); }
      return;
    }
    s.nomorTerakhir = urut; s.terbit = new Date().toISOString(); if (!(await simpanSet())) return;
    R.penerima = h.penerima; toast('Sertifikat diterbitkan (' + h.penerima.length + ').', 'success'); render();
  }

  // ============================================================================
  //  PORTAL SISWA
  // ============================================================================
  async function muatSiswa(paksa) {
    if (S.memuat) return; if (!paksa && S.data && Date.now() - S.waktu < 45000) return;
    S.memuat = true;
    try {
      const res = await api('getSertifikatSaya', { siswaId: state.user && state.user.id });
      if (!res || !res.ok) throw new Error((res && /tidak dikenal/i.test(res.error || '')) ? 'Menu Sertifikat belum aktif di server. Hubungi gurumu.' : ((res && res.error) || 'Gagal memuat sertifikat.'));
      S.data = res; S.galat = ''; S.waktu = Date.now();
    } catch (e) { S.galat = (e && e.message) || 'Gagal memuat.'; } finally { S.memuat = false; }
  }
  function daftarSiswa() {
    const out = []; ((S.data && S.data.data) || []).forEach((g) => {
      const set = gabungSet(g.set); (g.penerima || []).forEach((a) => { const k = set.kategori.find((x) => x.id === a.c) || lengkapiKat({ id: a.c, nama: 'Penghargaan', tipe: 'kustom', deskripsi: '' }); out.push({ set, k, a, ttd: g.ttd || '' }); });
    }); return out;
  }
  async function pasangSiswa(el) {
    S.el = el; if (!el) return; el.innerHTML = '<div class="sw-card sg-s-muat"><i class="fa-solid fa-spinner fa-spin"></i> Memuat sertifikat...</div>';
    await muatSiswa(false); if (S.el !== el || !el.isConnected) return; renderSiswa(el);
  }
  function renderSiswa(el) {
    if (S.galat && !S.data) { el.innerHTML = '<div class="sw-card sw-kosong"><i class="fa-solid fa-triangle-exclamation"></i>' + esc(S.galat) + '</div>'; return; }
    const daftar = daftarSiswa();
    if (!daftar.length) {
      const aktif = (S.data && S.data.aktif) || [];
      el.innerHTML = '<div class="sw-card sg-s-kosong"><i class="fa-solid fa-award"></i><b>Belum ada sertifikat untukmu</b><p>' + (aktif.length ? 'Sertifikat tersedia untuk siswa kelas <b>' + esc(aktif[0].kelas || '9') + '</b> yang <b>lulus semua ujian Literasi dan Numerasi</b> (nilai terbaik tiap ujian minimal <b>' + esc(aktif[0].nilaiLulus || 60) + '</b>). Nilainya diambil dari hasil ujian asli, bukan dari latihan. Kerjakan ujian dengan sungguh-sungguh, ya!' : 'Fitur sertifikat belum diaktifkan oleh gurumu. Setelah aktif, siswa kelas 9 yang lulus semua ujian Literasi dan Numerasi dapat mengunduh sertifikatnya di sini.') + '</p></div>';
      return;
    }
    el.innerHTML = '<div class="sg-s-info"><i class="fa-solid fa-champagne-glasses"></i><div><b>Selamat! Kamu mendapat ' + daftar.length + ' sertifikat.</b><span>Unduh PDF-nya untuk disimpan atau dicetak.</span></div>' + (daftar.length > 1 ? '<button type="button" class="sw-btn" onclick="Sertifikat.unduhSemuaSiswa()"><i class="fa-solid fa-file-zipper"></i> Unduh semua (ZIP)</button>' : '') + '</div><div class="sg-s-grid">' +
      daftar.map((x, i) => '<div class="sw-card sg-s-kartu"><div class="sg-s-mini"><canvas id="sg-s-mini-' + i + '" width="10" height="10"></canvas></div><div class="sg-s-isi"><b>' + esc(x.k.nama) + '</b><small>' + (x.a.r ? 'Peringkat ' + x.a.r + ' · ' : '') + 'No. ' + esc(x.a.no || '-') + '</small><div class="sg-s-aksi"><button type="button" class="sw-btn" onclick="Sertifikat.lihatSiswa(' + i + ')"><i class="fa-solid fa-eye"></i> Lihat</button><button type="button" class="sw-btn sg-s-primer" onclick="Sertifikat.pdfSiswa(' + i + ')"><i class="fa-solid fa-file-pdf"></i> Unduh PDF</button></div></div></div>').join('') + '</div>';
    (async () => { for (let i = 0; i < daftar.length; i++) { const cv = $('sg-s-mini-' + i); if (!cv) break; try { await G().render(cv, dataGambar(daftar[i].set, daftar[i].k, daftar[i].a, daftar[i].ttd), { skala: 0.2 }); } catch (e) { /* abaikan */ } } })();
  }
  // dipakai Portal Siswa: menu Sertifikat hanya tampil bila guru sudah mengaktifkan fitur untuk kelas siswa ini
  async function cekMenuSiswa() {
    try { await muatSiswa(false); } catch (e) { return false; }
    const d = S.data; if (!d || !d.ok) return false;
    if ((d.data || []).length) return true;
    const kelas = state.user && state.user.kelas; return (d.aktif || []).some((a) => sesuaiKelas(kelas, { kelas: a.kelas }));
  }
  function lihatSiswa(i) { const x = daftarSiswa()[i]; if (!x) return; bukaPratinjau(dataGambar(x.set, x.k, x.a, x.ttd), x.k.nama, '<button type="button" class="sg-primer" onclick="Sertifikat.pdfSiswa(' + i + ')"><i class="fa-solid fa-file-pdf"></i> Unduh PDF</button>'); }
  function pdfSiswa(i) { const x = daftarSiswa()[i]; if (x) unduhPdf(x.set, x.k, x.a, x.ttd); }
  async function unduhSemuaSiswa() {
    const d = daftarSiswa(); if (!d.length) return; const dasar = d[0];
    await unduhZip(dasar.set, d.map((x) => ({ k: x.k, a: x.a })), dasar.ttd, 'Sertifikat_' + namaBerkasAman((state.user && state.user.nama) || 'Siswa') + '.zip');
  }

  // ---------------- pasang ke menu guru ----------------
  const _gantiTab = UI.gantiTabGuru;
  UI.gantiTabGuru = function (tabId) { _gantiTab.call(UI, tabId); if (tabId === 'tab-sertifikat') buka(); };

  return { buka, muat, ganti, aturAktif, terbitkan, kecualikanCek, pilihKat, cariNama, pratinjau, pdfGuru, zipGuru, ubahKat, tambahKat, hapusKat, lihatKat, simpanKategori, pilihPenerima, segarCap, simpanTtd, lihatContoh, bukaPad, unggahTtd, hapusTtd, simpanAturan, tutupModal, pasangSiswa, cekMenuSiswa, acakKat, gandakanKat, lihatSiswa, pdfSiswa, unduhSemuaSiswa, kalimat, hitungSemua };
})();
