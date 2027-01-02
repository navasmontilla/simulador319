/* Mapa de la línea con el tren en tiempo real. Dos tamaños: recuadro sobre la cabina y pantalla completa.
   Coordenadas del mundo: x este, z sur, en metros. */
(function (root) {
'use strict';
const $ = i => document.getElementById(i), { LINE, clamp } = root.S319, PI = Math.PI;
const C = { fo: '#0d1a23', ca: '#10202b', tx: '#f6f4ec', t2: '#b9c6ce', am: '#f4c20d', az: '#5fb4e6', na: '#ff9a3c', rj: '#e2362a', agua: '#57a9cf' };
const P = { on: false, grande: false, sigue: true, S: null, W: null }, V = { x: 0, z: 0, k: .12 }, Q = {};
let B = null, img = null, cargando = 0, ruta = null, N = null, t = 0, sel = null, mini = { k: .1 }, lista = [], sucio = true, dpr = 1, prefs = null;
const km = s => (s / 1000).toFixed(1).replace('.', ','), F = (p, g) => `${p} ${g}px Archivo Narrow,Arial`;

/* ---------- Elementos de la línea real ---------- */
/* t: e estación, c casilla, u túnel, p puente, o otra obra, k paso a nivel; n nombre; d texto */
const REAL = [
  { t: 'e', s: 8682, n: 'Castiello', m: '909 m', d: 'Apeadero de Castiello de Jaca, a 909 m de altitud. Punto de salida.' },
  { t: 'c', s: 9242, n: 'Casilla 9,2', d: 'Casilla del km 9,242, a la izquierda de la vía. Figura en el perfil longitudinal de 1937.' },
  { t: 'o', s: 9358, n: 'Paso superior', d: 'Arco de piedra de 6,45 m de luz para el camino al molino de Aratorés.' },
  { t: 'p', s: 9811, a: 9791, b: 9831, n: 'Puente del Aragón', d: 'Tramo metálico de 38,8 m de luz sobre el río Aragón, sin balasto.' },
  { t: 'c', s: 10746, n: 'Casilla 10,7', d: 'Casilla del km 10,745, a la izquierda, poco antes del Caracol. Figura en el perfil de 1937.' },
  { t: 'u', a: 10916, b: 11786, n: 'Túnel 6, Caracol', d: 'Túnel del Caracol: 868 m en curva. La vía gira dentro más de cien grados y gana 17 m de altura.' },
  { t: 'u', a: 12026, b: 12274, n: 'Túnel 7', d: 'Túnel número 7: 236 m.' },
  { t: 'c', s: 12405, n: 'Casilla 12,4', d: 'Ruinas de la casilla del km 12,405, sobre el talud de la izquierda. Figura en el perfil de 1937.' },
  { t: 'p', s: 12702, a: 12555, b: 12868, n: 'Viaducto de Cenarbe', d: 'Viaducto de piedra de 28 arcos de 6 m de luz, en curva de 300 m de radio. Con los estribos, 350 m.' },
  { t: 'u', a: 13272, b: 13652, n: 'Túnel 8', d: 'Túnel número 8: 375 m.' },
  { t: 'c', s: 14310, n: 'Casilla 14,3', d: 'Casilla del km 14,310, a la izquierda, junto al paso de un camino de herradura. Figura en el perfil de 1937.' },
  { t: 'p', s: 14713, n: 'Puente 14,7', d: 'Puente de arco de 7 m de luz.' },
  { t: 'o', s: 15501, n: 'Casa', d: 'Casa junto a la vía que se ve en el vídeo. No figura como casilla en el perfil de 1937.' },
  { t: 'p', s: 15640, n: 'Puente 15,6', d: 'Puente de arco de 5 m de luz.' },
  { t: 'u', a: 16254, b: 16512, n: 'Túnel 9', d: 'Túnel número 9: 252 m.' },
  { t: 'p', s: 16682, a: 16662, b: 16702, n: 'Puente de Arraguás', d: 'Tramo metálico de 39,3 m de luz sobre el barranco de Arraguás, que baja de la Collarada.' },
  { t: 'u', a: 16800, b: 17216, n: 'Túnel 10', d: 'Túnel número 10: 394 m. A la salida acaba la rampa.' },
  { t: 'e', s: 17405, n: 'Villanúa', m: '1.074 m', d: 'Apeadero de Villanúa, a 1.074 m de altitud. Final del recorrido.' },
  { t: 'u', a: 17636, b: 17790, n: 'Túnel 11', d: 'Túnel número 11: 145 m. Ya fuera del recorrido.' }];
/* Lugares, en UTM 30 ETRS89: w pueblo, q cumbre, l paraje, r río, h cueva o ermita, v despoblado */
const LUG = [['w', 700954, 4722649, 'Castiello de Jaca'], ['w', 701976, 4728174, 'Villanúa', 'Villanúa, a 953 m. La vía pasa por la ladera, unos 100 m más arriba.'], ['w', 699950, 4725563, 'Aratorés'],
  ['q', 707140, 4732180, 'Collarada', 'Collarada, 2.886 m. La cumbre más alta de la Jacetania: domina el recorrido desde el puente del Aragón.', '2.886 m'],
  ['v', 703260, 4725514, 'Cenarbe', 'Cenarbe, a unos 1.200 m. Sus vecinos tuvieron que marcharse con la repoblación forestal; la entidad local se extinguió en 1966. Da nombre al viaducto.'],
  ['h', 702488, 4728667, 'Cueva de las Güixas', 'Cueva de las Güixas, visitable, en la base del macizo de la Collarada.'],
  ['l', 701154, 4725284, 'La Pardina'], ['l', 701629, 4725715, 'El Cajigar'], ['l', 702223, 4725208, 'Las Forcas'], ['l', 701731, 4723632, 'Selva de Castiello'], ['l', 700564, 4726034, 'Juncaral'], ['l', 703092, 4728996, 'Letranz'], ['l', 704600, 4722560, 'Valle de la Garcipollera'],
  ['h', 701338, 4726225, 'Vivero forestal'], ['h', 700496, 4725326, 'Molino de Aratorés'], ['h', 702383, 4725511, 'Ermita de San Juan'], ['h', 701163, 4724426, 'Ermita de Trujillo'], ['v', 701011, 4727523, 'Aruej', 'Aruej, pueblo deshabitado del término de Villanúa.'],
  ['r', 701690, 4727560, 'Río Aragón', '', 62], ['r', 700640, 4724700, 'Río Aragón', '', -70], ['r', 702900, 4722420, 'Río Ijuez', '', 0], ['l', 701000, 4730900, 'A Canfranc ↑']];
const PRI = { e: 0, q: 1, w: 1, u: 2, p: 2, c: 3, r: 4, v: 4, h: 5, o: 5, k: 6, l: 6, s: 1, m: 2 };

/* ---------- Trazado: un punto cada 10 m ---------- */
function prepara(W) {
  const a = LINE.real ? 7990 : 20, b = LINE.real ? 17900 : LINE.length - 20, n = Math.floor((b - a) / 10), X = new Float32Array(n + 1), Z = new Float32Array(n + 1), Y = new Float32Array(n + 1); let y0 = 1e9, y1 = -1e9; for (let i = 0; i <= n; i++) { W.at(a + i * 10, 0, Q); X[i] = Q.x; Z[i] = Q.z; Y[i] = Q.y + (LINE.real ? 1000 : 0); const s = a + i * 10; if (s > LINE.x0 && s < LINE.x1) { y0 = Math.min(y0, Y[i]); y1 = Math.max(y1, Y[i]); } }
  N = { a, b, n, X, Z, Y, y0, y1 }; lista = [];
  const pon = (o, s) => { W.at(s, 0, Q); lista.push(Object.assign({ x: Q.x, z: Q.z, h: Q.h, s }, o)); };
  if (LINE.real) { for (const q of REAL) pon(q, q.s || (q.a + q.b) / 2); for (const [t, x, y, n, d, e] of LUG) lista.push({ t, x: x - 701500, z: 4726300 - y, n, d, m: t === 'q' ? e : '', g: t === 'r' ? e : 0 }); }
  else { for (const q of LINE.stations) pon({ t: 'e', n: q.name.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()), d: q.s0 < 1000 ? 'Estación de salida.' : 'Estación de destino. Parada frente al andén.' }, (q.s0 + q.s1) / 2); LINE.signals.forEach((g, i) => pon({ t: 's', i, n: g.id, d: g.id + '. Con balizas ASFA a 300 m y a pie de señal.' }, g.s)); for (const [s, v] of LINE.limits) if (s) pon({ t: 'm', n: String(v), d: 'Límite de velocidad: ' + v + ' km/h desde aquí.' }, s); pon({ t: 'k', n: 'Paso a nivel', d: 'Paso a nivel con barreras.' }, LINE.paso); pon({ t: 'o', n: 'Paso superior', d: 'Una carretera cruza por encima.' }, 6050); }
  ruta = LINE.real; sel = null; P.sigue = true; mini.k = LINE.real ? .085 : .06; V.k = 0;
}
const idx = s => clamp((s - N.a) / 10, 0, N.n), pos = s => { const u = idx(s), i = Math.min(N.n - 1, u | 0), f = u - i; return [N.X[i] + (N.X[i + 1] - N.X[i]) * f, N.Z[i] + (N.Z[i + 1] - N.Z[i]) * f]; };
function base() {
  if (B || cargando || !LINE.real) return; cargando = 1; const fin = async () => { const q = root.MAPA_DATOS, r = atob(q.img), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); q.img = null; img = await createImageBitmap(new Blob([u], { type: 'image/webp' })); const ca = a => { const p = new Path2D(); p.moveTo(a[0], a[1]); for (let i = 2; i < a.length - 2; i += 2) p.quadraticCurveTo(a[i], a[i + 1], (a[i] + a[i + 2]) / 2, (a[i + 1] + a[i + 3]) / 2); p.lineTo(a[a.length - 2], a[a.length - 1]); return p; }, junta = L => { const p = new Path2D(); L.forEach(a => p.addPath(ca(a))); return p; }; const may = Math.max(...q.rios.map(r => r[0]));
    B = { caja: q.caja, rio: junta(q.rios.filter(r => r[0] === may).map(r => r[1])), med: junta(q.rios.filter(r => r[0] < may && r[0] > 5).map(r => r[1])), arr: junta(q.rios.filter(r => r[0] <= 5).map(r => r[1])), v: [0, 1, 2, 3, 4].map(k => junta(q.vias.filter(r => r[0] === k).map(r => r[1]))), c1: junta(q.curvas.filter(r => r[0] % 100 === 0).map(r => r[1])), c2: junta(q.curvas.filter(r => r[0] % 100).map(r => r[1])) }; sucio = true; };
  const s = document.createElement('script'); s.src = 'mapa-datos.js'; s.onload = () => fin().catch(e => { console.warn(e); cargando = 0; }); s.onerror = () => { cargando = 0; }; document.head.appendChild(s);
}

/* ---------- Dibujo ---------- */
function lienzo(c) { const w = c.clientWidth, h = c.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return [g, w, h]; }
function tramo(g, a, b) { let i = Math.ceil(idx(a)), j = Math.floor(idx(b)); const p = pos(a), q = pos(b); g.beginPath(); g.moveTo(p[0], p[1]); for (; i <= j; i++) g.lineTo(N.X[i], N.Z[i]); g.lineTo(q[0], q[1]); }
function simbolo(g, o, x, y, e) {
  g.lineWidth = 2; g.lineJoin = 'round'; g.strokeStyle = C.fo; const r = 9 * e;
  if (o.t === 'e') { g.fillStyle = C.tx; g.beginPath(); g.rect(x - r, y - r, r * 2, r * 2); g.fill(); g.stroke(); g.fillStyle = '#16628f'; g.beginPath(); g.moveTo(x - r * .62, y - r * .05); g.lineTo(x, y - r * .66); g.lineTo(x + r * .62, y - r * .05); g.closePath(); g.fill(); g.fillRect(x - r * .46, y - r * .05, r * .92, r * .68); }
  else if (o.t === 'c') { g.fillStyle = '#e9a06b'; g.beginPath(); g.moveTo(x - r * .8, y - r * .05); g.lineTo(x, y - r * .85); g.lineTo(x + r * .8, y - r * .05); g.lineTo(x + r * .55, y - r * .05); g.lineTo(x + r * .55, y + r * .7); g.lineTo(x - r * .55, y + r * .7); g.lineTo(x - r * .55, y - r * .05); g.closePath(); g.stroke(); g.fill(); g.fillStyle = C.fo; g.fillRect(x - r * .15, y + r * .2, r * .3, r * .5); }
  else if (o.t === 'u') { g.fillStyle = C.ca; g.strokeStyle = C.tx; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x - r * .75, y + r * .7); g.lineTo(x - r * .75, y - r * .05); g.arc(x, y - r * .05, r * .75, PI, 0); g.lineTo(x + r * .75, y + r * .7); g.closePath(); g.fill(); g.stroke(); }
  else if (o.t === 'p') { g.strokeStyle = C.fo; g.lineWidth = 5; const d = () => { g.beginPath(); g.moveTo(x - r, y - r * .35); g.lineTo(x + r, y - r * .35); g.moveTo(x - r * .9, y + r * .6); g.arc(x - r * .42, y + r * .45, r * .42, PI, 0); g.arc(x + r * .5, y + r * .45, r * .42, PI, 0); g.stroke(); }; d(); g.strokeStyle = C.tx; g.lineWidth = 2; d(); }
  else if (o.t === 'q') { g.fillStyle = C.tx; g.beginPath(); g.moveTo(x - r, y + r * .7); g.lineTo(x, y - r * .9); g.lineTo(x + r, y + r * .7); g.closePath(); g.stroke(); g.fill(); g.fillStyle = '#7d98a6'; g.beginPath(); g.moveTo(x - r, y + r * .7); g.lineTo(x - r * .45, y - r * .1); g.lineTo(x - r * .1, y + r * .25); g.lineTo(x + r * .2, y - r * .15); g.lineTo(x + r * .5, y - r * .05); g.lineTo(x + r, y + r * .7); g.closePath(); g.fill(); }
  else if (o.t === 's') { const a = P.S ? P.S.signals[o.i].a : 'V'; g.fillStyle = C.fo; g.beginPath(); g.arc(x, y, r * .8, 0, 7); g.fill(); g.fillStyle = { V: '#2be07a', A: '#ffb21a', R: '#ff3a28' }[a]; g.beginPath(); g.arc(x, y, r * .5, 0, 7); g.fill(); }
  else if (o.t === 'm') { g.fillStyle = C.tx; const w = (o.n.length * 7 + 8) * e; g.beginPath(); g.rect(x - w / 2, y - 9 * e, w, 18 * e); g.fill(); g.stroke(); g.fillStyle = C.fo; g.font = F(700, 14 * e); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.n, x, y + .5); }
  else { g.fillStyle = o.t === 'v' ? 'rgba(13,26,35,.6)' : C.tx; g.strokeStyle = o.t === 'v' ? C.tx : C.fo; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r * .38, 0, 7); g.fill(); g.stroke(); }
}
function rotulo(g, T, x, y, al, f, col, hal) { g.font = f; g.textAlign = al; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = hal || 'rgba(13,26,35,.82)'; g.strokeText(T, x, y); g.fillStyle = col; g.fillText(T, x, y); }
function pinta(c, M, full) {
  const [g, w, h] = lienzo(c); if (!w || !N) return; const S = P.S, k = M.k, ox = w / 2 - M.x * k, oz = h / 2 - M.z * k, sx = x => ox + x * k, sy = z => oz + z * k, esc = full ? (w < 600 ? .92 : 1) : .78;
  g.fillStyle = C.ca; g.fillRect(0, 0, w, h);
  g.save(); g.translate(ox, oz); g.scale(k, k); const px = 1 / k;
  if (ruta && B) {
    g.imageSmoothingQuality = 'high'; g.drawImage(img, B.caja[0], B.caja[1], B.caja[2], B.caja[3]); g.lineJoin = g.lineCap = 'round';
    const li = (p, col, a) => { g.strokeStyle = col; g.lineWidth = a * px; g.stroke(p); };
    if (full && k > .11) li(B.c2, 'rgba(226,238,232,' + clamp((k - .11) * 1.2, 0, .17) + ')', .8); if (full && k > .05) li(B.c1, 'rgba(226,238,232,.20)', 1);
    if (k > .05) li(B.arr, 'rgba(87,169,207,.55)', clamp(k * 5, .6, 1.6)); li(B.med, 'rgba(87,169,207,.8)', clamp(k * 9, .9, 3)); li(B.rio, '#1d4a62', clamp(k * 26, 3, 12)); li(B.rio, C.agua, clamp(k * 20, 1.8, 9));
    if (full && k > .16) { li(B.v[4], 'rgba(214,190,150,.35)', .9); li(B.v[2], 'rgba(214,190,150,.5)', 1.2); } if (k > .1) li(B.v[3], 'rgba(246,244,236,.5)', clamp(k * 5, .8, 3.4)); li(B.v[1], 'rgba(246,244,236,.6)', clamp(k * 8, 1, 4)); li(B.v[0], C.fo, clamp(k * 20, 2.6, 8)); li(B.v[0], '#d9765f', clamp(k * 13, 1.5, 5.5));
  } else { /* Cuadrícula de 1 km */ const e = k < .03 ? 5000 : 1000; g.strokeStyle = 'rgba(185,198,206,.10)'; g.lineWidth = px; g.beginPath(); for (let x = Math.floor(-ox / k / e) * e; x < (w - ox) / k; x += e) { g.moveTo(x, -oz / k); g.lineTo(x, (h - oz) / k); } for (let z = Math.floor(-oz / k / e) * e; z < (h - oz) / k; z += e) { g.moveTo(-ox / k, z); g.lineTo((w - ox) / k, z); } g.stroke(); }
  /* Vía: lo recorrido en amarillo pleno, lo pendiente en claro */
  const s = S ? S.s : LINE.start, gr = full ? clamp(k * 22, 3, 7) : 3; g.lineJoin = 'round'; g.lineCap = 'butt'; tramo(g, N.a, N.b); g.strokeStyle = C.fo; g.lineWidth = (gr + 3.5) * px; g.stroke(); g.strokeStyle = '#e9e4d2'; g.lineWidth = gr * px; g.stroke(); const s0 = LINE.start; if (s > s0) { tramo(g, s0, s); g.strokeStyle = C.am; g.stroke(); }
  for (const o of lista) { if (o.t === 'u') { tramo(g, o.a, o.b); g.strokeStyle = C.fo; g.lineWidth = (gr + 3.5) * px; g.stroke(); g.setLineDash([6 * px, 4 * px]); g.strokeStyle = s > o.b ? C.am : '#aeb9bd'; g.lineWidth = Math.max(2, gr * .6) * px; g.stroke(); g.setLineDash([]); } if (o.t === 'p' && o.a) { tramo(g, o.a - 6, o.b + 6); g.strokeStyle = C.tx; g.lineWidth = (gr + 7) * px; g.stroke(); g.strokeStyle = C.fo; g.lineWidth = (gr + 3.5) * px; g.stroke(); tramo(g, o.a - 8, o.b + 8); g.strokeStyle = s > o.b ? C.am : '#e9e4d2'; g.lineWidth = gr * px; g.stroke(); } }
  /* Composición a su longitud real */
  if (S) { const L = 19.5 + S.o.wagons * 13.9; if (L * k > 10) { tramo(g, Math.max(N.a, s - L), s); g.strokeStyle = '#16384c'; g.lineWidth = (gr + 5) * px; g.stroke(); g.strokeStyle = C.az; g.lineWidth = (gr + 1.5) * px; g.stroke(); } }
  g.restore();
  /* Hitos kilométricos */
  const KL = [], pk = 0, pa = k > .35 ? 100 : k > .15 ? 500 : 1000; if (full || k > .08) for (let q = Math.ceil((N.a - pk) / pa) * pa; q <= N.b - pk; q += pa) { const u = pos(q + pk), v = pos(q + pk + 10), x = sx(u[0]), y = sy(u[1]); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue; const a = Math.atan2(v[1] - u[1], v[0] - u[0]) + PI / 2, K = q % 1000 === 0, l = K ? 8 : 5; g.strokeStyle = C.tx; g.lineWidth = K ? 2 : 1.2; g.beginPath(); g.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); if (K || full && pa === 100 && q % 500 === 0) KL.push([K ? 'km ' + q / 1000 : (q / 1000).toFixed(1).replace('.', ','), x, y, Math.cos(a), Math.sin(a), l + 6]); }
  /* Símbolos y rótulos, por importancia y sin pisarse */
  const ocup = [], [tx, tz] = pos(s), X = sx(tx), Y = sy(tz); ocup.push([X - 16, Y - 16, X + 16, Y + 16]); P.zonas = full ? [] : P.zonas;
  const cabe = r => r[0] > 2 && r[1] > 2 && r[2] < w - 2 && r[3] < h - 2 && !ocup.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]), vis = o => full ? { l: .09, h: .10, v: .05, c: .035, o: .12, r: .06 }[o.t] === undefined || k > { l: .09, h: .10, v: .05, c: .035, o: .12, r: .06 }[o.t] : 'eupcqwskm'.includes(o.t);
  const ord = lista.filter(vis).map(o => [o, sx(o.x), sy(o.z)]).filter(q => q[1] > -60 && q[2] > -30 && q[1] < w + 60 && q[2] < h + 30).sort((a, b) => PRI[a[0].t] - PRI[b[0].t]); const pd = [];
  for (const [o, x, y] of ord) { if (o.t === 'l' || o.t === 'r' || o.t === 'w') { pd.push([o, x, y]); continue; } let dx = 0, dy = 0; if (/[cskm]/.test(o.t)) { const d = (/[c]/.test(o.t) ? -1 : 1) * (full ? 15 : 11); dx = Math.cos(o.h) * d; dy = Math.sin(o.h) * d; } const r = 9 * esc, b = [x + dx - r, y + dy - r, x + dx + r, y + dy + r]; if (PRI[o.t] > 1 && ocup.some(q => b[0] < q[2] - 3 && b[2] > q[0] + 3 && b[1] < q[3] - 3 && b[3] > q[1] + 3) && o !== sel) continue; simbolo(g, o, x + dx, y + dy, esc); ocup.push(b); if (full) P.zonas.push([b, o]); pd.push([o, x + dx, y + dy]); }
  const kil = () => { g.font = F(600, full ? 13 : 11); for (const [T, x, y, c, s_, l] of KL) { const a = g.measureText(T).width; for (const e of [-1, 1]) { const X = x + e * c * l, Y = y + e * s_ * l, r = e * c > 0 ? [X, Y - 7, X + a, Y + 7] : [X - a, Y - 7, X, Y + 7]; if (cabe(r)) { rotulo(g, T, r[0], Y, 'left', g.font, C.t2); ocup.push(r); break; } } } }; let kh = 0;
  for (const [o, x, y] of pd) {
    if (!kh && PRI[o.t] >= 4) { kil(); kh = 1; }
    if (o.t === 'm' || !full && !/[eqwup]/.test(o.t)) continue; const pu = /[lwr]/.test(o.t), f = o.t === 'e' ? F(700, full ? 17 : 13) : o.t === 'w' ? F(700, full ? 16 : 13) : o.t === 'q' ? F(700, full ? 15 : 12) : o.t === 'l' ? 'italic ' + F(500, 14) : o.t === 'r' ? 'italic ' + F(600, 14) : F(600, full ? 14 : 11), col = o.t === 'r' ? '#a5dcf5' : o.t === 'l' ? '#c5d6c6' : o.t === 'w' ? '#ffe9c9' : C.tx, Tx = o.t === 'w' ? o.n.toUpperCase() : o.n + (o.m && full ? '  ' + o.m : ''); g.font = f; const a = g.measureText(Tx).width, hh = full ? 9 : 7;
    if (o.t === 'r') { const r = a / 2; if (!cabe([x - r * .6, y - r * .6, x + r * .6, y + r * .6])) continue; g.save(); g.translate(x, y); g.rotate(o.g * PI / 180); rotulo(g, Tx, 0, 0, 'center', f, col); g.restore(); ocup.push([x - r * .5, y - r * .5, x + r * .5, y + r * .5]); continue; }
    const D = pu ? [[x - a / 2, y, 'left']] : [[x + 14 * esc, y, 'left'], [x - 14 * esc - a, y, 'left'], [x - a / 2, y - 19 * esc, 'left'], [x - a / 2, y + 19 * esc, 'left']]; for (const [q, v, al] of D) { const r = [q - 3, v - hh, q + a + 3, v + hh]; if (!cabe(r)) continue; rotulo(g, Tx, q, v, al, f, col); ocup.push(r); if (full) P.zonas.push([r, o]); break; } }
  if (!kh) kil();
  /* Tren */
  if (S) { W_at(s); const a = Q.h; g.save(); g.translate(X, Y); if (S.vk > 1 && !P.quieto) { const u = (performance.now() / 1400) % 1; g.strokeStyle = `rgba(244,194,13,${.7 * (1 - u)})`; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 11 + 15 * u, 0, 7); g.stroke(); } g.rotate(a); g.fillStyle = C.fo; g.beginPath(); g.arc(0, 0, 13 * esc, 0, 7); g.fill(); g.fillStyle = C.am; g.beginPath(); g.arc(0, 0, 11 * esc, 0, 7); g.fill(); g.fillStyle = C.fo; g.beginPath(); g.moveTo(0, -7.5 * esc); g.lineTo(5.6 * esc, 5 * esc); g.lineTo(0, 2 * esc); g.lineTo(-5.6 * esc, 5 * esc); g.closePath(); g.fill(); g.restore(); if (!full) return; }
  if (!full) return;
  if (sel) { const e = sel.t === 'c' ? -15 : /[skm]/.test(sel.t) ? 15 : 0, x = sx(sel.x) + (e && Math.cos(sel.h) * e), y = sy(sel.z) + (e && Math.sin(sel.h) * e); g.strokeStyle = C.am; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 17, 0, 7); g.stroke(); }
  /* Cumbres fuera de la vista: flecha en el borde */
  for (const o of lista) if (o.t === 'q') { const x = sx(o.x), y = sy(o.z); if (x > 0 && y > 0 && x < w && y < h) continue; const dx = x - w / 2, dy = y - h / 2, f = Math.min((w / 2 - 20) / Math.abs(dx || 1), (h / 2 - 20) / Math.abs(dy || 1)), ex = w / 2 + dx * f, ey = h / 2 + dy * f, a = Math.atan2(dy, dx); g.save(); g.translate(ex, ey); g.rotate(a); g.fillStyle = C.tx; g.strokeStyle = C.fo; g.lineWidth = 2; g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, -8); g.lineTo(-3, 0); g.lineTo(-7, 8); g.closePath(); g.stroke(); g.fill(); g.restore(); const T = o.n + '  ' + o.m; g.font = F(700, 14); const tw = g.measureText(T).width, r = ex > w / 2; rotulo(g, T, r ? ex - 16 - tw : ex + 16, clamp(ey, 14, h - 14), 'left', g.font, C.tx); P.zonas.push([[r ? ex - 16 - tw : ex - 10, ey - 12, r ? ex + 12 : ex + 16 + tw, ey + 12], o]); }
  /* Escala y norte */
  const ml = [50, 100, 200, 500, 1000, 2000, 5000].filter(q => q * k < 130).pop() || 50, bx = 16, by = h - 18; g.strokeStyle = C.fo; g.lineWidth = 5; g.beginPath(); g.moveTo(bx, by - 5); g.lineTo(bx, by); g.lineTo(bx + ml * k, by); g.lineTo(bx + ml * k, by - 5); g.stroke(); g.strokeStyle = C.tx; g.lineWidth = 2; g.stroke(); rotulo(g, ml >= 1000 ? ml / 1000 + ' km' : ml + ' m', bx + ml * k + 8, by - 3, 'left', F(600, 13), C.tx);
  g.save(); g.translate(28, h - 62); g.fillStyle = 'rgba(13,26,35,.8)'; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.fillStyle = C.rj; g.beginPath(); g.moveTo(0, -13); g.lineTo(5, 0); g.lineTo(-5, 0); g.fill(); g.fillStyle = C.tx; g.beginPath(); g.moveTo(0, 13); g.lineTo(5, 0); g.lineTo(-5, 0); g.fill(); g.restore(); rotulo(g, 'N', 28, h - 88, 'center', F(700, 13), C.tx);
}
function W_at(s) { P.W.at(s, 0, Q); }
/* Perfil de la línea al pie, con túneles, estaciones y el tren */
function perfil() {
  const [g, w, h] = lienzo($('mpf')); if (!w || !N) return; const a = LINE.real ? 8600 : LINE.x0, b = LINE.real ? 17500 : LINE.x1, L = 44, R = w - 14, T = 20, Bb = h - 20, X = s => L + (R - L) * (s - a) / (b - a), y0 = N.y0 - 6, y1 = N.y1 + 4, Y = z => Bb - (Bb - T) * (z - y0) / (y1 - y0), alt = s => { const u = idx(s), i = Math.min(N.n - 1, u | 0); return N.Y[i] + (N.Y[i + 1] - N.Y[i]) * (u - i); }, s = P.S ? P.S.s : LINE.start;
  g.fillStyle = C.fo; g.fillRect(0, 0, w, h); const area = (p, q) => { g.beginPath(); g.moveTo(X(p), Bb); for (let u = p; u < q; u += 25) g.lineTo(X(u), Y(alt(u))); g.lineTo(X(q), Y(alt(q))); g.lineTo(X(q), Bb); g.closePath(); }; area(a, b); g.fillStyle = '#1d3442'; g.fill(); if (s > a) { area(a, Math.min(b, s)); g.fillStyle = 'rgba(244,194,13,.22)'; g.fill(); }
  g.beginPath(); for (let u = a; u <= b; u += 25) g.lineTo(X(u), Y(alt(u))); g.strokeStyle = C.am; g.lineWidth = 2; g.stroke(); g.textBaseline = 'middle';
  for (const o of lista) { if (o.t === 'u' && o.a < b) { g.fillStyle = 'rgba(246,244,236,.16)'; g.fillRect(X(o.a), T - 6, X(o.b) - X(o.a), Bb - T + 6); g.fillStyle = C.t2; g.font = F(600, 12); g.textAlign = 'center'; g.fillText('T' + o.n.match(/\d+/)[0], X((o.a + o.b) / 2), T - 12); } if (o.t === 'p' && o.a) { g.fillStyle = C.az; g.fillRect(X(o.a) - 1, Y(alt(o.s)) - 3, Math.max(4, X(o.b) - X(o.a)), 6); } if (o.t === 'e') { g.strokeStyle = C.tx; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(o.s), Bb); g.lineTo(X(o.s), Y(alt(o.s)) - 8); g.stroke(); } if (o.t === 'c') { g.fillStyle = '#e9a06b'; g.fillRect(X(o.s) - 2, Y(alt(o.s)) - 8, 5, 5); } if (o.t === 's') { g.fillStyle = { V: '#2be07a', A: '#ffb21a', R: '#ff3a28' }[P.S ? P.S.signals[o.i].a : 'V']; g.beginPath(); g.arc(X(o.s), Y(alt(o.s)) - 8, 3.5, 0, 7); g.fill(); } }
  g.fillStyle = C.t2; g.font = F(500, 12); g.textAlign = 'center'; const e = w < 560 ? 2 : 1, pk = 0; for (let q = Math.ceil((a - pk) / 1000); q * 1000 + pk <= b; q += e) g.fillText(q, X(q * 1000 + pk), h - 9); g.textAlign = 'right'; if (LINE.real) { g.fillText(Math.round(N.y1).toLocaleString('es-ES', { useGrouping: 'always' }), L - 5, Y(N.y1)); g.fillText(Math.round(N.y0), L - 5, Y(N.y0)); } g.fillText('km', L - 5, h - 9);
  const x = X(clamp(s, a, b)), y = Y(alt(s)); g.strokeStyle = 'rgba(246,244,236,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, T - 4); g.lineTo(x, Bb); g.stroke(); g.fillStyle = C.fo; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.fillStyle = C.am; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); P.pf = { a, b, L, R };
}
/* ---------- Ficha del elemento tocado ---------- */
function ficha() { const e = $('mfi'); e.hidden = !sel; if (!sel) return; $('mft').textContent = sel.t === 'm' ? 'Límite ' + sel.n : sel.n; $('mfd').textContent = sel.d; const d = sel.s !== undefined && P.S ? sel.s - P.S.s : null; $('mfk').textContent = sel.s === undefined ? '' : 'km ' + km(sel.s) + (d === null ? '' : Math.abs(d) < 30 ? ', aquí mismo' : (d > 0 ? ', faltan ' : ', pasado hace ') + (Math.abs(d) > 950 ? (Math.abs(d) / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(Math.abs(d) / 10) * 10 + ' m')); }
function datos() { const S = P.S; if (!S) return; const g = LINE.gradeAt(S.s); $('mda').innerHTML = `<b>km ${km(S.s)}</b>${LINE.real ? `<span>${Math.round(1000 + Q.y).toLocaleString('es-ES', { useGrouping: 'always' })} m de altitud</span>` : ''}<span>${Math.abs(g) < .5 ? 'llano' : (g > 0 ? 'sube ' : 'baja ') + Math.abs(g).toFixed(0) + ' ‰'}</span>`; const b = $('mhm'); b.hidden = !!P.pil || !S.o.deadman; }
/* ---------- Encuadre ---------- */
const lim = () => { const c = $('mcv'), w = c.clientWidth, h = c.clientHeight; return ruta ? [Math.min(w / 11000, h / 10600), 1.4] : [Math.min(w, h) / 22000, 1.2]; };
function corta() { const [a, b] = lim(); V.k = clamp(V.k, a, b); if (ruta) { const c = $('mcv'), w = c.clientWidth / V.k / 2, h = c.clientHeight / V.k / 2; V.x = w > 7300 ? 500 : clamp(V.x, -6800 + w, 7800 - w); V.z = h > 6400 ? -1400 : clamp(V.z, -7800 + h, 5000 - h); } }
function todo() { const c = $('mcv'), a = LINE.real ? 8600 : LINE.x0, b = LINE.real ? 17500 : LINE.x1; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = Math.round(idx(a)); i <= idx(b); i++) { x0 = Math.min(x0, N.X[i]); x1 = Math.max(x1, N.X[i]); z0 = Math.min(z0, N.Z[i]); z1 = Math.max(z1, N.Z[i]); } V.k = Math.min(c.clientWidth / (x1 - x0 + 1500), c.clientHeight / (z1 - z0 + 1500)); V.x = (x0 + x1) / 2; V.z = (z0 + z1) / 2; P.sigue = false; corta(); }
function zoom(f, px, py) { const c = $('mcv'), w = c.clientWidth, h = c.clientHeight, x = px === undefined ? 0 : px - w / 2, y = py === undefined ? 0 : py - h / 2, [a, b] = lim(), k = clamp(V.k * f, a, b), q = 1 / V.k - 1 / k; if (!P.sigue) { V.x += x * q; V.z += y * q; } V.k = k; corta(); sucio = true; }
const seg = f => { P.sigue = f; $('mse').setAttribute('aria-pressed', f); sucio = true; };

P.abre = f => { P.on = f === undefined ? !P.on : f; if (!P.on) P.grande = false; estado(); };
P.agranda = f => { P.grande = f === undefined ? !P.grande : f; if (P.grande) P.on = true; estado(); };
function estado() { $('map').hidden = !P.on; $('map').classList.toggle('gde', P.grande); document.body.classList.toggle('mapa', P.on); document.body.classList.toggle('mapag', P.grande); $('bmp').setAttribute('aria-expanded', P.on); $('mam').textContent = P.grande ? 'Reducir' : 'Ampliar'; if (P.on) base(); if (P.grande && N) { if (!V.k) { todo(); } corta(); seg(P.sigue); ficha(); } if (!P.grande) { sel = null; $('mfi').hidden = true; } t = 0; sucio = true; P.alCambiar && P.alCambiar(); }
/* En pantalla completa no hace falta dibujar la cabina */
P.tapa = () => P.on && P.grande;
P.nuevo = W => { P.W = W; N = null; if (P.on) { prepara(W); base(); if (P.grande) { todo(); } } };
P.tick = (S, W, dt, pil) => { P.S = S; P.pil = pil; if (!P.on) return; if (!N || P.W !== W || ruta !== LINE.real) { P.W = W; prepara(W); base(); if (P.grande) todo(); } if ((t -= dt) > 0 && !sucio) return; t = P.grande ? .066 : .2; sucio = false; const [x, z] = pos(S.s);
  if (P.grande) { if (P.sigue) { V.x = x; V.z = z; corta(); } pinta($('mcv'), V, true); perfil(); datos(); ficha(); } else { coloca(); mini.x = x; mini.z = z; pinta($('mcv'), mini, false); } };
/* El recuadro se apoya sobre lo que haya abajo: vistas, mandos o explicaciones del piloto */
function coloca() { let y = innerHeight; for (const i of ['views', 'cap', 'pad', 'msg']) { const e = $(i); if (e && !e.hidden) { const r = e.getBoundingClientRect(); if (r.height && r.top < y && r.top > innerHeight * .3 && r.left < 300) y = r.top; } } $('map').style.bottom = Math.round(innerHeight - y + 8) + 'px'; }

P.inicia = () => {
  P.quieto = matchMedia('(prefers-reduced-motion:reduce)').matches; $('bmp').onclick = () => P.abre(); $('mam').onclick = () => P.agranda(); $('mcx').onclick = () => P.abre(false); $('mse').onclick = () => { seg(!P.sigue); if (P.sigue && V.k < .12) V.k = .2; }; $('mma').onclick = () => zoom(1.5); $('mme').onclick = () => zoom(1 / 1.5); $('mto').onclick = () => { todo(); seg(false); }; $('mfx').onclick = () => { sel = null; ficha(); sucio = true; };
  const c = $('mcv'), D = new Map(); let mov = 0, sep = 0; const loc = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  c.addEventListener('pointerdown', e => { if (!P.grande) return; c.setPointerCapture(e.pointerId); D.set(e.pointerId, loc(e)); mov = 0; sep = 0; });
  c.addEventListener('pointermove', e => { if (!D.has(e.pointerId)) return; const a = D.get(e.pointerId), b = loc(e); if (D.size === 1) { mov += Math.hypot(b[0] - a[0], b[1] - a[1]); if (mov > 6) { if (P.sigue) seg(false); V.x -= (b[0] - a[0]) / V.k; V.z -= (b[1] - a[1]) / V.k; corta(); } } D.set(e.pointerId, b); if (D.size === 2) { mov = 99; const [p, q] = [...D.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (sep) zoom(d / sep, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); sep = d; } sucio = true; });
  const fin = e => { if (!D.delete(e.pointerId)) return; sep = 0; if (e.type === 'pointerup' && mov <= 6 && P.zonas) { const [x, y] = loc(e); let m = 1e9, o = null; for (const [b, q] of P.zonas) { const dx = Math.max(b[0] - x, 0, x - b[2]), dy = Math.max(b[1] - y, 0, y - b[3]), d = Math.hypot(dx, dy); if (d < m && d < 16 && q.d) { m = d; o = q; } } sel = o; ficha(); sucio = true; } };
  c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin); c.addEventListener('click', () => { if (!P.grande) P.agranda(true); }); c.addEventListener('wheel', e => { if (!P.grande) return; e.preventDefault(); const [x, y] = loc(e); zoom(Math.exp(-e.deltaY * .0016), x, y); }, { passive: false });
  const pf = $('mpf'), va = e => { const q = P.pf, r = pf.getBoundingClientRect(); if (!q) return; const s = q.a + (clamp(e.clientX - r.left, q.L, q.R) - q.L) / (q.R - q.L) * (q.b - q.a), p = pos(s); seg(false); V.x = p[0]; V.z = p[1]; if (V.k < .15) V.k = .25; corta(); }; let ag = 0; pf.addEventListener('pointerdown', e => { ag = 1; pf.setPointerCapture(e.pointerId); va(e); }); pf.addEventListener('pointermove', e => ag && va(e)); for (const k of ['pointerup', 'pointercancel']) pf.addEventListener(k, () => { ag = 0; }); addEventListener('resize', () => { sucio = true; if (P.grande && N) corta(); });
};
P.datos = { V, get sel() { return sel; }, get B() { return B; } };
root.MAPA = P;
})(self);
