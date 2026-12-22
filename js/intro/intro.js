/* =====================================================================
   INTRO · San Antonio de Padua
   Una Biblia cerrada en un rincón cálido, se abre hoja por hoja y de su
   luz se forma la imagen del santo. Termina con un gran resplandor.

   Todo depende del tiempo "t" (segundos): cambia los valores de T para
   ajustar el ritmo.
   ===================================================================== */
(function () {
  'use strict';

  const T = {
    abrir: 1.1,        // la tapa empieza a levantarse
    luz: 1.5,          // la luz empieza a escapar
    particulas: 3.4,   // las luces salen de la Biblia
    imagen: 6.3,       // la figura de luz se define
    espera: 7.05,      // la figura queda brillando hasta que tocan la pantalla
    resplandor: 7.1,  // comienza el gran resplandor
    indice: 7.8,      // pantalla blanca: aquí aparece la página
    fin: 8.0
  };
  // vuelo hacia el index (segundos desde que INICIA el resplandor)
  const V = { aparece: 0, parte: 0, dura: 2.1, funde: 0.6, ciclo: 8 };

  const W = 2, H = 2.8, TH = 0.5, CT = 0.035;      // página y grosor del libro
  const WC = W + 0.06, HC = H + 0.12;              // tapa
  const PY = CT + TH / 2;                          // eje de giro
  const HOJAS = 48, IZQ = 25, SEG = 22;
  const SH = 3.5, SW = SH * 645 / 960, SY = 0.22;  // tamaño y base del santo

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sat = x => clamp(x, 0, 1);
  const ss = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10); };
  function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ------------------------------------------------ texturas dibujadas */
  function leatherHeight(n, cells) {            // grano de cuero (celdas), repetible
    const r = rng(7), px = [], out = new Float32Array(n * n), cs = n / cells;
    for (let i = 0; i < cells * cells; i++) px.push(r(), r());
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const cx = Math.floor(x / cs), cy = Math.floor(y / cs); let d1 = 9, d2 = 9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const k = ((cy + j + cells) % cells) * cells + (cx + i + cells) % cells;
        const dx = cx + i + px[k * 2] - x / cs, dy = cy + j + px[k * 2 + 1] - y / cs, d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      out[y * n + x] = Math.min(1, (d2 - d1) * 2.6);
    }
    return out;
  }
  function grainCanvas(hmap, n, lo, hi) {
    const c = canvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const v = lo + (hi - lo) * hmap[i]; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); return c;
  }

  function goldArt(g, w, h, col) {              // estampado dorado de la portada (diseño propio)
    g.save(); g.strokeStyle = g.fillStyle = col; g.lineJoin = 'round';
    const fr = (m, lw, r) => { g.lineWidth = lw; g.beginPath(); g.moveTo(m + r, m); g.arcTo(w - m, m, w - m, h - m, r); g.arcTo(w - m, h - m, m, h - m, r); g.arcTo(m, h - m, m, m, r); g.arcTo(m, m, w - m, m, r); g.closePath(); g.stroke(); };
    fr(58, 9, 18); fr(78, 3, 10);
    // esquinas
    [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]].forEach(([x, y, sx, sy]) => {
      g.save(); g.translate(x, y); g.scale(sx, sy); g.translate(96, 96); g.lineWidth = 5;
      g.beginPath(); g.moveTo(0, 150); g.quadraticCurveTo(10, 10, 150, 0); g.stroke();
      g.beginPath(); g.moveTo(0, 95); g.quadraticCurveTo(62, 62, 95, 0); g.stroke();
      for (const [a, b, r] of [[26, 26, 11], [66, 66, 7], [150, 12, 6], [12, 150, 6]]) { g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); }
      g.restore();
    });
    // cruz con rayos
    const cx = w / 2, cy = h * 0.40; g.save(); g.translate(cx, cy);
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, l = i % 2 ? 158 : 196; g.lineWidth = i % 2 ? 2.5 : 4; g.beginPath(); g.moveTo(Math.cos(a) * 104, Math.sin(a) * 104); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.stroke(); }
    g.restore();
    g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 92, 0, 7); g.stroke();
    return { cx, cy };
  }
  function crossPath(g, cx, cy, k) {
    const b = 17 * k, up = 150 * k, dn = 262 * k, ar = 118 * k, f = 34 * k;
    g.beginPath();
    g.moveTo(cx - b, cy - b); g.lineTo(cx - b, cy - up + f); g.lineTo(cx - f, cy - up); g.lineTo(cx + f, cy - up); g.lineTo(cx + b, cy - up + f); g.lineTo(cx + b, cy - b);
    g.lineTo(cx + ar - f, cy - b); g.lineTo(cx + ar, cy - f); g.lineTo(cx + ar, cy + f); g.lineTo(cx + ar - f, cy + b); g.lineTo(cx + b, cy + b);
    g.lineTo(cx + b, cy + dn - f); g.lineTo(cx + f, cy + dn); g.lineTo(cx - f, cy + dn); g.lineTo(cx - b, cy + dn - f); g.lineTo(cx - b, cy + b);
    g.lineTo(cx - ar + f, cy + b); g.lineTo(cx - ar, cy + f); g.lineTo(cx - ar, cy - f); g.lineTo(cx - ar + f, cy - b); g.closePath();
  }
  function spaced(g, txt, x, y, sp) {
    let w = 0; for (const c of txt) w += g.measureText(c).width + sp; w -= sp; x -= w / 2;
    g.textAlign = 'left'; for (const c of txt) { g.fillText(c, x, y); x += g.measureText(c).width + sp; }
  }
  function coverCanvases(hmap, n) {
    const w = 1024, h = Math.round(1024 * HC / WC), grain = grainCanvas(hmap, n, 0, 255);
    const art = (g, col) => {
      const { cx, cy } = goldArt(g, w, h, col); g.fillStyle = col;
      crossPath(g, cx, cy, 1.18); g.fill();
      g.font = '700 124px IntroCinzel, serif'; spaced(g, 'SANTA', cx, h * 0.735, 16); spaced(g, 'BIBLIA', cx, h * 0.825, 16);
      g.font = '700 40px IntroCinzel, serif'; spaced(g, 'LATINOAMERICANA', cx, h * 0.885, 13);
    };
    const tile = (g, a) => { g.globalAlpha = a; for (let y = 0; y < h; y += 256) for (let x = 0; x < w; x += 256) g.drawImage(grain, x, y, 256, 256); g.globalAlpha = 1; };
    const map = canvas(w, h), m = map.getContext('2d');
    m.fillStyle = '#4a1712'; m.fillRect(0, 0, w, h);
    m.globalCompositeOperation = 'multiply'; tile(m, 0.45); m.globalCompositeOperation = 'source-over';
    const r = rng(3);                                 // desgaste
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, q = 40 + r() * 160, gr = m.createRadialGradient(x, y, 0, x, y, q); const d = r() > .5; gr.addColorStop(0, d ? 'rgba(20,4,2,.16)' : 'rgba(170,80,40,.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); m.fillStyle = gr; m.fillRect(x - q, y - q, q * 2, q * 2); }
    art(m, '#f0b84e');
    const orm = canvas(w, h), o = orm.getContext('2d');  // G = rugosidad, B = metal
    o.fillStyle = 'rgb(255,135,0)'; o.fillRect(0, 0, w, h); art(o, 'rgb(255,72,255)');
    const bump = canvas(w, h), b = bump.getContext('2d');
    b.fillStyle = '#b0b0b0'; b.fillRect(0, 0, w, h); tile(b, 0.35); art(b, '#4a4a4a');
    return { map, orm, bump };
  }

  // Una página a dos columnas con versículos reales (ver textos.js). Sólo entran versículos completos.
  function drawPage(g, ox, oy, h, P) {
    const x0 = ox + 96, cw = 400, LH = 31, F = '500 25px IntroGaramond, serif', FN = '500 17px IntroGaramond, serif', red = '#7a1c14';
    g.fillStyle = red; g.font = '700 30px IntroCinzel, serif'; spaced(g, P.encabezado, ox + 512, oy + 86, 5); g.fillRect(x0, oy + 104, 832, 2);
    if (P.titulo) { g.font = '700 46px IntroCinzel, serif'; spaced(g, P.titulo, ox + 512, oy + 176, 3); }
    const y0 = P.titulo ? 236 : 150, rows = Math.floor((h - 78 - y0) / LH) + 1; g.textAlign = 'left';
    const mW = t => { g.font = F; return g.measureText(t).width; }, sp = mW(' '), big = P.capitulo ? (() => { g.font = '700 112px IntroCinzel, serif'; return g.measureText(P.capitulo).width + 16; })() : 0;
    // reparte en líneas; devuelve null si no cabe en la página
    const lay = V => {
      const L = []; let cur = [], w = 0; const ind = () => (big && L.length < 3 ? big : 0);
      for (const [n, txt] of V) txt.split(/\s+/).forEach((word, i) => {
        const num = !i && !(big && n === 1) ? String(n) : ''; g.font = FN; const nw = num ? g.measureText(num).width + 3 : 0, ww = nw + mW(word);
        if (cur.length && w + sp + ww > cw - ind()) { L.push({ c: cur, w, ind: ind() }); cur = []; w = 0; }
        w += (cur.length ? sp : 0) + ww; cur.push({ word, num, nw, ww });
      });
      if (cur.length) L.push({ c: cur, w, ind: ind(), last: true }); return L.length <= rows * 2 ? L : null;
    };
    let V = P.versiculos.slice(), L = lay(V); while (!L && V.length > 1) { P.ajuste === 'fin' ? V.shift() : V.pop(); L = lay(V); }
    if (big) { g.fillStyle = red; g.font = '700 112px IntroCinzel, serif'; g.fillText(P.capitulo, x0 - 4, oy + y0 + 59); }
    L.forEach((l, i) => {
      const col = i < rows ? 0 : 1; let x = x0 + col * 432 + l.ind; const y = oy + y0 + (i - col * rows) * LH, gap = l.last || l.c.length < 2 ? sp : sp + (cw - l.ind - l.w) / (l.c.length - 1);
      for (const t of l.c) { if (t.num) { g.fillStyle = red; g.font = FN; g.fillText(t.num, x, y - 8); } g.fillStyle = '#2c1c10'; g.font = F; g.fillText(t.word, x + t.nw, y); x += t.ww + gap; }
    });
    return [V[0][0], V[V.length - 1][0]];
  }
  function pagesCanvas(rowsP, k) {
    const h = Math.round(1024 * H / W), c = canvas(Math.round(2048 * k), Math.round(h * rowsP.length * k)), g = c.getContext('2d'), r = rng(11), w = 2048; g.scale(k, k);
    g.fillStyle = '#f0e0bd'; g.fillRect(0, 0, w, h * rowsP.length); c.rango = [];
    for (let i = 0; i < 90 * rowsP.length; i++) { const x = r() * w, y = r() * h * rowsP.length, q = 60 + r() * 200, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(165,112,45,.09)'); gr.addColorStop(1, 'rgba(165,112,45,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); }
    rowsP.forEach((pp, j) => {
      const oy = j * h; pp.forEach((P, p) => c.rango.push(P.encabezado + ':' + drawPage(g, p * 1024, oy, h, P).join('-')));
      const gr = g.createLinearGradient(824, 0, 1224, 0); gr.addColorStop(0, 'rgba(90,50,15,0)'); gr.addColorStop(.5, 'rgba(90,50,15,.55)'); gr.addColorStop(1, 'rgba(90,50,15,0)'); g.fillStyle = gr; g.fillRect(824, oy, 400, h);
      // bordes tostados por los años
      for (const [x, y, a, b, u, v] of [[0, oy, 90, h, 1, 0], [w - 90, oy, 90, h, -1, 0], [0, oy, w, 70, 0, 1], [0, oy + h - 70, w, 70, 0, -1]]) { const e = g.createLinearGradient(u < 0 ? x + a : x, v < 0 ? y + b : y, u > 0 ? x + a : x, v > 0 ? y + b : y); e.addColorStop(0, 'rgba(120,70,20,.30)'); e.addColorStop(1, 'rgba(120,70,20,0)'); g.fillStyle = e; g.fillRect(x, y, a, b); }
    });
    return c;
  }
  function glowCanvas() {
    const e = canvas(512, 4), q = e.getContext('2d'), eg = q.createLinearGradient(0, 0, 512, 0);
    [[0, 0], [.2, .03], [.36, .16], [.45, .5], [.5, 1], [.55, .5], [.64, .16], [.8, .03], [1, 0]].forEach(([a, b]) => { const v = Math.round(b * 255); eg.addColorStop(a, `rgb(${v},${v},${v})`); });
    q.fillStyle = eg; q.fillRect(0, 0, 512, 4); return e;
  }
  function woodCanvas() {                       // tablones viejos: grietas, nudos, clavos, manchas
    const n = 2048, c = canvas(n, n), g = c.getContext('2d'), b = canvas(n, n), h = b.getContext('2d'), r = rng(40), hs = [250, 330, 280, 360, 240, 310, 278]; let y0 = 0;
    h.fillStyle = '#9a9a9a'; h.fillRect(0, 0, n, n);
    const both = (f, a, bb) => { g.strokeStyle = g.fillStyle = a; f(g); h.strokeStyle = h.fillStyle = bb; f(h); };
    hs.forEach((ph, p) => {
      const t = .62 + r() * .42, gy = r() * .5, cr = 88 * t + gy * 10, cg = 58 * t + gy * 14, cb = 36 * t + gy * 16; // unos más grises, otros más quemados
      g.save(); h.save(); for (const q of [g, h]) { q.beginPath(); q.rect(0, y0, n, ph); q.clip(); }
      g.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`; g.fillRect(0, y0, n, ph); const lv = 140 + r() * 34 | 0; h.fillStyle = `rgb(${lv},${lv},${lv})`; h.fillRect(0, y0, n, ph);
      const kn = []; for (let i = 0, m = r() * 2.6 | 0; i < m; i++) kn.push([120 + r() * (n - 240), y0 + ph * (.25 + r() * .5), 13 + r() * 20]);
      const f1 = 1 + (r() * 2 | 0), f2 = 3 + (r() * 3 | 0), p1 = r() * 6, p2 = r() * 6;
      const wav = (x, y) => { const u = x / n * Math.PI * 2; let v = y + Math.sin(u * f1 + p1) * 12 + Math.sin(u * f2 + p2 + y * .013) * 5; for (const [kx, ky, kr] of kn) { const dx = (x - kx) / (kr * 3.2), dy = v - ky; v += Math.sign(dy || 1) * kr * 1.25 * Math.exp(-dx * dx) * Math.exp(-Math.abs(dy) / (kr * 2.4)); } return v; };
      const line = (q, y, a, z, st) => { q.beginPath(); for (let x = a; x <= z; x += st) { const v = wav(x, y); x === a ? q.moveTo(x, v) : q.lineTo(x, v); } q.stroke(); };
      for (let i = 0, m = ph * .8 | 0; i < m; i++) { // veta
        const y = y0 + r() * ph, al = .05 + r() * r() * .38, dark = r() > .3, len = r() > .5, a = len ? r() * n * .7 : 0, z = len ? a + 200 + r() * 700 : n; g.lineWidth = h.lineWidth = .6 + r() * r() * 4;
        g.strokeStyle = dark ? `rgba(22,11,5,${al})` : `rgba(186,140,96,${al * .45})`; h.strokeStyle = dark ? `rgba(40,40,40,${al * 1.2})` : `rgba(230,230,230,${al * .6})`; line(g, y, a, z, 24); line(h, y, a, z, 24);
      }
      for (const [kx, ky, kr] of kn) { // nudos
        const sm = g.createRadialGradient(kx, ky, 0, kx, ky, kr * 2.6); sm.addColorStop(0, 'rgba(18,8,3,.8)'); sm.addColorStop(.35, 'rgba(24,11,5,.5)'); sm.addColorStop(1, 'rgba(24,11,5,0)'); g.fillStyle = sm; g.fillRect(kx - kr * 3, ky - kr * 3, kr * 6, kr * 6);
        for (let i = 9; i > 0; i--) { const q = kr * (i + r() * .7) / 7, e = r() * .3, a0 = r() * 6; both(o => { o.lineWidth = .8 + r() * 1.6; o.beginPath(); o.ellipse(kx + e * 4, ky, q * (1.55 + e), q * (.8 + e * .5), .08, a0, a0 + 3.2 + r() * 2.4); o.stroke(); }, `rgba(12,5,2,${.14 + r() * .24})`, 'rgba(60,60,60,.3)'); }
        both(o => { o.beginPath(); o.moveTo(kx - kr * .7, ky); o.quadraticCurveTo(kx - kr * .1, ky - kr * .55, kx + kr * .6, ky - kr * .08); o.quadraticCurveTo(kx + kr * .1, ky + kr * .5, kx - kr * .7, ky); o.fill(); }, 'rgba(6,2,1,.8)', 'rgba(20,20,20,.8)');
      }
      for (let i = 0, m = 5 + r() * 5 | 0; i < m; i++) { // grietas que siguen la veta
        const L = 120 + r() * 560, a = r() * (n - L), y = y0 + 14 + r() * (ph - 28), wd = 1.5 + r() * 5; for (const [q, cl] of [[g, 'rgba(7,3,1,.93)'], [h, 'rgb(4,4,4)']]) { q.fillStyle = cl; q.beginPath(); const N = 26, up = []; const s0 = i * 31 + p * 7;
          for (let k = 0; k <= N; k++) { const u = k / N, x = a + L * u, v = wav(x, y) + Math.sin(u * 23 + s0) * 1.8, ww = wd * Math.sin(u * Math.PI) * (.6 + .4 * Math.sin(u * 37 + s0)); up.push([x, v + ww / 2]); k ? q.lineTo(x, v - ww / 2) : q.moveTo(x, v); } up.reverse().forEach(e => q.lineTo(e[0], e[1])); q.fill(); }
      }
      // junta entre tablones, mellada, con el canto gastado
      for (const [yy, sg] of [[y0, 1], [y0 + ph, -1]]) for (const [q, cl, ex] of [[g, 'rgba(150,104,66,.16)', 13], [g, 'rgba(5,2,1,.96)', 0], [h, 'rgb(0,0,0)', 0]]) { q.fillStyle = cl; q.beginPath(); q.moveTo(0, yy); for (let x = 0; x <= n; x += 16) { const e = 4 + ex + Math.sin(x * .021 + p * 3) * 1.6 + Math.sin(x * .13 + p) * 1.3 + (Math.sin(x * .0093 + p * 5) > .93 ? 7 : 0); q.lineTo(x, yy + sg * e); } q.lineTo(n, yy); q.fill(); }
      // unión de tablas y clavos oxidados
      const jx = 150 + ((p * 797) % 1750); both(o => { o.fillRect(jx, y0, 5, ph); }, 'rgba(6,2,1,.92)', 'rgb(4,4,4)');
      for (const dx of [-34, 38]) for (const v of [.22, .78]) { const x = jx + dx, y = y0 + ph * v, gr = g.createRadialGradient(x, y, 3, x, y, 30); gr.addColorStop(0, 'rgba(14,6,3,.75)'); gr.addColorStop(1, 'rgba(30,12,5,0)'); g.fillStyle = gr; g.fillRect(x - 30, y - 30, 60, 60); both(o => { o.beginPath(); o.arc(x, y, 7.5, 0, 7); o.fill(); }, '#1b120d', '#4a4a4a'); g.strokeStyle = 'rgba(150,100,70,.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 6.5, 3.6, 5.4); g.stroke(); }
      g.restore(); h.restore(); y0 += ph;
    });
    for (let i = 0; i < 130; i++) { const x = r() * n, y = r() * n, L = 20 + r() * 170, a = (r() - .5) * 1.5 + (r() > .7 ? 1.2 : 0), al = .08 + r() * .22; both(o => { o.lineWidth = .7 + r() * 1.5; o.beginPath(); o.moveTo(x, y); o.quadraticCurveTo(x + Math.cos(a) * L * .5 + 6, y + Math.sin(a) * L * .5, x + Math.cos(a) * L, y + Math.sin(a) * L); o.stroke(); }, r() > .45 ? `rgba(196,152,108,${al})` : `rgba(12,5,2,${al * 1.6})`, `rgba(40,40,40,${al * 2})`); } // rayones
    for (let i = 0; i < 46; i++) { const x = r() * n, y = r() * n, q = 60 + r() * 250, d = r() > .35, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, d ? `rgba(10,5,2,${.16 + r() * .28})` : 'rgba(170,130,92,.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); } // mugre y desgaste
    for (const [x, y, q] of [[560, 760, 66], [1500, 1330, 74], [1010, 1700, 60]]) for (let i = 0; i < 5; i++) { g.strokeStyle = `rgba(12,5,2,${.10 + r() * .14})`; g.lineWidth = 2 + r() * 6; g.beginPath(); g.ellipse(x + r() * 4, y + r() * 4, q, q * (.97 + r() * .05), 0, r() * 3, 3.4 + r() * 3); g.stroke(); } // marcas de vasos
    for (let i = 0; i < 90; i++) { const x = r() * n, y = r() * n; both(o => { o.beginPath(); o.arc(x, y, 1.2 + r() * 2.4, 0, 7); o.fill(); }, 'rgba(6,2,1,.9)', 'rgb(5,5,5)'); } // polilla
    return { map: c, bump: b };
  }
  function backCanvas() {                        // muro oscuro, arco y velas desenfocadas
    const w = 512, h = 256, c = canvas(w, h), g = c.getContext('2d'), r = rng(5);
    g.fillStyle = '#0d0603'; g.fillRect(0, 0, w, h);
    const blob = (x, y, q, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); };
    blob(256, 190, 260, '120,58,20', .55); blob(90, 200, 130, '190,95,30', .5); blob(420, 205, 140, '190,95,30', .45);
    // arcos suavizados
    for (const x of [96, 256, 416]) for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(8,3,1,.10)'; g.lineWidth = 26 - i * 1.6; g.beginPath(); g.moveTo(x - 72, 256); g.lineTo(x - 72, 120); g.arc(x, 120, 72, Math.PI, 0); g.lineTo(x + 72, 256); g.stroke(); }
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i++) {
      const x = r() * w, y = 172 + r() * 46, q = 3 + r() * 7, a = .16 + r() * .4, gr = g.createRadialGradient(x, y, 0, x, y, q);
      gr.addColorStop(0, `rgba(255,170,80,${a})`); gr.addColorStop(.78, `rgba(255,150,60,${a * .85})`); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2);
    }
    return c;
  }

  /* ------------------------------------------------ shaders */
  const NOISE = `
    float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;

  const PART_VS = `
    attribute vec3 aTarget; attribute vec3 aColor; attribute vec4 aRand; attribute float aStart;
    uniform float uT,uPx,uReveal,uEnd,uDen,uGone; varying vec3 vC; varying float vA;
    void main(){
      float dur=2.0+.8*aRand.x, k=(uT-aStart)/dur, c=clamp(k,0.,1.);
      vec3 o=vec3((aRand.y-.5)*.12,.24,(aRand.z-.5)*2.3);
      float rise=1.-pow(1.-c,1.7);
      float ang=(floor(aRand.w*3.)/3.)*6.2832+(aRand.z-.5)*1.1+(uT-aStart)*.6+c*(5.5+3.*aRand.x)+uT*.25;
      float rad=sin(min(c*1.25,1.)*3.1416)*(.30+1.25*aRand.y*aRand.y+.45*aRand.y)*(1.25-.24*aTarget.y)+c*.12;
      vec3 sw=vec3(cos(ang)*rad, mix(o.y,aTarget.y+.55*(aRand.z-.3),rise), mix(o.z,sin(ang)*rad*.8,smoothstep(0.,.35,c)));
      sw.x+=o.x;
      float s=smoothstep(.42,1.,c); s=s*s*(3.-2.*s);
      vec3 p=mix(sw,aTarget,s);
      float set=smoothstep(.86,1.,c);
      p+=set*.012*vec3(sin(uT*2.3+aRand.x*40.),cos(uT*1.9+aRand.y*40.),0.);
      // algunas luces se desprenden y suben cuando la imagen ya tomó cuerpo
      float free_=step(.972,aRand.w)*smoothstep(.2,.8,uReveal);
      float life=fract(uT*.16+aRand.y*7.);
      p+=free_*vec3((aRand.x-.5)*1.3*life,life*1.1,.25+aRand.z*.5);
      
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
      vec3 hot=mix(vec3(1.,.55,.16),vec3(1.,.86,.55),aRand.z)*(1.4+1.6*aRand.x);
      float lum=dot(aColor,vec3(.3,.59,.11)); vC=mix(hot,mix(vec3(1.,.70,.36)*(lum*1.5+.05),aColor*1.5,.35),set);
      vC+=hot*2.5*set*pow(max(0.,sin(uT*3.+aRand.x*60.)),24.);
      vC=mix(vC,hot,free_);
      // brillo repartido: destellos sueltos muy vivos, el resto como bruma de luz
      float star=step(.93,aRand.x);
      float fly=mix(.050+star*.9,.19,set)*uDen;
      vA=step(0.,k)*smoothstep(0.,.05,c)*mix(fly,step(.972,aRand.w)*sin(life*3.1416)*.9,step(.972,aRand.w)*smoothstep(.25,.9,uReveal))*(1.-uGone);
      float sz=mix(.022+.026*aRand.x*aRand.x,.021,set); sz=mix(sz,.03,free_);
      gl_PointSize=max(1.,sz*uPx/-mv.z); if(vA<.004) gl_Position=vec4(2.,2.,2.,1.);
    }`;
  const PART_FS = `varying vec3 vC; varying float vA;
    void main(){float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.0,d); gl_FragColor=vec4(vC*a*a*vA*1.5,1.);}`;

  const SPARK_VS = `
    attribute vec4 aRand; uniform float uT,uPx,uI,uDust; varying vec3 vC;
    void main(){ vec3 p; float a;
      if(aRand.w<uDust){ // polvo en el aire
        p=vec3((aRand.x-.5)*9.,aRand.y*4.2,(aRand.z-.5)*6.);
        p+=vec3(sin(uT*.21+aRand.y*30.),sin(uT*.17+aRand.x*30.)*.7,cos(uT*.19+aRand.z*30.))*.35;
        a=(.10+.22*pow(.5+.5*sin(uT*.8+aRand.x*50.),3.))*(1.+uI*.8);
        vC=vec3(1.,.66,.34)*a;
      } else {
        float l=fract(uT*(.22+.3*aRand.x)+aRand.y);
        float an=aRand.z*6.2832+l*4.; float r=l*(.2+1.7*aRand.x*aRand.x);
        p=vec3(cos(an)*r,.24+l*(1.2+3.4*aRand.y),(fract(aRand.z*17.)-.5)*2.4*(1.-l)+sin(an)*r*.7);
        a=uI*sin(l*3.1416)*(.6+.9*aRand.x); vC=mix(vec3(1.,.82,.5),vec3(1.,.45,.12),l)*a*1.6;
      }
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
      gl_PointSize=max(1.,(.018+.030*fract(aRand.x*13.))*uPx/-mv.z);
    }`;
  const SPARK_FS = `varying vec3 vC; void main(){float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,0.,d); gl_FragColor=vec4(vC*a*a,1.);}`;

  const QUAD_VS = `varying vec2 vUv; varying vec3 vP; void main(){vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

  const RAYS_FS = `
    varying vec3 vP; uniform float uT,uI,uHalo,uSpread; uniform vec2 uHead;
    ${NOISE}
    void main(){
      vec2 p=vP.xy; float r=length(p*vec2(1.,1.)); float a=atan(p.x,max(p.y,.0001));
      float up=smoothstep(-.02,.25,p.y);
      float ry=vn(vec2(a*7.+uT*.12,uT*.10))*vn(vec2(a*19.-uT*.2,3.))*1.9+pow(vn(vec2(a*34.+uT*.1,9.)),3.)*.7;
      float win=smoothstep(uSpread,uSpread*.15,abs(a));
      float smoke=.55+.75*fbm(p*1.3+vec2(uT*.06,-uT*.35));
      float I=uI*up*win*smoke*(ry*1.25*exp(-r*.42)+.55*exp(-r*1.7));
      I+=uI*1.1*exp(-dot(p*vec2(1.3,2.6),p*vec2(1.3,2.6))*3.);
      // corona de luz detrás de la cabeza
      vec2 q=p-uHead; float hr=length(q), ha=atan(q.y,q.x);
      float sp=vn(vec2(ha*9.+uT*.10,1.))*.8+pow(vn(vec2(ha*24.-uT*.16,5.)),2.);
      sp*=smoothstep(3.1416,2.6,abs(ha))*.5+.5;
      float hal=uHalo*(sp*exp(-hr*.95)*smoothstep(.2,.75,hr)*.75+.55*exp(-hr*1.9));
      vec3 c=mix(vec3(1.,.50,.16),vec3(1.,.84,.56),clamp(I*.9+hal*.6,0.,1.));
      float edge=smoothstep(6.8,4.5,abs(p.x))*smoothstep(7.6,5.,p.y);
      gl_FragColor=vec4(c*(I+hal)*edge,1.);
    }`;

  const SAINT_FS = `
    varying vec2 vUv; uniform sampler2D uMap; uniform float uT,uReveal,uGlow,uEnd,uGone;
    ${NOISE}
    void main(){
      vec4 s=texture2D(uMap,vUv); s.rgb*=s.rgb*(s.rgb*.305306011+.682171111)+.012522878;
      float n=fbm(vUv*vec2(9.,13.))*.62+vUv.y*.38;
      float e=uReveal*1.35-.1; float m=smoothstep(n-.02,n+.16,e);
      float edge=smoothstep(n-.10,n+.03,e)*(1.-smoothstep(n+.03,n+.26,e));
      float a=s.a*m;
      float sw=vUv.y*.75+vUv.x*.35; float band=exp(-pow((sw-(uT-${(T.imagen + 1.1).toFixed(2)})*.75)*9.,2.));
      // nunca se muestra la foto: sólo su luz, en oro, con un leve recuerdo del color
      float l=dot(s.rgb,vec3(.3,.59,.11)); float q=pow(l,.80)*.92;
      vec3 oro=mix(vec3(.95,.40,.08),vec3(1.,.84,.55),smoothstep(.1,.75,q))*q;
      float bruma=.62+.76*fbm(vUv*vec2(16.,24.)+vec2(sin(uT*.4)*.4,-uT*.55));
      vec3 c=mix(oro,s.rgb*.9,.25)*bruma*1.02+vec3(1.,.72,.4)*band*.10*q;
      c+=vec3(1.,.72,.36)*edge*.35;
      c=mix(c,vec3(2.4,2.0,1.4)*q,uEnd);
      gl_FragColor=vec4(c*a,a*.80)*(1.-uGone);
    }`;
  const AURA_FS = `varying vec2 vUv; uniform sampler2D uMap; uniform float uI,uT;
    void main(){float a=texture2D(uMap,vUv).r; float r=a*(1.-a*.55); gl_FragColor=vec4(mix(vec3(1.,.5,.16),vec3(1.,.8,.5),a)*r*uI*(.92+.08*sin(uT*2.1)),1.);}`;
  const FLAME_VS = `varying vec2 vUv; uniform float uT,uS; void main(){vUv=uv; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); vec2 q=position.xy+vec2(0.,.325); float h=uv.y; q.x+=h*h*(sin(uT*5.+uS)*.03+sin(uT*11.3+uS*2.)*.015); c.xy+=q; gl_Position=projectionMatrix*c;}`;
  const FLAME_FS = `varying vec2 vUv; uniform float uT,uS;
    void main(){ vec2 p=vec2((vUv.x-.5)*2.,vUv.y); float fl=1.+.06*sin(uT*9.+uS*3.);
      float y=p.y*1.55/fl; float w=.36*sqrt(max(0.,y))*pow(max(0.,1.-y),.72)*1.75;
      float d=abs(p.x)/max(w,.001); float b=smoothstep(1.,.15,d)*step(y,1.);
      vec3 c=mix(vec3(1.,.36,.06),vec3(1.,.86,.5),smoothstep(.9,.1,d)*smoothstep(1.05,.2,y));
      c=mix(vec3(.15,.25,.9),c,smoothstep(.0,.22,y)); float g=exp(-dot(vec2(p.x*1.6,(p.y-.32)*2.2),vec2(p.x*1.6,(p.y-.32)*2.2))*3.2)*.16;
      g*=smoothstep(1.,.6,abs(p.x))*smoothstep(1.,.75,p.y)*smoothstep(0.,.12,p.y);
      gl_FragColor=vec4(c*b*3.6+vec3(1.,.5,.15)*g,1.);}`;

  const FINAL = {
    uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 }, uC: { value: null }, uAsp: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uT,uFade,uFlash,uAsp; uniform vec2 uC;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 neutral(vec3 c){float sC=.8-.04,d=.15;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<sC)return c;float e=1.-sC;float np=1.-e*e/(p+e-sC);c*=np/p;float g=1.-1./(d*(p-np)+1.);return mix(c,vec3(np),g);}
      void main(){
        vec2 d=vUv-uC; vec3 c;
        // el resplandor estira la luz en forma radial
        if(uFlash>.001){ vec3 s=vec3(0.); float w=0.; float j=h(vUv+fract(uT)); for(int i=0;i<14;i++){float k=(float(i)+j)/14.; float q=1.-k*.55*min(1.,uFlash*1.6); float ww=1.-k*.6; s+=texture2D(tDiffuse,uC+d*q).rgb*ww; w+=ww;} c=s/w*(1.+uFlash*3.); }
        else c=texture2D(tDiffuse,vUv).rgb;
        vec2 v=(vUv-.5)*vec2(min(uAsp,1.3),1.05); c*=mix(1.,smoothstep(1.0,.22,length(v)),.82*(1.-uFlash));
        float r=length(d*vec2(uAsp,1.));
        float fl=smoothstep(.0,.55,uFlash*2.6-r*.9)*smoothstep(0.,.7,uFlash);
        c+=vec3(1.,.80,.50)*exp(-r*r/(.02+uFlash*uFlash*.9))*uFlash*2.6;
        c=neutral(max(c,0.));
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
        c+=(h(vUv*vec2(913.,717.)+fract(uT*7.))-.5)*.028*(1.-uFlash);
        c=mix(c,vec3(1.,.973,.918),fl); c*=uFade;
        gl_FragColor=vec4(c,1.);
      }`
  };

  /* ------------------------------------------------ escena */
  async function build(cv, opts) {
    const X = window.THREE, A = window.INTRO_ASSETS;
    const mobile = opts.mobile;
    const fonts = Promise.all([['IntroCinzel', A.cinzel], ['IntroGaramond', A.garamond]].map(([n, u]) => { try { return new FontFace(n, `url(${u})`).load().then(f => document.fonts.add(f), () => { }); } catch (e) { return null; } }));
    const [saintImg, auraImg] = await Promise.all([loadImg(A.saint), loadImg(A.aura), fonts]);

    const rd = new X.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false });
    rd.toneMapping = X.NoToneMapping; rd.shadowMap.enabled = true; rd.shadowMap.type = X.PCFSoftShadowMap; rd.setClearColor(0x080402, 1);
    const aniso = Math.min(8, rd.capabilities.getMaxAnisotropy());
    const tex = (c, srgb, rep) => { const t = new X.CanvasTexture(c); t.colorSpace = srgb ? X.SRGBColorSpace : X.NoColorSpace; t.anisotropy = aniso; if (rep) { t.wrapS = t.wrapT = X.RepeatWrapping; t.repeat.set(rep, rep); } return t; };

    const sc = new X.Scene(); sc.fog = new X.FogExp2(0x120804, 0.045);
    const cam = new X.PerspectiveCamera(35, 1, 0.1, 60);

    // reflejos cálidos para el oro
    { const e = new X.Scene(), bx = (x, y, z, sx, sy, r, g, b) => { const m = new X.Mesh(new X.PlaneGeometry(sx, sy), new X.MeshBasicMaterial({ color: new X.Color(r, g, b), side: X.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
      e.add(new X.Mesh(new X.SphereGeometry(20, 16, 12), new X.MeshBasicMaterial({ color: new X.Color(.035, .018, .009), side: X.BackSide })));
      bx(-7, 6, -5, 4, 5, 7, 3.6, 1.4); bx(7, 4, -6, 2, 4, 5, 2.4, .8); bx(0, 10, 3, 6, 2, 1.6, .9, .45); bx(5, 3, 8, 2, 2, 1.6, .8, .35);
      const pg = new X.PMREMGenerator(rd); sc.environment = pg.fromScene(e, 0.03).texture; pg.dispose(); }

    // luces
    const key = new X.SpotLight(0xffb066, 150, 24, 0.55, 0.85, 2); key.position.set(-4.6, 6.4, 1.6); key.target.position.set(0.4, 0, 0); key.castShadow = true;
    key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.camera.near = 2; key.shadow.camera.far = 14; key.shadow.radius = 5; sc.add(key, key.target);
    const c1 = new X.PointLight(0xff8a35, 7, 9, 2); c1.position.set(-2.8, 1.75, -1.6);
    const c2 = new X.PointLight(0xff8a35, 6, 9, 2); c2.position.set(3.1, 1.75, -1.7);
    const inner = new X.PointLight(0xffc573, 0, 14, 1.7); inner.position.set(0, .75, .2); const fill = new X.SpotLight(0xffa860, 34, 16, .5, 1, 2); fill.position.set(3.2, 2.6, 6.5); fill.target.position.set(1, .2, 0); sc.add(c1, c2, inner, fill, fill.target);

    // mesa y fondo
    const wood = woodCanvas();
    const table = new X.Mesh(new X.PlaneGeometry(26, 18), new X.MeshStandardMaterial({ map: tex(wood.map, true), bumpMap: tex(wood.bump, false), bumpScale: 4, roughness: .74, metalness: 0, envMapIntensity: .4 }));
    [table.material.map, table.material.bumpMap].forEach(t => { t.wrapS = t.wrapT = X.RepeatWrapping; t.repeat.set(3, 2); t.offset.set(.18, .07); });
    table.rotation.x = -Math.PI / 2; table.position.z = -2; table.receiveShadow = true; sc.add(table);
    const back = new X.Mesh(new X.PlaneGeometry(34, 17), new X.MeshBasicMaterial({ map: tex(backCanvas(), true), fog: false })); back.position.set(0, 4.6, -10.8); sc.add(back);

    /* --- Biblia --- */
    const n = 256, hm = leatherHeight(n, 26), cc = coverCanvases(hm, n), grain = grainCanvas(hm, n, 90, 200);
    const coverMat = new X.MeshPhysicalMaterial({ map: tex(cc.map, true), roughnessMap: tex(cc.orm, false), metalnessMap: tex(cc.orm, false), bumpMap: tex(cc.bump, false), bumpScale: 2.2, roughness: 1, metalness: 1, clearcoat: .18, clearcoatRoughness: .45, envMapIntensity: 1.15 });
    const skinMat = new X.MeshStandardMaterial({ color: 0x43150f, bumpMap: tex(grain, false, 3), bumpScale: 2, roughness: .55, side: X.DoubleSide });
    function coverGeo() {
      const s = new X.Shape(), a = WC, b = HC / 2, r = .07, bv = .008; const x0 = bv, x1 = a - bv, y1 = b - bv;
      s.moveTo(x0, -y1); s.lineTo(x1 - r, -y1); s.quadraticCurveTo(x1, -y1, x1, -y1 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0, y1); s.lineTo(x0, -y1);
      const g = new X.ExtrudeGeometry(s, { depth: CT - bv * 2, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, bv); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / WC, .5 - p.getZ(i) / HC); return g;
    }
    const book = new X.Group(); sc.add(book);
    const cg = coverGeo(), bottom = new X.Mesh(cg, coverMat), hinge = new X.Group(), topC = new X.Mesh(cg, coverMat);
    topC.position.y = TH / 2; hinge.position.y = PY; hinge.add(topC); book.add(bottom, hinge);
    // guarda interior
    const inside = new X.Mesh(new X.PlaneGeometry(W - .02, H), new X.MeshStandardMaterial({ color: 0xcdb083, roughness: .9, side: X.DoubleSide })); inside.rotation.x = Math.PI / 2; inside.position.set(W / 2, TH / 2 - .002, 0); hinge.add(inside);

    // lomo
    const SPN = 14, spine = new X.Mesh(new X.PlaneGeometry(1, 1, SPN, 1), skinMat); spine.geometry.attributes.position.setUsage(X.DynamicDrawUsage); book.add(spine);

    // hojas
    const nv = HOJAS * 2 * (SEG + 1) * 2, fp = new Float32Array(nv * 3), fn = new Float32Array(nv * 3), fu = new Float32Array(nv * 2), fA = [], fB = [];
    const ne = HOJAS * (2 * (SEG + 1) * 2 + 4), ep = new Float32Array(ne * 3), en = new Float32Array(ne * 3), ec = new Float32Array(ne * 3), ei = [];
    const R = rng(99), jit = [], tone = []; for (let k = 0; k < HOJAS; k++) { jit.push(R() * .010); tone.push(.62 + R() * .5); }
    for (let k = 0; k < HOJAS; k++) {
      const b = k * 4 * (SEG + 1);
      for (let s = 0; s < 2; s++) for (let i = 0; i <= SEG; i++) for (let z = 0; z < 2; z++) {
        const v = b + s * 2 * (SEG + 1) + i * 2 + z, u = i / SEG, abierta = (s && k === IZQ - 1) || (!s && k === IZQ), fi = abierta ? fA : fB; fu[v * 2] = s ? .5 - .5 * u : .5 + .5 * u; fu[v * 2 + 1] = abierta ? 1 - z : (1 - z) * .5 + (k % 2 ? .5 : 0);
        if (i < SEG && !z) s ? fi.push(v, v + 2, v + 1, v + 1, v + 2, v + 3) : fi.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
      const e = k * (4 * (SEG + 1) + 4);
      for (let z = 0; z < 2; z++) for (let i = 0; i <= SEG; i++) { const v = e + z * 2 * (SEG + 1) + i * 2; en[v * 3 + 2] = en[v * 3 + 5] = z ? 1 : -1; if (i < SEG) z ? ei.push(v, v + 1, v + 2, v + 1, v + 3, v + 2) : ei.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
      const f = e + 4 * (SEG + 1); ei.push(f, f + 1, f + 2, f + 1, f + 3, f + 2);
      for (let i = e; i < f + 4; i++) { ec[i * 3] = tone[k]; ec[i * 3 + 1] = tone[k] * .97; ec[i * 3 + 2] = tone[k] * .9; }
    }
    const mkG = (p, nn, idx) => { const g = new X.BufferGeometry(); const a = new X.BufferAttribute(p, 3), b = new X.BufferAttribute(nn, 3); a.setUsage(X.DynamicDrawUsage); b.setUsage(X.DynamicDrawUsage); g.setAttribute('position', a); g.setAttribute('normal', b); g.setIndex(idx); return g; };
    const TX = window.INTRO_TEXTOS, pA = pagesCanvas([[TX.abiertaIzq, TX.abiertaDer]], 1), pB = pagesCanvas([[TX.hojaA1, TX.hojaA2], [TX.hojaB1, TX.hojaB2]], .75), glow = tex(glowCanvas(), true); window.INTRO_RANGOS = pA.rango.concat(pB.rango); if (window.INTRO_DEBUG) window.INTRO_PAGINAS = [pA, pB];
    const fg = mkG(fp, fn, fA.concat(fB)), eg = mkG(ep, en, ei); fg.setAttribute('uv', new X.BufferAttribute(fu, 2)); eg.setAttribute('color', new X.BufferAttribute(ec, 3));
    fg.addGroup(0, fA.length, 0); fg.addGroup(fA.length, fB.length, 1);
    const faceMats = [pA, pB].map(cv2 => new X.MeshStandardMaterial({ map: tex(cv2, true), emissive: new X.Color(1, .72, .38), emissiveMap: glow, emissiveIntensity: 0, roughness: .85, envMapIntensity: .6 }));
    const edgeMat = new X.MeshStandardMaterial({ color: 0xf0bd62, vertexColors: true, roughness: .45, metalness: .35, side: X.DoubleSide, emissive: new X.Color(1, .55, .2), emissiveIntensity: 0 });
    const faces = new X.Mesh(fg, faceMats), edges = new X.Mesh(eg, edgeMat); faces.frustumCulled = edges.frustumCulled = spine.frustumCulled = false; book.add(faces, edges);
    [bottom, topC, spine, faces, edges].forEach(m => { m.castShadow = m.receiveShadow = true; });

    // cinta marcadora
    { const pts = [[.26, PY + .012, -1.36], [.26, PY + .03, -.4], [.25, PY + .03, .6], [.24, PY + .014, 1.38], [.23, PY - .06, 1.50], [.20, .05, 1.60], [.16, .012, 1.80], [.24, .012, 2.02]].map(p => new X.Vector3(...p)), cu = new X.CatmullRomCurve3(pts), N = 70, p = [], ix = [];
      for (let i = 0; i <= N; i++) { const q = cu.getPoint(i / N), tw = .045; p.push(q.x - tw, q.y, q.z, q.x + tw, q.y, q.z); if (i < N) { const v = i * 2; ix.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); } }
      const g = new X.BufferGeometry(); g.setAttribute('position', new X.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals();
      const m = new X.Mesh(g, new X.MeshStandardMaterial({ color: 0x9c1414, roughness: .45, side: X.DoubleSide })); m.castShadow = true; m.receiveShadow = true; book.add(m); }

    const th = new Float32Array(HOJAS), thc = t => Math.PI * ease((t - T.abrir) / 2.5);
    function leafAngle(k, t) { const last = Math.max(0, k - (IZQ - 7)); return Math.PI * ease((t - (T.abrir + .28 + k * .022 + last * .13)) / (2.5 - last * .10)); }
    const cxA = new Float32Array(SEG + 1), cyA = new Float32Array(SEG + 1), ph = new Float32Array(SEG + 1);
    const dip = [], bmp = []; for (let i = 0; i <= SEG; i++) { const u = i / SEG; dip.push(Math.exp(-Math.pow(u / .075, 2))); bmp.push(Math.pow(u, .7) * Math.exp(-u * 4.2) * 3.6 * (1 - u)); }
    let lastBook = -1;
    function poseBook(t) {
      const tt = clamp(t, 0, T.abrir + 5); if (tt === lastBook) return; lastBook = tt;
      const c = thc(t); hinge.rotation.z = c;
      let prev = c, avg = 0; const s = TH / HOJAS;
      for (let k = 0; k < HOJAS; k++) {
        const L = k < IZQ; let a = 0, w = 0; if (L) { a = Math.min(prev, leafAngle(k, t)); w = (leafAngle(k, t + .03) - leafAngle(k, t - .03)) / .06; prev = a; avg += a / IZQ; } th[k] = a;
        const o = L ? a / Math.PI : ease(avg / Math.PI), len = W - jit[k], curl = w * (.20 + .10 * (k / IZQ));
        let x = 0, y = 0;
        for (let i = 0; i <= SEG; i++) { const u = i / SEG; ph[i] = clamp(a - curl * u * u, 0, Math.PI); cxA[i] = x; cyA[i] = y; const m = clamp(a - curl * (u + .5 / SEG) * (u + .5 / SEG), 0, Math.PI); x += Math.cos(m) * len / SEG; y += Math.sin(m) * len / SEG; }
        // reparto del grosor: la mitad que se abre queda exactamente en TH/2
        const half = L ? TH / 2 / IZQ : TH / 2 / (HOJAS - IZQ), nu = L ? TH / 2 - k * half : -(k - IZQ) * half, nl = nu - half;
        const b = k * 4 * (SEG + 1), e = k * (4 * (SEG + 1) + 4);
        for (let i = 0; i <= SEG; i++) {
          const cs = Math.cos(ph[i]), sn = Math.sin(ph[i]);
          for (let q = 0; q < 2; q++) {
            const nn = q ? nl : nu, h = L ? TH / 2 - nn : TH / 2 + nn, sh = h * o * (dip[i] * .92 - bmp[i] * .20), d = L ? nn + sh : nn - sh;
            const px = cxA[i] - sn * d, py = Math.max(CT * .5, PY + cyA[i] + cs * d);
            for (let z = 0; z < 2; z++) {
              const v = (b + q * 2 * (SEG + 1) + i * 2 + z) * 3, zz = z ? H / 2 : -H / 2; fp[v] = px; fp[v + 1] = py; fp[v + 2] = zz;
              const w2 = (e + z * 2 * (SEG + 1) + i * 2 + q) * 3; ep[w2] = px; ep[w2 + 1] = py; ep[w2 + 2] = zz;
              if (i === SEG) { const f = (e + 4 * (SEG + 1) + q * 2 + z) * 3; ep[f] = px; ep[f + 1] = py; ep[f + 2] = zz; en[f] = cs; en[f + 1] = sn; en[f + 2] = 0; }
            }
          }
        }
        for (let q = 0; q < 2; q++) for (let i = 0; i <= SEG; i++) {
          const i0 = Math.max(0, i - 1), i1 = Math.min(SEG, i + 1), a0 = (b + q * 2 * (SEG + 1) + i0 * 2) * 3, a1 = (b + q * 2 * (SEG + 1) + i1 * 2) * 3;
          let dx = fp[a1] - fp[a0], dy = fp[a1 + 1] - fp[a0 + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const sg = q ? -1 : 1;
          for (let z = 0; z < 2; z++) { const v = (b + q * 2 * (SEG + 1) + i * 2 + z) * 3; fn[v] = -dy * sg; fn[v + 1] = dx * sg; fn[v + 2] = 0; }
        }
      }
      fg.attributes.position.needsUpdate = fg.attributes.normal.needsUpdate = eg.attributes.position.needsUpdate = eg.attributes.normal.needsUpdate = true;
      const hh = TH / 2 + CT, ax = -Math.sin(c) * hh, ay = PY + Math.cos(c) * hh, bl = .17 * Math.cos(c / 2), dx = -Math.cos(c / 2) * bl, dy = -Math.sin(c / 2) * bl, sp = spine.geometry.attributes.position;
      for (let i = 0; i <= SPN; i++) { const u = i / SPN, q = Math.pow(Math.sin(u * Math.PI), .55) * .8, x = ax * u + dx * q + .012, y = Math.max(.006, ay * u + dy * q); sp.setXYZ(i, x, y, -HC / 2 + .006); sp.setXYZ(i + SPN + 1, x, y, HC / 2 - .006); }
      sp.needsUpdate = true; spine.geometry.computeVertexNormals();
    }

    /* --- velas y rosario --- */
    const flames = [];
    const wax = new X.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: .46, emissive: 0xff8a2a, emissiveIntensity: .045, clearcoat: .35, clearcoatRoughness: .35, side: X.DoubleSide });
    const brass = new X.MeshStandardMaterial({ color: 0x4d3517, metalness: .75, roughness: .62, bumpMap: tex(grain, false, 2), bumpScale: 1.5 });
    const ridge = (a, w) => { a = Math.atan2(Math.sin(a), Math.cos(a)) / w; return Math.abs(a) < 1 ? Math.pow(Math.cos(a * Math.PI / 2), 1.3) : 0; };
    function blob(x, z, q, seed, hh) { // charquito de cera endurecida
      const rr = rng(seed), N = 30, M = 7, ph1 = rr() * 6, ph2 = rr() * 6, p = [], cl = [], ix = [];
      for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, u = j / M, R0 = q * (1 + .15 * Math.sin(a * 2 + ph1) + .07 * Math.sin(a * 3 + ph2)) * u; p.push(x + Math.cos(a) * R0, .004 + hh * Math.pow(1 - u * u, .55), z + Math.sin(a) * R0); cl.push(.52, .34, .16); if (j < M) { const n1 = (i + 1) % N, b = j * N; ix.push(b + i, b + n1, b + N + i, b + n1, b + N + n1, b + N + i); } }
      const g = new X.BufferGeometry(); g.setAttribute('position', new X.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new X.BufferAttribute(new Float32Array(cl), 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new X.Mesh(g, wax); m.receiveShadow = true; m.castShadow = true; sc.add(m);
    }
    function candle(x, z, h, rad, seed) { // cada vela es distinta: torcida, con el borde hundido y cera escurrida
      const rr = rng(seed), N = mobile ? 64 : 88, M = mobile ? 38 : 48, ph = [rr() * 6, rr() * 6, rr() * 6, rr() * 6], drips = [], low = rr() * 6.28;
      for (let i = 0, m = 6 + (rr() * 4 | 0); i < m; i++) { const a = i / m * 6.28 + (rr() - .5) * .8, near = .5 + .5 * Math.cos(a - low); drips.push({ a, w: .13 + rr() * .13, end: h * Math.max(.02, .82 - near * .62 - rr() * .35), t: .018 + rr() * .020 + near * .010, wob: rr() * 6 }); }
      const rim = a => h - .035 - .075 * Math.pow(.5 + .5 * Math.cos(a - low), 2) + .016 * Math.sin(a * 3 + ph[0]) + .010 * Math.sin(a * 7 + ph[1]);
      const R = (a, y) => {
        let v = rad * (1 + .035 * Math.sin(a * 2 + ph[0] + y * 2.2) + .022 * Math.sin(a * 5 + ph[1] - y * 4) + .012 * Math.sin(y * 19 + ph[2] + Math.sin(a * 2) * 1.5)) * (1.03 - .05 * y / h);
        let d = 0; for (const q of drips) { const aa = a - q.a - Math.sin(y * 6 + q.wob) * .045, up = 1 / (1 + Math.exp(-(y - q.end) / .012)), bead = Math.exp(-Math.pow((y - q.end - .022) / .034, 2)); d = Math.max(d, q.t * ridge(aa, q.w * (1 + .35 * bead)) * (up * .8 * (1 - .5 * sat((y - h + .16) / .12)) + bead * .95)); }
        return v + d + rad * .55 * Math.exp(-y / .035) * (.55 + .45 * Math.sin(a * 3 + ph[3]) * Math.sin(a * 2 + ph[1]));
      };
      const p = [], cl = [], ix = [], put = (a, q, y, k) => { p.push(Math.cos(a) * q, y, Math.sin(a) * q); const t = Math.pow(sat((y - h * .55) / (h * .45)), 2) * .22; cl.push((.80 + t) * k, (.575 + t * .8) * k, (.30 + t * .45) * k); };
      const rows = M + 7;
      for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, t = rim(a);
        if (j <= M) { const y = Math.pow(j / M, .92) * t; put(a, R(a, y), y, .90 + .10 * Math.sin(y * 9 + ph[2] + a)); }
        else { const u = (j - M) / 6, e = R(a, t); put(a, Math.max(.0005, e * (1 - u) * (u < .2 ? 1 : .97)), u >= .5 ? h - .125 : t + (h - .125 - t) * Math.pow(u * 2, 1.5) + (u < .2 ? .006 : 0), 1.12); }
        if (j < rows - 1) { const b = j * N, q = (i + 1) % N; ix.push(b + i, b + N + i, b + q, b + q, b + N + i, b + N + q); } }
      const g = new X.BufferGeometry(); g.setAttribute('position', new X.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new X.BufferAttribute(new Float32Array(cl), 3)); g.setIndex(ix); g.computeVertexNormals();
      const G = new X.Group(); G.position.set(x, .045, z); G.rotation.set((rr() - .5) * .07, 0, (rr() - .5) * .07); sc.add(G);
      const m = new X.Mesh(g, wax); m.castShadow = m.receiveShadow = true;
      const wk = new X.Mesh(new X.CylinderGeometry(.009, .015, .15, 6), new X.MeshBasicMaterial({ color: 0x120803 })); wk.position.y = h - .055; const wa = (rr() - .5) * .45; wk.rotation.z = wa;
      const f = new X.Mesh(new X.PlaneGeometry(.62, .72), new X.ShaderMaterial({ vertexShader: FLAME_VS, fragmentShader: FLAME_FS, uniforms: { uT: { value: 0 }, uS: { value: x * 7 + z } }, transparent: true, depthWrite: false, blending: X.AdditiveBlending })); f.position.set(-Math.sin(wa) * .07, h - .055 + Math.cos(wa) * .07, 0); flames.push(f); G.add(m, wk, f);
      const pl = new X.Mesh(new X.LatheGeometry([[0, .012], [rad * 1.5, .012], [rad * 1.75, .03], [rad * 1.95, .062], [rad * 2.02, .058], [rad * 1.9, .02], [rad * 1.6, 0], [0, 0]].map(q => new X.Vector2(...q)), 40), brass); pl.position.set(x, .012, z); pl.scale.z = .97 + rr() * .05; pl.castShadow = pl.receiveShadow = true; sc.add(pl);
      // gotas caídas en la mesa
      for (let i = 0, k = 1 + (rr() * 3 | 0); i < k; i++) { const a = low + (rr() - .5) * 2, q = rad * 2.15 + rr() * .28; blob(x + Math.cos(a) * q, z + Math.sin(a) * q, .02 + rr() * .035, seed * 10 + i, .016); }
    }
    candle(-2.95, -1.75, 1.25, .2, 3); candle(-3.5, -1.15, .62, .23, 8); candle(-2.45, -2.45, .92, .165, 15); candle(3.35, -1.95, .74, .22, 22); candle(3.0, -2.75, 1.42, .18, 31);
    blob(-2.5, -1.15, .075, 77, .02); blob(2.62, -1.75, .06, 78, .018);
    { // rosario de madera
      const bead = new X.MeshPhysicalMaterial({ color: 0x5a2a12, roughness: .32, clearcoat: .5, clearcoatRoughness: .3 }), lp = [[2.75, .1], [3.1, -.35], [3.65, -.2], [3.85, .35], [3.6, .95], [3.1, 1.15], [2.75, .75]].map(p => new X.Vector3(p[0], .05, p[1]));
      const loop = new X.CatmullRomCurve3(lp, true), N = 54, tail = new X.CatmullRomCurve3([[3.1, 1.15], [2.95, 1.45], [3.05, 1.75], [2.9, 1.98]].map(p => new X.Vector3(p[0], .05, p[1])));
      const im = new X.InstancedMesh(new X.SphereGeometry(.043, 14, 10), bead, N + 5), M = new X.Matrix4(); let q = 0;
      for (let i = 0; i < N; i++) { const p = loop.getPointAt(i / N), s = i % 11 === 0 ? 1.35 : 1; M.makeScale(s, s, s).setPosition(p.x, .044 * s, p.z); im.setMatrixAt(q++, M); }
      for (let i = 0; i < 5; i++) { const p = tail.getPointAt((i + .6) / 5.4), s = i % 4 === 0 ? 1.35 : 1; M.makeScale(s, s, s).setPosition(p.x, .044 * s, p.z); im.setMatrixAt(q++, M); }
      im.castShadow = im.receiveShadow = true; sc.add(im);
      const cord = new X.MeshStandardMaterial({ color: 0x2a1408, roughness: .9 }); sc.add(new X.Mesh(new X.TubeGeometry(loop, 90, .010, 5, true), cord), new X.Mesh(new X.TubeGeometry(tail, 24, .010, 5), cord));
      const gm = new X.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: .3 }), cr = new X.Group(), v = new X.Mesh(new X.BoxGeometry(.055, .035, .42), gm), h = new X.Mesh(new X.BoxGeometry(.26, .035, .055), gm); h.position.z = -.07; cr.add(v, h); cr.position.set(2.82, .03, 2.2); cr.rotation.y = .35; cr.children.forEach(m => { m.castShadow = true; }); sc.add(cr);
    }

    /* --- luz, santo y partículas --- */
    const add = { transparent: true, depthWrite: false, blending: X.AdditiveBlending };
    const u = { uT: { value: 0 }, uPx: { value: 1000 }, uReveal: { value: 0 }, uEnd: { value: 0 }, uGone: { value: 0 }, uI: { value: 0 }, uHalo: { value: 0 }, uSpread: { value: .5 }, uGlow: { value: 0 }, uAura: { value: 0 }, uSp: { value: 0 } };
    const holy = new X.Group(); sc.add(holy);                 // siempre mira a la cámara (giro horizontal)
    const headPx = [295, 185], hx = (headPx[0] / 645 - .5) * SW + .11, hy = (1 - headPx[1] / 960) * SH + SY;
    const rays = new X.Mesh(new X.PlaneGeometry(14, 8.4), new X.ShaderMaterial({ ...add, vertexShader: `varying vec3 vP; void main(){vP=position+vec3(0.,4.,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: RAYS_FS, uniforms: { uT: u.uT, uI: u.uI, uHalo: u.uHalo, uSpread: u.uSpread, uHead: { value: new X.Vector2(hx, hy - .2) } } }));
    rays.position.set(0, 4.2, -.35); rays.renderOrder = 2; holy.add(rays);
    const stx = new X.Texture(saintImg); stx.colorSpace = X.NoColorSpace; stx.anisotropy = aniso; stx.needsUpdate = true;
    const atx = new X.Texture(auraImg); atx.needsUpdate = true;
    const auraM = new X.Mesh(new X.PlaneGeometry(SW * 1.5, SH * 1.5), new X.ShaderMaterial({ ...add, vertexShader: QUAD_VS, fragmentShader: AURA_FS, uniforms: { uMap: { value: atx }, uI: u.uAura, uT: u.uT } })); auraM.position.set(.11, SY + SH / 2, -.2); auraM.renderOrder = 3; holy.add(auraM);
    const saint = new X.Mesh(new X.PlaneGeometry(SW, SH), new X.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: SAINT_FS, uniforms: { uMap: { value: stx }, uT: u.uT, uReveal: u.uReveal, uGlow: u.uGlow, uEnd: u.uEnd, uGone: u.uGone }, transparent: true, depthWrite: false, blending: X.CustomBlending, blendEquation: X.AddEquation, blendSrc: X.OneFactor, blendDst: X.OneMinusSrcAlphaFactor })); saint.position.set(.11, SY + SH / 2, 0); saint.renderOrder = 4; holy.add(saint);

    const luces = [], uAmb = { value: 0 };
    { // cada partícula conoce su lugar y su color dentro de la imagen
      const w = 323, h = 480, c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(saintImg, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, cdf = new Float32Array(w * h); let sum = 0;
      for (let i = 0; i < w * h; i++) { const a = d[i * 4 + 3] / 255, l = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; sum += a * a * (.05 + l); cdf[i] = sum; }
      const N = mobile ? 26000 : 60000, r = rng(1231), tg = new Float32Array(N * 3), cl = new Float32Array(N * 3), rn = new Float32Array(N * 4), st = new Float32Array(N), lin = v => Math.pow(v / 255, 2.2);
      for (let i = 0; i < N; i++) {
        const q = r() * sum; let lo = 0, hi = w * h - 1; while (lo < hi) { const m = (lo + hi) >> 1; cdf[m] < q ? lo = m + 1 : hi = m; }
        const px = lo % w, py = (lo / w) | 0, yy = 1 - (py + r()) / h; tg.set([((px + r()) / w - .5) * SW + .11, yy * SH + SY, .02 + r() * .05], i * 3); cl.set([lin(d[lo * 4]), lin(d[lo * 4 + 1]), lin(d[lo * 4 + 2])], i * 3); rn.set([r(), r(), r(), r()], i * 4); st[i] = T.particulas + yy * .9 + r() * r() * .5;
      }
      const gg = new X.BufferGeometry(); gg.setAttribute('position', new X.BufferAttribute(tg, 3)); gg.setAttribute('aTarget', new X.BufferAttribute(tg, 3)); gg.setAttribute('aColor', new X.BufferAttribute(cl, 3)); gg.setAttribute('aRand', new X.BufferAttribute(rn, 4)); gg.setAttribute('aStart', new X.BufferAttribute(st, 1));
      const pt = new X.Points(gg, new X.ShaderMaterial({ ...add, vertexShader: PART_VS, fragmentShader: PART_FS, uniforms: { uT: u.uT, uPx: u.uPx, uReveal: u.uReveal, uEnd: u.uEnd, uGone: u.uGone, uDen: { value: 60000 / N } } })); pt.frustumCulled = false; pt.renderOrder = 5; holy.add(pt);
      const S = mobile ? 900 : 1900, sr = new Float32Array(S * 4); for (let i = 0; i < S * 4; i++) sr[i] = r(); const sg = new X.BufferGeometry(); sg.setAttribute('position', new X.BufferAttribute(new Float32Array(S * 3), 3)); sg.setAttribute('aRand', new X.BufferAttribute(sr, 4));
      const sp = new X.Points(sg, new X.ShaderMaterial({ ...add, vertexShader: SPARK_VS, fragmentShader: SPARK_FS, uniforms: { uT: uAmb, uPx: u.uPx, uI: u.uSp, uDust: { value: .3 } } })); sp.frustumCulled = false; sp.renderOrder = 6; sc.add(sp); luces.push(sp);
    }

    /* --- posproceso --- */
    const rt = new X.WebGLRenderTarget(4, 4, { type: X.HalfFloatType, samples: mobile ? 2 : 4 }), comp = new X.EffectComposer(rd, rt), bloom = new X.UnrealBloomPass(new X.Vector2(4, 4), .5, .65, .82), fin = new X.ShaderPass(FINAL);
    fin.uniforms.uC.value = new X.Vector2(.5, .5); comp.addPass(new X.RenderPass(sc, cam)); comp.addPass(bloom); comp.addPass(fin);

    /* --- cámara: t, objetivo xyz, distancia, giro°, altura° --- */
    const K = [[.35, .86, .16, .12, 6.9, 9, 41], [2.2, .55, .40, .05, 6.1, 5, 37], [3.9, .08, .62, 0, 5.4, 2, 31], [5.3, 0, 1.45, 0, 6.0, 0, 17], [6.6, 0, 1.92, 0, 6.0, 0, 9.5], [7.5, 0, 2.0, 0, 5.4, 0, 7.5], [8.5, 0, 2.05, 0, 5.1, 0, 7]];
    function key7(t) {
      let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], s = clamp((t - a[0]) / h, 0, 1), p = K[i - 1], q = K[i + 2], out = [];
      for (let j = 1; j < 7; j++) { const m0 = p ? (b[j] - p[j]) / (b[0] - p[0]) : 0, m1 = q ? (q[j] - a[j]) / (q[0] - a[0]) : (b[j] - a[j]) / h, s2 = s * s, s3 = s2 * s; out.push((2 * s3 - 3 * s2 + 1) * a[j] + (s3 - 2 * s2 + s) * h * m0 + (-2 * s3 + 3 * s2) * b[j] + (s3 - s2) * h * m1); } return out;
    }
    const pv = new X.Vector3(); let PR = 1, asp = 1;
    function resize(pr) {
      if (pr) PR = pr; const w = Math.max(1, cv.clientWidth), h = Math.max(1, cv.clientHeight); asp = w / h; rd.setPixelRatio(PR); rd.setSize(w, h, false); comp.setPixelRatio(PR); comp.setSize(w, h);
      bloom.resolution.set(w, h); cam.aspect = asp; const tv = Math.max(Math.tan(17.5 * Math.PI / 180), .235 / asp); cam.fov = 2 * Math.atan(tv) * 180 / Math.PI; cam.updateProjectionMatrix(); u.uPx.value = h * PR / (2 * tv); FINAL.asp = asp;
    }
    function render(t, extra = 0, pausa = 0) {
      const ta = t + extra + pausa;   // pausa: tiempo que la figura lleva esperando, sigue viva
      poseBook(t);
      // Mientras espera el toque, la cámara respira: se acerca y vuelve cada V.ciclo segundos
      const aire = .5 - .5 * Math.cos(pausa / V.ciclo * Math.PI * 2);
      const [x, y, z, d0, az0, el] = key7(t), d = d0 * (1 - .035 * aire), az = az0 + 1.8 * aire, ra = az * Math.PI / 180, re = el * Math.PI / 180; cam.position.set(x + d * Math.sin(ra) * Math.cos(re), y + d * Math.sin(re), z + d * Math.cos(ra) * Math.cos(re)); cam.lookAt(x, y, z);
      holy.rotation.y = Math.atan2(cam.position.x, cam.position.z) * ss(T.particulas - 1, T.particulas + 2, t);
      const leak = ss(T.luz, T.luz + 2.2, t), erupt = ss(T.particulas - .4, T.particulas + 1.2, t), form = ss(T.imagen - 1.1, T.imagen + .5, t), end = ss(T.resplandor, T.fin, t), fk = Math.sin(ta * 9.1) * .06 + Math.sin(ta * 15.7 + 1) * .04 + Math.sin(ta * 4.3) * .05;
      u.uT.value = t + pausa; u.uReveal.value = sat((t - T.imagen) / 1.0); u.uEnd.value = end; u.uGone.value = ss(T.resplandor, T.resplandor + .16, t); u.uGlow.value = form;
      u.uI.value = leak * .42 + erupt * .22 - form * .30 + end * 2.5; u.uSpread.value = .35 + leak * .35 + erupt * .75; u.uHalo.value = form * (.62 + .22 * aire) + end * 3; u.uAura.value = ss(T.particulas + 1.6, T.imagen + .8, t) * (.34 + .12 * aire) + end * 2; u.uSp.value = leak * .35 + erupt * .75 - form * .35;
      luces.forEach(p => { p.renderOrder = u.uReveal.value > .5 ? 3.5 : 6; });   // al final las chispas quedan detrás del santo
      c1.intensity = 7 * (1 + fk); c2.intensity = 6 * (1 - fk); key.intensity = 215 * (1 + fk * .25) * (1 - .35 * erupt); inner.intensity = leak * 6 + erupt * 3 - form * 4 + end * 40; inner.position.y = .55 + erupt * .5;
      faceMats.forEach(m => { m.emissiveIntensity = leak * 1.5 + erupt * .5 - form * .9 + end * 3; }); edgeMat.emissiveIntensity = 0; back.material.color.setScalar(.8 - .3 * form); flames.forEach(f => { f.material.uniforms.uT.value = ta; }); uAmb.value = ta;
      bloom.strength = .26 + .12 * leak - .16 * form + end * .9;
      const f = fin.uniforms; f.uT.value = ta; f.uFade.value = 1; f.uFlash.value = Math.pow(sat((t - T.resplandor) / (T.indice - T.resplandor)), 1.6); f.uAsp.value = asp; pv.set(.05, 2.5, 0).project(cam); f.uC.value.set(pv.x * .5 + .5, pv.y * .5 + .5);
      comp.render();
    }
    function dispose() { sc.traverse(o => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach(m => { for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); } m.dispose(); }); }); comp.dispose(); bloom.dispose(); rt.dispose(); rd.dispose(); rd.forceContextLoss(); }
    // esquinas del santo en pantalla (px): sup-izq, sup-der, inf-izq, inf-der
    function corners() { saint.updateWorldMatrix(true, false); return [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => { pv.set(a * SW / 2, b * SH / 2, 0).applyMatrix4(saint.matrixWorld).project(cam); return [(pv.x * .5 + .5) * cv.clientWidth, (.5 - pv.y * .5) * cv.clientHeight]; }); }
    const px1 = new Uint8Array(4), sync = () => { const g = rd.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px1); };
    const warm = () => { for (let i = 0; i < 90; i++) poseBook(i * .05); }, wake = () => { lastBook = -1; };
    return { render, resize, dispose, corners, sync, warm, wake };
  }

  /* ------------------------------------------------ vuelo hacia el index
     Un lienzo transparente sobre la página: cada punto es un pixel de la
     imagen; se suelta de la figura de luz y vuelve a armarse sobre <img>. */
  async function flight(cv, mobile) {
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return null;
    const img = await loadImg(window.INTRO_VUELO.imagen), w = mobile ? 215 : 322, h = mobile ? 320 : 480, c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, r = rng(77), A = [], C = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] > 10) { A.push((x + .5) / w, (y + .5) / h, r(), r()); C.push(d[i], d[i + 1], d[i + 2], d[i + 3]); } }
    const n = A.length / 4, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, P = gl.createProgram();
    gl.attachShader(P, sh(gl.VERTEX_SHADER, `
      attribute vec4 a; attribute vec4 c; uniform vec2 uS,uK[4]; uniform vec4 uR; uniform float uT,uPR,uW,uIn,uOut,uLuz,uA; varying vec4 vC; varying float vK;
      const float PI=3.14159265;
      void main(){
        vec2 p0=mix(mix(uK[0],uK[1],a.x),mix(uK[2],uK[3],a.x),a.y), p1=uR.xy+a.xy*uR.zw;
        float del=(1.-a.y)*.10+a.z*a.z*.18, k=clamp((uT-del)/.72,0.,1.); float e=mix(k*k*(3.-2.*k),1.-(1.-k)*(1.-k),.55);
        vec2 dir=p1-p0; float L=length(dir)+1.; vec2 nn=vec2(-dir.y,dir.x)/L; float m=sin(PI*k);
        // tres corrientes que ondulan y se trenzan durante el viaje
        float st=floor(a.w*3.)-1.; float amp=min(L*.22,170.)+30.;
        vec2 p=mix(p0,p1,e)+nn*m*amp*(st*.75*sin(e*PI*2.+st*2.)+(a.z-.5)*.7-.35)+vec2(sin(a.w*50.+uT*9.),cos(a.z*50.+uT*8.))*m*16.;
        float br=.5+.5*sin(a.w*80.+uT*22.); p+=(1.-step(.001,k))*vec2(sin(a.w*90.+uA*2.6),cos(a.z*90.+uA*2.2))*1.1;
        float px0=length(uK[1]-uK[0])/uW, px1=uR.z/uW, set=smoothstep(.9,1.,k);
        float sz=mix(mix(px0,max(1.4,px1*.95)*(1.+a.z*1.3),smoothstep(0.,.15,k)),px1,set);
        vec3 col=c.rgb; float l=dot(col,vec3(.3,.59,.11));
        vec3 oro=mix(vec3(.50,.25,.06),vec3(.97,.76,.40),smoothstep(.05,.8,l));
        vec3 vue=mix(vec3(.80,.50,.14),vec3(1.,.80,.42),br);
        vec3 q=mix(oro,vue,smoothstep(0.,.2,k)); q=mix(q,col,smoothstep(.62,1.,k));
        q=mix(q,mix(vec3(1.,.66,.30),vec3(1.,.90,.66),l)*(.35+.75*l+.35*m),uLuz);
        float al=mix(c.a,max(c.a,.55)*(.55+.45*br),m); al*=mix(1.,.55+.45*sin(a.w*60.+uA*3.5),(1.-step(.001,k))*uLuz); float ini=uIn;
        vC=vec4(q,al*ini*uOut); vK=set;
        gl_Position=vec4(p/uS*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); gl_PointSize=max(1.,(sz+set*.35)*uPR);
      }`)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, `precision mediump float; uniform mediump float uLuzF; varying vec4 vC; varying float vK; void main(){ float d=length(gl_PointCoord-.5)*2.; float f=mix(smoothstep(1.05,.45,d),1.,vK); float a=vC.a*f; gl_FragColor=vec4(vC.rgb*a,a*(1.-uLuzF*.75)); }`));
    gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return null; gl.useProgram(P);
    const buf = (name, arr, type, norm) => { const b = gl.createBuffer(), l = gl.getAttribLocation(P, name); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, type, norm, 0, 0); };
    buf('a', new Float32Array(A), gl.FLOAT, false); buf('c', new Uint8Array(C), gl.UNSIGNED_BYTE, true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const U = {}; ['uS', 'uK', 'uR', 'uT', 'uPR', 'uW', 'uIn', 'uOut', 'uLuz', 'uLuzF', 'uA'].forEach(k => { U[k] = gl.getUniformLocation(P, k); }); gl.uniform1f(U.uW, w);
    return {
      // k: esquinas de salida, R: rectángulo de llegada, t: avance 0..1
      draw(k, R, t, vin, vout, luz = 0, vivo = 0) {
        gl.uniform1f(U.uA, vivo);
        gl.uniform1f(U.uLuz, luz); gl.uniform1f(U.uLuzF, luz);
        const cw = cv.clientWidth, ch = cv.clientHeight, pr = Math.min(window.devicePixelRatio || 1, 2), W2 = Math.round(cw * pr), H2 = Math.round(ch * pr); if (cv.width !== W2 || cv.height !== H2) { cv.width = W2; cv.height = H2; }
        gl.viewport(0, 0, W2, H2); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(U.uS, cw, ch); gl.uniform2fv(U.uK, new Float32Array(k.flat())); gl.uniform4f(U.uR, R.left, R.top, R.width, R.height); gl.uniform1f(U.uT, t); gl.uniform1f(U.uPR, pr); gl.uniform1f(U.uIn, vin); gl.uniform1f(U.uOut, vout); gl.drawArrays(gl.POINTS, 0, n);
      },
      dispose() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
  }

  /* ------------------------------------------------ reproducción */
  // canvas: escena · flyCanvas: lienzo transparente · target: <img> del index donde se arma el santo
  // La historia arranca aquí, y frena suave antes de esperar el toque
  const INICIO = 1 / 3, FRENO = 6.3;
  const freno = t => (t <= FRENO ? 1 : Math.max(.03, Math.sqrt(Math.max(0, 1 - (t - FRENO) / (T.espera - FRENO)))));

  async function play({ canvas: cv, flyCanvas, target, empezar, continuar, onReady, onDepart, onFlash, onLand, onEnd }) {
    const mobile = Math.min(window.innerWidth, window.innerHeight) < 700 || /Android|iPhone|iPad/i.test(navigator.userAgent);
    const [s, fly] = await Promise.all([build(cv, { mobile }), flyCanvas && target ? flight(flyCanvas, mobile).catch(() => null) : null]);
    let q = Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 1.5), t = 0, last = 0, alive = true, scene = true, departed = false, flashed = false, landed = false, n = 0, acc = 0, real = 0, K = null, waiting = true;
    if (!mobile && window.innerWidth * window.innerHeight * q * q > 3.2e6) q = Math.max(.8, Math.sqrt(3.2e6 / (window.innerWidth * window.innerHeight)));
    // Todo lo pesado ocurre aquí, detrás de la imagen inicial: compilar shaders, subir
    // texturas y elegir la resolución. Así nada tironea cuando empieza el movimiento.
    const frame = () => new Promise(ok => requestAnimationFrame(ok));
    s.resize(q); for (const w of [0, T.abrir + 1.6, T.imagen + .5, T.resplandor + .4]) { s.render(w); s.sync(); await frame(); }
    if (fly) fly.draw(s.corners(), { left: 0, top: 0, width: 1, height: 1 }, 0, 0, 0);
    const cost = () => { let b = 1e9; for (let i = 0; i < 3 && (i === 0 || b < 120); i++) { const a = performance.now(); s.render(T.particulas + 1.5 + i * .1); s.sync(); b = Math.min(b, performance.now() - a); } return b; };
    for (let i = 0; i < 2; i++) { const c = cost(); if (c < 13 || q <= .5) break; q = Math.max(.5, q * Math.max(.5, Math.sqrt(11 / c))); s.resize(q); await frame(); }
    if (cost() > 45) { s.dispose(); if (fly) fly.dispose(); throw new Error('equipo lento: se usa el video'); }
    s.warm(); s.render(0); s.sync();
    let rest = 0, calm = 0, sm = 1 / 60; const seen = [];
    let iniciado = false, seguir = false, pedido = false, pausa = 0, suelta = 0; empezar.then(() => { iniciado = true; });
    const onR = () => { if (scene) s.resize(); }; window.addEventListener('resize', onR);
    const endScene = () => { if (scene) { scene = false; window.removeEventListener('resize', onR); setTimeout(s.dispose, 0); } };
    const stop = () => { if (!alive) return; alive = false; endScene(); if (fly) { fly.dispose(); flyCanvas.style.display = 'none'; } };
    if (onReady) onReady();
    function tick(now) {
      if (!alive) return;
      const raw = last ? Math.min(1, (now - last) / 1000) : 0; last = now;
      // En reposo: la cámara y el libro no se mueven; sólo velas y polvo. Se sale de aquí
      // cuando el equipo dibuja parejo (24 cuadros seguidos sin sobresaltos).
      if (waiting) {
        rest += Math.min(raw, .034); real = iniciado ? real + raw : 0; if (raw) seen.push(raw); s.wake(); s.render(0, rest);   // wake: mismo trabajo que en movimiento
        if (seen.length > 12) {
          const w = seen.slice(-12).sort((a, b) => a - b), med = w[6]; calm = raw < med * 1.6 + .004 ? calm + 1 : 0;
          if (calm > 10 && med > .024 && q > .55) { q = Math.max(.5, q * (med > .045 ? .6 : .8)); s.resize(q); calm = 0; seen.length = 0; }   // en reposo el cambio de resolución no se nota
          else if (iniciado && ((calm >= 24 && real > .8) || real > 4)) { waiting = false; sm = med; real = 0; t = INICIO; rest -= INICIO; }
        } else if (real > 4) { waiting = false; sm = raw || sm; real = 0; t = INICIO; rest -= INICIO; }
        requestAnimationFrame(tick); return;
      }
      // un cuadro tardío nunca se convierte en salto: el avance sigue al ritmo promedio
      sm += (Math.min(raw, .25) - sm) * .15; const paso = Math.min(raw, sm * 1.35);
      // La historia frena y vuelve a arrancar suave; velas, chispas y luz siguen siempre a ritmo
      // normal: lo que la historia no avanza se suma a la pausa.
      let ritmo;
      if (seguir) { suelta += paso; ritmo = Math.min(1, .1 + suelta / .35); t += paso * ritmo; real += raw; }
      else {
        ritmo = t < T.espera ? freno(t) : 0; const n0 = t; t = Math.min(T.espera, t + paso * ritmo);
        if (t >= T.espera - .002) t = T.espera; else real += raw;
        ritmo = paso ? (t - n0) / paso : 0;
        if (t === T.espera && !pedido) { pedido = true; continuar().then(() => { seguir = true; }); }
      }
      pausa += paso * (1 - ritmo);
      if (real > 20) t = Math.max(t, T.indice);                      // nunca deja esperando a un equipo muy lento
      if (scene && raw && raw < .5) { n++; acc += raw; if (n === 40) { const m = acc / n; if (m > .060 && q > .55) { q = Math.max(.5, q * .7); s.resize(q); } n = 0; acc = 0; } }   // baja resolución si el equipo va lento
      if (scene) { s.render(t, rest, pausa); K = s.corners(); }
      if (fly && !departed && t >= T.resplandor) { departed = true; if (onDepart) onDepart(); }
      if (!flashed && t >= T.indice) { flashed = true; if (onFlash) onFlash(!!fly); }
      if (scene && t >= T.fin) endScene();                           // la escena 3D ya no se ve: se libera
      const v = t - T.resplandor, arr = V.parte + V.dura;
      if (fly && v > V.aparece) {
        const R = target.getBoundingClientRect();
        if (!landed && v >= arr) { landed = true; if (onLand) onLand(); }
        fly.draw(K, R, sat((v - V.parte) / V.dura), sat((v - V.aparece) / .12), 1 - sat((v - arr - .35) / (V.funde - .35)), 1 - ss(.15, .55, v));
      }
      if (v >= (fly ? arr + V.funde : T.fin - T.resplandor)) { stop(); if (onEnd) onEnd(); return; }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    return { stop };
  }
  /* ------------------------------------------------ versión filmada
     La misma animación en video, para celulares y equipos modestos. El vuelo
     final de partículas sí es en vivo: es liviano y depende de la página. */
  async function playVideo({ video, flyCanvas, target, empezar, continuar, onReady, onDepart, onFlash, onLand, onEnd }) {
    const datos = window.INTRO_VUELO, M = datos.marcas;   // marcas: segundos del video
    const film = window.innerWidth / window.innerHeight <= .745 ? datos.movil : datos.ancho;
    const fly = await flight(flyCanvas, true).catch(() => null);
    let alive = true, t = 0, last = 0, seguir = false, pedido = false, departed = false, flashed = false, landed = false, K = null;

    video.muted = true; video.playsInline = true; video.preload = 'auto'; video.src = film.src; video.load();
    await empezar;
    // Arranca o avisa: sin video en marcha a los 8 s, se entra a la página
    await new Promise((ok, no) => {
      const limite = setTimeout(() => no(new Error('el video no arrancó')), 8000);
      const fin = f => e => { clearTimeout(limite); f(e); };
      video.addEventListener('playing', fin(ok), { once: true });
      video.addEventListener('error', fin(no), { once: true });
      const p = video.play(); if (p) p.catch(fin(no));
    });

    // Segundo del video -> segundo de la historia
    function historia(s) {
      if (s >= M.destello) return M.t2 + s - M.destello;
      if (s <= M.freno) return INICIO + s;
      const u = sat((s - M.freno) / (M.figura - M.freno)); return FRENO + (T.espera - FRENO) * u * (2 - u);
    }
    function corners() {   // esquinas del santo, medidas al filmar, llevadas a esta pantalla
      const e = film.esquinas; let i = 0; while (i < e.length - 2 && e[i + 1][0] < t) i++;
      const u = sat((t - e[i][0]) / (e[i + 1][0] - e[i][0])), W0 = video.clientWidth, H0 = video.clientHeight, s = Math.max(W0 / film.w, H0 / film.h);
      return e[i][1].map((p, k) => [video.offsetLeft + W0 / 2 + (p[0] + (e[i + 1][1][k][0] - p[0]) * u) * s, video.offsetTop + H0 / 2 + (p[1] + (e[i + 1][1][k][1] - p[1]) * u) * s]);
    }
    const stop = () => { if (!alive) return; alive = false; clearInterval(vigia); video.pause(); foto.remove(); if (fly) { fly.dispose(); flyCanvas.style.display = 'none'; } };

    // Vigía: si el video se traba 3 s, no deja a nadie esperando
    let visto = -1, quieto = 0;
    const vigia = setInterval(() => {
      if (document.hidden || video.ended || flashed) { quieto = 0; return; }
      if (video.paused) { const p = video.play(); if (p) p.catch(() => {}); }   // al volver de otra app
      quieto = Math.abs(video.currentTime - visto) > .05 ? 0 : quieto + 1; visto = video.currentTime;
      if (quieto >= 3) { stop(); if (onFlash) onFlash(true); }
    }, 1000);

    // Saltar dentro del video sin que se note: una foto del cuadro actual lo tapa mientras busca
    const foto = document.createElement('canvas'); foto.className = 'intro-foto'; foto.setAttribute('aria-hidden', 'true');
    video.parentNode.insertBefore(foto, video.nextSibling);
    let saltando = false, nSalto = 0;
    function saltar(a, fundir) {
      const n = ++nSalto; saltando = true;
      try {
        if (!foto.width || foto.width !== video.videoWidth) { foto.width = video.videoWidth; foto.height = video.videoHeight; }
        foto.getContext('2d').drawImage(video, 0, 0, foto.width, foto.height);
        foto.style.transition = 'none'; foto.style.opacity = 1;
      } catch (e) { /* sin foto: sólo se vería un cambio más seco */ }
      const listo = () => {
        if (n !== nSalto || !saltando || !alive) return;
        saltando = false; s = video.currentTime;
        foto.style.transition = fundir ? 'opacity ' + fundir + 's linear' : 'none'; foto.style.opacity = 0;
      };
      video.addEventListener('seeked', () => {
        if (video.requestVideoFrameCallback) { video.requestVideoFrameCallback(listo); setTimeout(listo, 250); }
        else requestAnimationFrame(() => requestAnimationFrame(listo));
      }, { once: true });
      video.currentTime = a;
      if (video.paused) { const p = video.play(); if (p) p.catch(() => {}); }
    }

    if (onReady) onReady();
    let s = 0;
    function tick(now) {
      if (!alive) return; const raw = last ? Math.min(.25, (now - last) / 1000) : 0; last = now;
      if (!saltando) {
        s += raw; if (!video.ended && Math.abs(s - video.currentTime) > .12) s = video.currentTime;   // reloj suave, atado al video
        if (seguir) t = historia(Math.max(s, M.destello));
        else {
          t = Math.min(T.espera, historia(s));
          if (s >= M.figura && !pedido) {
            pedido = true;
            continuar().then(() => { if (alive) { seguir = true; quieto = 0; saltar(M.destello, .3); } });   // el toque: destello y entrada
          }
          if (video.currentTime >= M.vuelta) saltar(video.currentTime - M.ciclo + .05);   // la espera se repite sin costura
        }
      }
      if (fly && !departed && t >= T.resplandor) { departed = true; if (onDepart) onDepart(); }
      if (!flashed && t >= T.indice) { flashed = true; if (onFlash) onFlash(); }
      const v = t - T.resplandor, arr = V.parte + V.dura;
      if (fly && v > V.aparece) {
        if (t <= T.fin || !K) K = corners();
        if (!landed && v >= arr) { landed = true; if (onLand) onLand(); }
        fly.draw(K, target.getBoundingClientRect(), sat((v - V.parte) / V.dura), sat((v - V.aparece) / .12), 1 - sat((v - arr - .35) / (V.funde - .35)), 1 - ss(.15, .55, v));
      }
      if (v >= (fly ? arr + V.funde : T.fin - T.resplandor)) { stop(); if (onEnd) onEnd(); return; }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    return { stop };
  }

  window.IntroSADP = { play, playVideo, build, flight, T, V };
})();
