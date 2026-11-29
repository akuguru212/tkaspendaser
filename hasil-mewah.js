/* ============================================================================
   v43z99p — Efek Hasil Ujian & Hasil Survei (ikon ekspresi bergerak, konfeti, angka naik)
   Murni kosmetik: tidak mengubah nilai, kategori, pesan guru, atau alur aplikasi.
   Cara kerja: MutationObserver memantau #hasil-screen (muncul/hilang) dan #sv-body (isi hasil survei),
   sehingga app.js dan survei.js tidak perlu diubah.
   ============================================================================ */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let uid = 0;

  // ---------- kategori (sama dengan kategoriNilai_ di app.js) ----------
  function kodeDari(n) {
    n = Number(n) || 0;
    if (typeof kategoriNilai_ === 'function') { try { return kategoriNilai_(n).kode; } catch (e) { /* pakai bawaan */ } }
    return n >= 95 ? 'istimewa' : n >= 76.67 ? 'baik' : n >= 50 ? 'memadai' : 'kurang';
  }
  const WARNA = {
    istimewa: { c: '#7c3aed', c2: '#c4a1ff' },
    baik: { c: '#16a34a', c2: '#6ee7a0' },
    memadai: { c: '#d97706', c2: '#fbbf24' },
    kurang: { c: '#dc3545', c2: '#fda4af' }
  };
  const KONFETI = {
    istimewa: ['#ffd24d', '#fff3bf', '#7c3aed', '#c4a1ff', '#ff6fae', '#ffffff', '#3fb6ff', '#ffb02e'],
    baik: ['#ffd24d', '#fff3bf', '#16a34a', '#4ade80', '#3b82f6', '#ff6fae', '#ffffff', '#ffb02e'],
    memadai: ['#fbbf24', '#fde68a', '#f59e0b', '#fff7d6']
  };

  // ---------- ikon ekspresi (SVG sebaris, tanpa gambar eksternal) ----------
  function moodSvg(kode) {
    const u = 'hm' + (++uid);
    if (kode === 'istimewa') {
      const spark = (x, y, cls) => `<g transform="translate(${x} ${y})"><path class="hm-tw ${cls}" d="M0 -8Q1 -1 8 0Q1 1 0 8Q-1 1 -8 0Q-1 -1 0 -8Z" fill="#ffe27a" stroke="#e0a100" stroke-width=".6"/></g>`;
      return `<svg class="hm-mood hm-m-istimewa" viewBox="0 0 100 100" aria-hidden="true"><defs>
        <linearGradient id="${u}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".45" stop-color="#ffd24d"/><stop offset="1" stop-color="#c98a00"/></linearGradient></defs>
        ${spark(14, 24, 'a')}${spark(87, 18, 'b')}${spark(90, 62, 'c')}${spark(10, 66, 'd')}
        <g class="hm-body">
          <path d="M33 27H23Q21 47 38 51" fill="none" stroke="url(#${u}g)" stroke-width="5" stroke-linecap="round"/>
          <path d="M67 27H77Q79 47 62 51" fill="none" stroke="url(#${u}g)" stroke-width="5" stroke-linecap="round"/>
          <path d="M31 17H69V42Q69 63 50 66Q31 63 31 42Z" fill="url(#${u}g)" stroke="#b27a00" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M37 24V42Q37 54 45 58" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/>
          <path d="M50 27L53.2 34.4L61 35.2L55.2 40.4L56.9 48L50 44L43.1 48L44.8 40.4L39 35.2L46.8 34.4Z" fill="#fff8d6" stroke="#d9a21b" stroke-width=".9" stroke-linejoin="round"/>
          <rect x="45" y="66" width="10" height="9" fill="url(#${u}g)"/>
          <rect x="31" y="75" width="38" height="10" rx="3" fill="url(#${u}g)" stroke="#b27a00" stroke-width="1.2"/>
          <rect x="38" y="78.5" width="24" height="3" rx="1.5" fill="#8a5a00" opacity=".35"/>
          <ellipse class="hm-shine" cx="50" cy="40" rx="20" ry="22" fill="#fff" opacity=".2"/>
        </g></svg>`;
    }
    const kuning = `<radialGradient id="${u}f" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#fff2a8"/><stop offset=".55" stop-color="#ffd23f"/><stop offset="1" stop-color="#f0a500"/></radialGradient>`;
    const biru = `<radialGradient id="${u}f" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#f1f6ff"/><stop offset=".55" stop-color="#bcd1f3"/><stop offset="1" stop-color="#8aa9de"/></radialGradient>`;
    const dasar = `<circle cx="50" cy="50" r="40" fill="url(#${u}f)" stroke="rgba(120,70,0,.3)" stroke-width="1.5"/><ellipse cx="37" cy="29" rx="16" ry="8.5" fill="#fff" opacity=".4" transform="rotate(-20 37 29)"/>`;
    const mata = (y, rx, ry) => `<g class="hm-eyes"><ellipse cx="37" cy="${y}" rx="${rx}" ry="${ry}" fill="#3a2410"/><ellipse cx="63" cy="${y}" rx="${rx}" ry="${ry}" fill="#3a2410"/><circle cx="38.6" cy="${y - 2.4}" r="1.6" fill="#fff"/><circle cx="64.6" cy="${y - 2.4}" r="1.6" fill="#fff"/></g>`;
    if (kode === 'baik') {
      return `<svg class="hm-mood hm-m-baik" viewBox="0 0 100 100" aria-hidden="true"><defs>${kuning}</defs><g class="hm-body">${dasar}${mata(43, 4.6, 6.2)}
        <circle cx="26" cy="56" r="5.5" fill="#ff6b6b" opacity=".32"/><circle cx="74" cy="56" r="5.5" fill="#ff6b6b" opacity=".32"/>
        <path d="M30 57Q50 85 70 57Q50 63 30 57Z" fill="#5b2a14" stroke="#3a2410" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M41 70Q50 64 59 70Q50 77 41 70Z" fill="#ff8b98"/></g></svg>`;
    }
    if (kode === 'memadai') {
      return `<svg class="hm-mood hm-m-memadai" viewBox="0 0 100 100" aria-hidden="true"><defs>${kuning}</defs><g class="hm-body">${dasar}${mata(46, 4.4, 5.6)}
        <path d="M28 35L44 39" stroke="#3a2410" stroke-width="3.4" stroke-linecap="round"/><path d="M72 35L56 39" stroke="#3a2410" stroke-width="3.4" stroke-linecap="round"/>
        <circle cx="26" cy="58" r="5" fill="#ff6b6b" opacity=".25"/><circle cx="74" cy="58" r="5" fill="#ff6b6b" opacity=".25"/>
        <path d="M36 64Q50 72 64 64" fill="none" stroke="#3a2410" stroke-width="3.6" stroke-linecap="round"/></g></svg>`;
    }
    // kurang: wajah sedih dengan air mata jatuh
    const tetes = (x, cls) => `<path class="hm-tear ${cls}" d="M${x} 54Q${x - 3.4} 60 ${x} 64Q${x + 3.4} 60 ${x} 54Z" fill="#6cc4ff" stroke="#2c8fd6" stroke-width=".8"/>`;
    return `<svg class="hm-mood hm-m-kurang" viewBox="0 0 100 100" aria-hidden="true"><defs>${biru}</defs><g class="hm-body">${dasar}${mata(47, 4.4, 5.6)}
      <path d="M27 40L43 33" stroke="#3a2410" stroke-width="3.4" stroke-linecap="round"/><path d="M73 40L57 33" stroke="#3a2410" stroke-width="3.4" stroke-linecap="round"/>
      ${tetes(32, 'a')}${tetes(68, 'b')}
      <path d="M36 70Q50 58 64 70" fill="none" stroke="#3a2410" stroke-width="3.6" stroke-linecap="round"/></g></svg>`;
  }

  // ---------- angka naik ----------
  let rafAngka = [];
  function hitungNaik(el, ke, fmt, durasi) {
    if (!el) return;
    if (reduce()) { el.textContent = fmt(ke); return; }
    const t0 = performance.now();
    el.textContent = fmt(0);
    const langkah = (t) => {
      const p = Math.min(1, (t - t0) / durasi), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(ke * e);
      if (p < 1) rafAngka.push(requestAnimationFrame(langkah)); else el.textContent = fmt(ke);
    };
    rafAngka.push(requestAnimationFrame(langkah));
  }
  function batalAngka() { rafAngka.forEach(cancelAnimationFrame); rafAngka = []; }

  // ---------- konfeti ----------
  const Konfeti = (function () {
    let cv = null, ctx = null, W = 0, H = 0, dpr = 1, p = [], raf = 0, last = 0, timers = [], pemancar = [], hidup = null;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pilih = (arr) => arr[(Math.random() * arr.length) | 0];

    function ukuran() {
      dpr = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function siapkan() {
      if (cv) return;
      cv = document.createElement('canvas'); cv.className = 'hm-confetti'; cv.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cv); ctx = cv.getContext('2d'); ukuran();
      window.addEventListener('resize', ukuran);
    }
    function berhenti() {
      timers.forEach(clearTimeout); timers = []; pemancar = []; p = []; hidup = null;
      if (raf) cancelAnimationFrame(raf); raf = 0;
      if (cv) { window.removeEventListener('resize', ukuran); cv.remove(); cv = null; ctx = null; }
    }
    // ledakan: n partikel dari titik (x,y) ke arah "sudut" dengan sebaran "sebar" (derajat)
    function ledak(o) {
      const rad = Math.PI / 180, skala = Math.max(.7, Math.min(1.25, H / 800));
      for (let i = 0; i < o.n && p.length < 900; i++) {
        const a = (o.sudut + rnd(-o.sebar / 2, o.sebar / 2)) * rad, v = o.kec * skala * rnd(.4, 1.15);
        p.push({
          x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g || 1000, drag: o.drag || 1.5,
          rot: rnd(0, 6.28), vr: rnd(-9, 9), wob: rnd(0, 6.28), wv: rnd(5, 11),
          w: rnd(7, 13) * (o.ukuran || 1), h: rnd(4, 8) * (o.ukuran || 1), warna: pilih(o.warna), bentuk: pilih(o.bentuk || [0, 0, 0, 1, 2, 3]),
          umur: 0, maks: rnd(3.4, 5.2), tipe: 'k'
        });
      }
    }
    function hujanKonfeti(n, warna) {
      for (let i = 0; i < n && p.length < 900; i++) {
        p.push({
          x: rnd(0, W), y: rnd(-30, -6), vx: rnd(-40, 40), vy: rnd(60, 170), g: 160, drag: .6,
          rot: rnd(0, 6.28), vr: rnd(-5, 5), wob: rnd(0, 6.28), wv: rnd(3, 8),
          w: rnd(7, 12), h: rnd(4, 7), warna: pilih(warna), bentuk: pilih([0, 0, 1, 2, 3]), umur: 0, maks: 7, tipe: 'k'
        });
      }
    }
    function gerimis(n) {
      for (let i = 0; i < n && p.length < 400; i++) {
        p.push({ x: rnd(-20, W + 20), y: rnd(-40, -5), vx: rnd(-30, -10), vy: rnd(420, 620), g: 0, drag: 0, len: rnd(10, 18), umur: 0, maks: 3.2, tipe: 'd', a: rnd(.25, .5) });
      }
    }
    function gambarBintang(r) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * .45 : r, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    }
    function bingkai(t) {
      if (!cv) return;
      if (hidup && !hidup()) { berhenti(); return; }
      const dt = Math.min(.04, (t - last) / 1000 || .016); last = t;
      // pemancar kontinu (hujan konfeti / gerimis)
      const now = performance.now();
      pemancar = pemancar.filter(e => now < e.akhir);
      pemancar.forEach(e => { e.sisa += e.laju * dt; const k = e.sisa | 0; if (k > 0) { e.sisa -= k; e.fn(k); } });
      ctx.clearRect(0, 0, W, H);
      for (let i = p.length - 1; i >= 0; i--) {
        const q = p[i]; q.umur += dt;
        q.vy += q.g * dt; q.vx *= 1 - Math.min(.9, q.drag * dt); if (q.tipe === 'k') q.vy *= 1 - Math.min(.5, q.drag * dt * .5);
        q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.y > H + 40 || q.x < -60 || q.x > W + 60 || q.umur > q.maks) { p.splice(i, 1); continue; }
        const sisa = q.maks - q.umur, alfa = sisa < .7 ? Math.max(0, sisa / .7) : 1;
        if (q.tipe === 'd') {
          ctx.globalAlpha = q.a * alfa; ctx.strokeStyle = '#7fa6dd'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + q.vx * .02, q.y - q.len); ctx.stroke();
          continue;
        }
        q.rot += q.vr * dt; q.wob += q.wv * dt;
        ctx.save(); ctx.globalAlpha = alfa; ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.scale(1, Math.cos(q.wob)); ctx.fillStyle = q.warna;
        if (q.bentuk === 1) { ctx.beginPath(); ctx.arc(0, 0, q.w * .4, 0, 6.2832); ctx.fill(); }
        else if (q.bentuk === 2) gambarBintang(q.w * .62);
        else if (q.bentuk === 3) ctx.fillRect(-q.w * .9, -1.6, q.w * 1.8, 3.2);
        else ctx.fillRect(-q.w / 2, -q.h / 2, q.w, q.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (p.length || pemancar.length || timers.length) raf = requestAnimationFrame(bingkai); else berhenti();
    }
    function jalan() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(bingkai); } }
    function nanti(ms, fn) { timers.push(setTimeout(() => { if (!cv || (hidup && !hidup())) return; fn(); jalan(); }, ms)); }
    function pancar(durasi, laju, fn) { pemancar.push({ akhir: performance.now() + durasi, laju, sisa: 0, fn }); }

    function meriah(kode, masihAda) {
      berhenti(); if (reduce()) return;
      siapkan(); hidup = masihAda;
      const w = KONFETI[kode];
      const meriam = (n, kec) => {
        ledak({ x: W * .03, y: H + 10, n, sudut: -62, sebar: 38, kec: kec, warna: w });
        ledak({ x: W * .97, y: H + 10, n, sudut: -118, sebar: 38, kec: kec, warna: w });
      };
      if (kode === 'istimewa') {
        nanti(0, () => meriam(120, 1250));
        nanti(380, () => ledak({ x: W / 2, y: H * .36, n: 150, sudut: 0, sebar: 360, kec: 560, g: 850, warna: w, bentuk: [0, 1, 2, 2, 3] }));
        nanti(900, () => meriam(80, 1100));
        nanti(1500, () => { ledak({ x: W * .12, y: H * .38, n: 70, sudut: 0, sebar: 360, kec: 430, g: 800, warna: w, bentuk: [1, 2, 2] }); ledak({ x: W * .88, y: H * .32, n: 70, sudut: 0, sebar: 360, kec: 430, g: 800, warna: w, bentuk: [1, 2, 2] }); });
        nanti(2300, () => meriam(70, 1050));
        nanti(500, () => pancar(4200, 46, (k) => hujanKonfeti(k, w)));
      } else if (kode === 'baik') {
        nanti(0, () => meriam(75, 1050));
        nanti(350, () => ledak({ x: W / 2, y: H * .4, n: 55, sudut: -90, sebar: 100, kec: 620, g: 1000, warna: w }));
        nanti(900, () => meriam(45, 950));
        nanti(900, () => pancar(2200, 18, (k) => hujanKonfeti(k, w)));
      } else if (kode === 'memadai') {
        nanti(300, () => ledak({ x: W / 2, y: H * .5, n: 30, sudut: -90, sebar: 120, kec: 430, g: 720, warna: w, bentuk: [2, 2, 1], ukuran: .9 }));
      } else {
        nanti(400, () => pancar(3200, 14, (k) => gerimis(k)));
      }
      jalan();
    }
    return { meriah, berhenti };
  })();

  // ---------- helper ----------
  const angka = (t) => parseFloat(String(t || '').replace(/\./g, '').replace(',', '.'));
  const desimal = (t) => { const m = String(t || '').split(','); return m.length > 1 ? m[1].replace(/\D/g, '').length : 0; };
  const fmtAngka = (d) => (v) => (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d).replace('.', ',');

  // ---------- HASIL UJIAN ----------
  let hasilTampak = false, tundaHasil = 0;
  function pasangCincin(kode) {
    const svg = document.querySelector('#hasil-screen .skor-ring-svg'), ring = document.querySelector('#hasil-screen .skor-ring');
    if (!svg || !ring) return;
    const w = WARNA[kode] || WARNA.baik;
    let defs = $('hm-defs-h');
    if (!defs) {
      svg.insertAdjacentHTML('afterbegin', `<defs id="hm-defs-h"><linearGradient id="hm-grad-h" x1="0" y1="0" x2="1" y2="1"><stop id="hm-s1" offset="0" stop-color="${w.c2}"/><stop id="hm-s2" offset="1" stop-color="${w.c}"/></linearGradient>
        <linearGradient id="hm-gold-h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3bf"/><stop offset=".5" stop-color="#e0a100"/><stop offset="1" stop-color="#ffd24d"/></linearGradient></defs>`);
      svg.insertAdjacentHTML('beforeend', '<circle class="hm-bezel" cx="60" cy="60" r="58"/>');
    }
    const s1 = $('hm-s1'), s2 = $('hm-s2');
    if (s1) s1.setAttribute('stop-color', w.c2);
    if (s2) s2.setAttribute('stop-color', w.c);
    ring.classList.add('hm-on');
  }
  function hasilMuncul() {
    const card = $('hasil-card'), wrap = $('hasil-icon-wrap'), el = $('hasil-nilai');
    if (!card || !wrap || !el) return;
    const teks = el.textContent, nilai = angka(teks);
    if (isNaN(nilai)) return;
    const kode = card.dataset.kategori || kodeDari(nilai);
    batalAngka(); clearTimeout(tundaHasil);
    wrap.querySelectorAll('.hm-mood').forEach(n => n.remove());
    wrap.classList.add('hm-orb', 'hm-has');
    wrap.insertAdjacentHTML('beforeend', moodSvg(kode));
    pasangCincin(kode);
    el.classList.toggle('hm-panjang', teks.length >= 6);
    hitungNaik(el, nilai, fmtAngka(desimal(teks)), 1700);
    const masihAda = () => { const s = $('hasil-screen'); return !!s && !s.classList.contains('hidden'); };
    tundaHasil = setTimeout(() => { if (masihAda()) Konfeti.meriah(kode, masihAda); }, 650);
  }
  function hasilHilang() { clearTimeout(tundaHasil); batalAngka(); Konfeti.berhenti(); }

  function pantauHasil() {
    const s = $('hasil-screen'); if (!s) return;
    hasilTampak = !s.classList.contains('hidden');
    new MutationObserver(() => {
      const tampak = !s.classList.contains('hidden');
      if (tampak === hasilTampak) return;
      hasilTampak = tampak;
      if (tampak) hasilMuncul(); else hasilHilang();
    }).observe(s, { attributes: true, attributeFilter: ['class'] });
  }

  // ---------- HASIL SURVEI ----------
  function surveiHasil(box) {
    if (!box || box.dataset.hm) return;
    box.dataset.hm = '1';
    const tot = box.querySelector('.sv-total b'), kes = box.querySelector('.sv-kes-n'), sumber = tot || kes;
    if (!sumber) return;
    const nilai = angka(sumber.textContent);
    if (isNaN(nilai)) return;
    const kode = kodeDari(nilai);
    box.dataset.hmKat = kode;
    const medal = document.createElement('div');
    medal.className = 'hm-medal';
    medal.innerHTML = `<div class="hm-orb">${moodSvg(kode)}</div>`;
    box.insertBefore(medal, box.firstChild);
    [tot, kes].forEach(e => { if (e) { const t = e.textContent; hitungNaik(e, angka(t), fmtAngka(desimal(t)), 1500); } });
    const masihAda = () => { const s = $('survei-screen'); return box.isConnected && !!s && !s.classList.contains('hidden'); };
    setTimeout(() => { if (masihAda()) Konfeti.meriah(kode, masihAda); }, 500);
  }
  function pantauSurvei() {
    const body = $('sv-body'); if (!body) return;
    new MutationObserver(() => {
      const box = body.querySelector('.sv-hasil');
      if (box) surveiHasil(box);
    }).observe(body, { childList: true });
  }

  function mulai() { pantauHasil(); pantauSurvei(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
