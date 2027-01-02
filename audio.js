/* Dos motores de sonido, a elegir en el inicio:
   - Grabado: EMD 567 de 16 cilindros real (carpeta snd). Audio original de Erick Cantu / North American V-Scale, de dominio público;
     paquete "EMD 16cyl 567 Series Sound Pack" v1.8 de CentralJerseyRailfan, con LP y Nyx/BeastWarsEnjoyer; rodadura de Smokebox.
     Uso gratuito citando a los autores; prohibido lucrarse con ello.
   - Sintetizado: se genera explosión a explosión (16 cilindros, 2 tiempos:
   16 explosiones por vuelta), a varias velocidades, y se mezcla según r.p.m. y carga. */
(function (root) {
'use strict';
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/* Resonador de 2 polos, dos pasadas para que el bucle cierre sin salto */
/* g = nivel RMS de la banda, para mezclar cada resonancia con su peso real */
function reson(x, sr, f, q, g, out) { const w = 2 * Math.PI * f / sr, r = Math.exp(-w / (2 * q)), a1 = 2 * r * Math.cos(w), a2 = -r * r, n = x.length, z = new Float32Array(n); let y1 = 0, y2 = 0, e = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { const y = (1 - r) * x[i] + a1 * y1 + a2 * y2; y2 = y1; y1 = y; if (p) { z[i] = y; e += y * y; } } const k = g / Math.sqrt(e / n + 1e-20); for (let i = 0; i < n; i++) out[i] += z[i] * k; }
function lp(x, sr, f) { const k = 1 - Math.exp(-2 * Math.PI * f / sr); let y = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < x.length; i++) { y += k * (x[i] - y); if (p) x[i] = y; } return x; }
function hp(x, sr, f) { const y = lp(Float32Array.from(x), sr, f); for (let i = 0; i < x.length; i++) x[i] -= y[i]; return x; }
function norm(x, t) { let s = 0; for (const v of x) s += v * v; const k = t / Math.sqrt(s / x.length + 1e-12); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k * 1.1) / 1.1; return x; }
const RPMS = [275, 355, 455, 570, 700, 835];
/* load 0 = capa mecánica/ralentí, 1 = escape en carga */
function engineLoop(sr, rpm, load) {
  const R = rng(567 + Math.round(rpm)), cylR = rng(16), revs = Math.round(5.5 * rpm / 60), T = 60 / rpm, n = Math.round(revs * T * sr);
  const amp = [], off = []; for (let c = 0; c < 16; c++) { amp.push(.72 + .56 * cylR()); off.push((cylR() - .5) * .16); }
  const ex = new Float32Array(n), nz = new Float32Array(n), kn = new Float32Array(n), out = new Float32Array(n);
  let drift = 0;
  for (let k = 0; k < revs * 16; k++) {
    const c = k % 16, bank = c & 1; drift = drift * .97 + (R() - .5) * .05;
    const t = (k + off[c] + (bank ? .12 : 0) + drift * .4) * T / 16 * sr, a = amp[c] * (.86 + .28 * R()) * (1 + drift);
    const L = Math.floor(sr * (load ? .0042 : .0055)), i0 = Math.round(t) + n;
    for (let j = 0; j < L; j++) { const e = Math.sin(Math.PI * j / L); ex[(i0 + j) % n] += a * e * e * (j < L * .35 ? 1 : .7); }                         // pulso de escape
    const Ln = Math.floor(sr * .016); for (let j = 0; j < Ln; j++) nz[(i0 + j) % n] += a * (R() * 2 - 1) * Math.exp(-j / (sr * .0045));               // soplido
    kn[(i0 + 40) % n] += a * (R() < .5 ? 1 : -1); kn[(i0 + 47) % n] -= a * .6;                                                              // golpeteo de inyector
  }
  /* El grave sigue al orden de encendido; el medio lo dan escape, soplido y golpeteo, que es lo que se oye en un altavoz pequeño */
  const b = rpm / 835;
  if (load) {
    reson(ex, sr, 52, 1.3, .55, out); reson(ex, sr, 92, 2, .75, out); reson(ex, sr, 150, 2.5, .7, out); reson(ex, sr, 235, 2.5, .5, out); reson(ex, sr, 370, 2.5, .36, out); reson(ex, sr, 590, 2.2, .22, out);
    reson(nz, sr, 480, 1.1, .2 + .12 * b, out); reson(nz, sr, 1050, 1, .11 + .08 * b, out); reson(nz, sr, 2300, .8, .035 + .03 * b, out);
  } else {
    reson(ex, sr, 43, 1.8, .6, out); reson(ex, sr, 74, 2.5, .7, out); reson(ex, sr, 118, 3, .5, out); reson(ex, sr, 190, 3.5, .36, out); reson(ex, sr, 310, 3, .2, out);
    reson(kn, sr, 720, 5, .13, out); reson(kn, sr, 1480, 7, .085, out); reson(kn, sr, 2700, 6, .045, out); reson(nz, sr, 420, 1.2, .17, out); reson(nz, sr, 1200, .9, .06, out);
  }
  /* soplante Roots y engranajes: tonos enteros por bucle para cerrar limpio */
  const cyc = revs * T; for (const [m, g] of [[11.7, .05], [23.4, .03], [35.1, .016], [47, .008]]) { const f = Math.round(m * rpm / 60 * cyc) / cyc; const ph = R() * 6.28, gg = g * (load ? 1.4 : 1); for (let i = 0; i < n; i++) out[i] += gg * Math.sin(2 * Math.PI * f * i / sr + ph + .5 * Math.sin(2 * Math.PI * Math.round(rpm / 60 * cyc) / cyc * i / sr)); }
  hp(out, sr, 24); return norm(out, load ? .24 : .2);
}
function noise(sr, sec, kind) { const R = rng(9 + kind.length), n = sr * sec | 0, x = new Float32Array(n); if (kind === 'white') for (let i = 0; i < n; i++) x[i] = R() * 2 - 1; else { let b = 0; for (let i = 0; i < n; i++) { b = (b + .02 * (R() * 2 - 1)) / 1.02; x[i] = b * 3.5; } const F = sr * .1 | 0; for (let i = 0; i < F; i++) { const k = i / F; x[i] = x[i] * k + x[n - F + i] * (1 - k); } return x.slice(0, n - F); } return x; }
function strike(sr, sec, modes, nzAmt, nzT, nzF, seed) { const R = rng(seed || 3), n = sr * sec | 0, x = new Float32Array(n), z = new Float32Array(n); for (let i = 0; i < n; i++) z[i] = (R() * 2 - 1) * Math.exp(-i / (sr * nzT)); lp(z, sr, nzF); for (let i = 0; i < n; i++) x[i] += z[i] * nzAmt; for (const [f, a, t] of modes) { const p = R(); for (let i = 0; i < n; i++) x[i] += a * Math.sin(6.2832 * (f * i / sr) + p) * Math.exp(-i / (sr * t)); } const e = sr * .004 | 0; for (let i = 0; i < e; i++) x[n - 1 - i] *= i / e; return x; }

/* Puente metálico sin balasto. Canto: el ruido de las ruedas excita los modos de las vigas. Traqueteo: chapas y bridas sueltas, golpes cortos al azar */
function vigas(sr) { const R = rng(811), n = sr * 5 | 0, x = new Float32Array(n), out = new Float32Array(n); let b = 0; for (let i = 0; i < n; i++) { const w = R() * 2 - 1; b += .12 * (w - b); x[i] = b * 2 + w * .35; } for (const [f, q, g] of [[61, 7, .28], [88, 9, .38], [127, 11, .5], [171, 12, .62], [233, 14, .8], [306, 16, .9], [402, 18, .9], [537, 20, .82], [718, 22, .68], [965, 24, .52], [1310, 24, .36], [1790, 24, .22], [2450, 22, .12]]) reson(x, sr, f, q, g, out); return norm(out, .24); }
function chapas(sr) { const R = rng(4127), n = sr * 4 | 0, x = new Float32Array(n), M = [[640, .9], [910, 1], [1370, .9], [1880, .75], [2630, .55], [3720, .35], [5100, .2]]; for (let k = 0; k < 190; k++) { const t0 = R() * n | 0, a = .15 + Math.pow(R(), 3), m = [0, 1, 2].map(() => { const q = M[R() * M.length | 0]; return [q[0] * (.94 + .12 * R()), q[1], .006 + .024 * R(), R() * 6.28]; }); const L = sr * .12 | 0; for (let j = 0; j < L; j++) { let y = (R() * 2 - 1) * Math.exp(-j / (sr * .0016)) * .8; for (const [f, g, d, p] of m) y += g * Math.exp(-j / (sr * d)) * Math.sin(6.2832 * f * j / sr + p); x[(t0 + j) % n] += a * y; } } return norm(x, .14); }

/* Duración exacta de cada bucle, en segundos; el resto de cada archivo es margen */
const LOOPS = {"m275": 6.537551, "m355": 4.21093, "m515": 2.430317, "m835": 3.615918, "e275": 2.810317, "e515": 3.549841, "e835": 4.664853, "comp": 18.790272, "track": 13.716009, "axle": 21.071338, "tm": 15.842585, "flange": 8.422608, "airA": 2.9, "airR": 1.4, "pmp": 3, "crk": 3}, SHOTS = ["start", "stop", "j1", "j2", "j3", "j4", "n1", "n2", "n3", "rev", "sw", "valve", "pin"];
class Audio319 {
  constructor() { this.ok = false; this.vol = .8; this.win = 0; this.rec = null; this.real = false; this.tf = -99; }
  /* Carga las grabaciones; si algo falla, sigue el sonido sintetizado */
  async load(progress) {
    if (this.rec) return true; const c = this.c, B = {}, all = Object.keys(LOOPS).concat(SHOTS); let n = 0;
    // Abierto con doble clic (file://) el navegador no deja leer los mp3: se usa la copia de snd/datos.js
    const bytes = async k => { if (location.protocol === 'file:') { const b = atob(window.SND319[k]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; } const q = await fetch('snd/' + k + '.mp3'); if (!q.ok) throw new Error(k + ' ' + q.status); return q.arrayBuffer(); };
    try { if (location.protocol === 'file:' && !window.SND319) await new Promise((ok, ko) => { const e = document.createElement('script'); e.src = 'snd/datos.js'; e.onload = ok; e.onerror = () => ko(new Error('datos.js')); document.head.append(e); });
    await Promise.all(all.map(async k => { const a = await bytes(k); B[k] = await new Promise((ok, ko) => c.decodeAudioData(a, ok, ko)); progress && progress(++n / all.length); })); } catch (e) { console.warn('Grabaciones no disponibles:', e); return false; }
    const R = this.rec = { l: {} }; for (const k of SHOTS) this.sh['r_' + k] = B[k];
    /* El motor llega por el tabique: filtro que se abre con la carga y la ventanilla */
    const lp = R.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000; lp.Q.value = .3; const lo = c.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 110; lo.gain.value = 3; R.g = c.createGain(); R.g.gain.value = 0; R.g.connect(lo); lo.connect(lp); lp.connect(this.bus);
    R.aux = c.createBiquadFilter(); R.aux.type = 'lowpass'; R.aux.frequency.value = 900; R.aux.Q.value = .4; R.aux.connect(this.bus); const ex = R.xlp = c.createBiquadFilter(); ex.type = 'lowpass'; ex.frequency.value = 700; ex.connect(R.g); R.sg = c.createGain(); R.sg.gain.value = 0; R.sg.connect(lp);
    for (const k in LOOPS) { const s = c.createBufferSource(); s.buffer = B[k]; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + LOOPS[k]; const g = c.createGain(); g.gain.value = 0; s.connect(g); g.connect(/^m\d/.test(k) ? R.g : /^e\d/.test(k) ? ex : k === 'pmp' || k === 'crk' ? R.aux : this.bus); s.start(0, .15 + Math.random() * LOOPS[k] * .9); R.l[k] = { s, g, r: +k.slice(1) || 0 }; }
    R.main = ['m275', 'm355', 'm515', 'm835'].map(k => R.l[k]); R.exh = ['e275', 'e515', 'e835'].map(k => R.l[k]); return true;
  }
  async choose(real, progress) { if (!this.ok) return; this.real = real && await this.load(progress); }
  /* Reparte un juego de bucles entre las dos velocidades vecinas y ajusta el tono a las r.p.m. */
  spread(L, r, g, set) { let hi = L.findIndex(e => e.r >= r); if (hi < 0) hi = L.length - 1; const lo = r <= L[0].r ? 0 : Math.max(0, hi - 1), x = hi === lo ? 0 : (r - L[lo].r) / (L[hi].r - L[lo].r); L.forEach((e, i) => { const w = lo === hi ? (i === lo ? 1 : 0) : i === lo ? Math.cos(x * Math.PI / 2) : i === hi ? Math.sin(x * Math.PI / 2) : 0; set(e.g.gain, w * g, .1); set(e.s.playbackRate, r / e.r, .05); }); }
  engineShot(k) { const c = this.c, s = c.createBufferSource(), g = c.createGain(); if (this.es) { const o = this.es; o.g.gain.setTargetAtTime(0, c.currentTime, .15); try { o.s.stop(c.currentTime + 1); } catch (e) { } } s.buffer = this.sh['r_' + k]; s.connect(g); g.connect(this.rec.sg); s.start(); this.es = { k, s, g }; }
  async start(progress) {
    const C = root.AudioContext || root.webkitAudioContext; if (!C) return; const c = this.c = new C(); try { c.resume(); } catch (e) { }
    const sr = c.sampleRate, buf = x => { const b = c.createBuffer(1, x.length, sr); b.getChannelData(0).set(x); return b; };
    const out = this.out = c.createGain(); out.gain.value = this.vol; const cp = c.createDynamicsCompressor(); cp.threshold.value = -12; cp.ratio.value = 4; cp.attack.value = .004; cp.release.value = .2; out.connect(cp); const pg = c.createGain(); pg.gain.value = .3; cp.connect(pg); { const ws = c.createWaveShaper(), cu = new Float32Array(1025); for (let k = 0; k < 1025; k++) { const x = (k / 512 - 1) * 2, a = Math.abs(x); cu[k] = a < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((a - .7) / .28)); } ws.curve = cu; pg.connect(ws); ws.connect(c.destination); } // limitador suave: lineal hasta 0,7 y nunca pasa de 0,98
    /* Reverberación corta de cabina metálica */
    const n = sr * .22 | 0, ir = c.createBuffer(2, n, sr), R = rng(77); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { y += .45 * ((R() * 2 - 1) - y); d[i] = y * Math.exp(-i / (sr * .035)); } for (const [t, a] of [[.0051, .6], [.0083, -.45], [.0127, .35], [.0171, -.25]]) d[(t + ch * .0009) * sr | 0] += a; }
    const cv = c.createConvolver(); cv.buffer = ir; const wet = c.createGain(); wet.gain.value = .5; cv.connect(wet); wet.connect(out);
    this.bus = c.createGain(); this.bus.connect(out); this.bus.connect(cv);
    /* Bus del motor: suena detrás, amortiguado por el tabique */
    const eb = this.eb = c.createGain(), shelf = c.createBiquadFilter(), low = this.engLP = c.createBiquadFilter(); shelf.type = 'lowshelf'; shelf.frequency.value = 95; shelf.gain.value = 5; low.type = 'lowpass'; low.frequency.value = 1500; low.Q.value = .4; eb.connect(shelf); shelf.connect(low); low.connect(this.bus); eb.gain.value = 0;
    this.eng = []; let i = 0;
    for (const r of RPMS) { const e = { r, g: [], s: [] }; for (const l of [0, 1]) { const s = c.createBufferSource(); s.buffer = buf(engineLoop(sr, r, l)); s.loop = true; const g = c.createGain(); g.gain.value = 0; s.connect(g); g.connect(eb); s.start(0, Math.random()); e.g.push(g); e.s.push(s); } this.eng.push(e); progress && progress(++i / (RPMS.length + 1)); await new Promise(f => setTimeout(f, 0)); }
    const W = buf(noise(sr, 3, 'white')), B = buf(noise(sr, 6, 'brown'));
    const nz = (b, type, f, q, dst) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(dst || this.bus); s.start(0, Math.random() * 2); return { s, f: fl, g }; };
    this.n = { fan: nz(W, 'bandpass', 500, .8), blow: nz(W, 'bandpass', 900, .6), roll: nz(B, 'lowpass', 320, .5), roar: nz(W, 'bandpass', 240, .7), wind: nz(W, 'bandpass', 700, .5), air: nz(W, 'highpass', 1700, .5), airL: nz(W, 'bandpass', 2600, .8), fill: nz(W, 'bandpass', 1100, 1.2), dyn: nz(W, 'bandpass', 620, 1.4), rain: nz(W, 'highpass', 2500, .3), sand: nz(W, 'bandpass', 3600, 1), squeal: nz(W, 'bandpass', 2900, 55), brk: nz(W, 'bandpass', 1350, 5) };
    const osc = (type, f, dst) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.value = 0; o.connect(g); g.connect(dst || this.bus); o.start(); return { o, g }; };
    const gl = c.createBiquadFilter(); gl.type = 'lowpass'; gl.frequency.value = 1100; gl.connect(this.bus);
    this.gear = [osc('sine', 100, gl), osc('triangle', 200, gl), osc('sine', 301, gl)];
    this.comp = osc('triangle', 20, gl); this.crankO = osc('sawtooth', 300, gl); this.pump = osc('triangle', 142, gl);
    /* Bocina: dos trompas de aire */
    const hb = this.hornG = c.createGain(); hb.gain.value = 0; const hf = this.hornF = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 600; hf.Q.value = .9; const ws = c.createWaveShaper(), cu = new Float32Array(513); for (let k = 0; k < 513; k++) cu[k] = Math.tanh((k / 256 - 1) * 2.6); ws.curve = cu; const hv = c.createBiquadFilter(); hv.type = 'peaking'; hv.frequency.value = 900; hv.gain.value = 6; this.hornO = [];
    for (const [f, g] of [[311, .3], [311.9, .16], [370, .28], [371.3, .15]]) { const o = c.createOscillator(), a = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; a.gain.value = g; o.connect(a); a.connect(ws); o.start(); this.hornO.push([o, f]); }
    ws.connect(hf); hf.connect(hv); hv.connect(hb); hb.connect(this.bus); this.hornN = nz(W, 'bandpass', 2400, .7);
    /* Avisos */
    this.beep = (f, type) => { const o = osc(type || 'square', f, this.bus); return o; };
    this.buzz = this.beep(410); this.asfa = this.beep(880, 'square');
    this.sh = {
      bell: buf(strike(sr, .5, [[1180, .5, .16], [1720, .3, .1], [2790, .28, .07], [3960, .16, .04], [5230, .08, .03]], .15, .002, 6000, 4)),
      click: buf(strike(sr, .07, [[1900, .25, .006], [3300, .15, .004]], .8, .0025, 5000, 5)),
      clack: buf(strike(sr, .14, [[620, .35, .014], [1350, .25, .01], [2400, .15, .006]], 1.1, .005, 3500, 6)),
      notch: buf(strike(sr, .18, [[240, .5, .02], [540, .4, .016], [1240, .22, .009]], 1.2, .006, 2400, 7)),
      lever: buf(strike(sr, .25, [[170, .6, .03], [410, .4, .025], [900, .2, .012]], 1.2, .01, 1600, 8)),
      crash: buf(strike(sr, 1.5, [[58, 1, .12], [131, .7, .1], [286, .5, .16], [523, .3, .22], [911, .2, .2], [1650, .12, .15]], 2.4, .13, 2600, 21)),
      clunk: buf(strike(sr, .4, [[85, .9, .06], [190, .5, .05], [470, .25, .03]], 1.2, .02, 900, 9)),
      joint: buf(strike(sr, .3, [[62, 1, .045], [118, .7, .035], [310, .25, .02], [760, .12, .012]], 1.6, .012, 700, 10)),
      relay: buf(strike(sr, .1, [[1100, .3, .01], [2100, .2, .007]], .9, .004, 4200, 11)),
      unload: buf((() => { const x = strike(sr, .9, [], 3.2, .16, 5200, 12); return hp(x, sr, 700); })()),
      coup: buf(strike(sr, .9, [[44, 1.1, .16], [92, .7, .1], [205, .3, .06]], 1.4, .05, 420, 13))
    };
    /* Hielo que se parte: chasquido de vidrio, y tintineo de los pedazos. Nieve que se hunde contra la cuña */
    { const hi = (f, sd) => { const x = strike(sr, .5, [[1480, .34, .030], [2310, .5, .05], [3370, .46, .042], [4690, .34, .032], [6210, .22, .024], [7900, .12, .016]].map(([a, g, t]) => [a * f, g, t]), 1.9, .007, 9000, sd), R = rng(sd * 7); for (let k = 0; k < 16; k++) { const t0 = (.012 + .3 * R() * R()) * sr | 0, fr = 2600 + 5200 * R(), g = .05 + .28 * R() * (1 - k / 20), d = sr * (.006 + .02 * R()); for (let j = 0; j < d * 5 && t0 + j < x.length; j++) x[t0 + j] += g * Math.exp(-j / d) * Math.sin(6.2832 * fr * j / sr); } return hp(x, sr, 500); }; this.sh.hielo1 = buf(hi(1, 41)); this.sh.hielo2 = buf(hi(.84, 43)); this.sh.hielo3 = buf(hi(1.17, 47)); this.sh.chapa = buf(strike(sr, .4, [[96, .8, .05], [173, .6, .045], [341, .4, .03], [690, .2, .02]], 1.2, .008, 1800, 53)); this.sh.bufo = buf(strike(sr, 1.1, [[46, .5, .12], [71, .3, .09]], 5, .22, 520, 59)); }
    this.nv = { a: nz(W, 'bandpass', 520, .45), b: nz(B, 'lowpass', 240, .5), c: nz(W, 'bandpass', 2600, .6) };
    this.sh.viga = buf(strike(sr, 1.3, [[67, .5, .12], [109, .7, .18], [176, .7, .26], [281, .65, .28], [449, .55, .25], [731, .4, .2], [1190, .26, .13], [2070, .14, .07]], 1.3, .014, 3200, 31));
    /* Puente: dos bucles que pasan por un filtro (la cabina) y laten al paso de cada traviesa y de cada vigueta */
    { const P = this.pu = {}, lp = P.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600; lp.Q.value = .5; lp.connect(this.bus); const bu = (b, dst) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const am = c.createGain(), g = c.createGain(); g.gain.value = 0; s.connect(am); am.connect(g); g.connect(dst); s.start(0, Math.random() * 3); return { s, am, g }; }, la = (dst, k) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 10; g.gain.value = k; o.connect(g); g.connect(dst.am.gain); o.start(); return o; };
      P.canto = bu(buf(vigas(sr)), lp); P.chapa = bu(buf(chapas(sr)), lp); P.o = [la(P.canto, .38), la(P.chapa, .55)]; P.o2 = [la(P.canto, .22), la(P.chapa, .2)]; }
    progress && progress(1); this.ok = true; this.jd = 0; this.nextB = 0;
  }
  hielo(g, pan) { if (!this.ok) return; const k = 'hielo' + (1 + Math.random() * 3 | 0), r = .9 + Math.random() * .25; this.play(k, g * (1.5 + .4 * this.win), r, pan * .6); this.play('chapa', g * 1.3, .9 + Math.random() * .3, pan * .6); this.play(k, g * .5, r * 1.35, -pan * .4, .09 + Math.random() * .12); }
  /* Manto apartado por la cuña: siseo grave que crece con el espesor y la velocidad, y un golpe sordo al entrar en un ventisquero. La nieve apaga la rodadura */
  nevar(S, set) { const N = this.nv, t = this.c.currentTime, on = !!S.o.nieve, d = on ? S.dep || 0 : 0, v = Math.abs(S.v), k = d * Math.min(1, v / 13), w = this.win; this.sordo = on ? 1 - .45 * Math.min(1, d / .4) : 1; set(N.a.g.gain, k * (.62 + .45 * w), .12); set(N.a.f.frequency, 380 + 26 * v, .2); set(N.b.g.gain, k * 1.5, .12); set(N.c.g.gain, k * (.07 + .17 * w), .12); this.dm = (this.dm || 0) + (d - (this.dm || 0)) * .02; if (d - this.dm > .16 && v > 3 && t > (this.nT || 0)) { this.play('bufo', 1.5 * Math.min(1, (d - this.dm) * 2.4) * Math.min(1, v / 11), .9 + Math.random() * .2); this.nT = t + 1.3; } }
  /* Cuánto tren hay sobre el puente, pesado por lo cerca que queda de la cabina, y golpe de cada eje en las juntas de los estribos */
  puente(S, L, set) {
    const P = this.pu, s = S.s, v = Math.abs(S.v), s0 = this.ps === undefined || Math.abs(s - this.ps) > 60 ? s : this.ps, len = 19.5 + S.o.wagons * 13.9; this.ps = s; let e = 0;
    for (const [A, B] of L.puentes || []) { if (s < A - 5 || s > B + len + 5) continue; const x1 = Math.max(0, s - B), x2 = Math.min(len, s - A); if (x2 > x1) e += Math.exp(-x1 / 16) - Math.exp(-x2 / 16); if (v > .3) for (const J of [A, B]) { const ej = [.1, 1.9, 3.8, 11.3, 13.2, 15]; for (let w = 0; w < S.o.wagons; w++) for (const q of [-5.25, -3.45, 3.45, 5.25]) ej.push(24.65 + w * 13.9 + q); for (const o of ej) if (s0 - o < J && s - o >= J) { const g = Math.exp(-o / 17) * Math.min(1, .35 + v / 16); if (g > .02) { this.play('viga', g * .5, .93 + Math.random() * .12, 0, 0); this.play('joint', g * .15, .9); } } } }
    const k = Math.min(1, v / 11), on = e * Math.pow(k, .8), w = this.win; this.pk = e; set(P.canto.g.gain, on * (2.5 + .6 * w), .07); set(P.chapa.g.gain, on * (1.7 + .9 * w), .05); set(P.canto.s.playbackRate, .94 + .01 * v, .2); set(P.chapa.s.playbackRate, .6 + .045 * v, .2); set(P.lp.frequency, 1500 + 130 * v + 6500 * w, .1); for (const o of P.o) set(o.frequency, Math.max(.5, v / .6), .05); for (const o of P.o2) set(o.frequency, Math.max(.2, v / 2.4), .05);
  }
  play(k, g = 1, rate = 1, pan = 0, when = 0) { if (!this.ok) return; const c = this.c, s = c.createBufferSource(), a = c.createGain(); s.buffer = this.sh[k]; s.playbackRate.value = rate; a.gain.value = g; s.connect(a); if (c.createStereoPanner && pan) { const p = c.createStereoPanner(); p.pan.value = pan; a.connect(p); p.connect(this.bus); } else a.connect(this.bus); s.start(c.currentTime + when); }
  tone(f, seq, g = .1) { const t = this.c.currentTime, o = this.asfa; o.o.frequency.setValueAtTime(f, t); o.g.gain.cancelScheduledValues(t); o.g.gain.setValueAtTime(0, t); let x = t; for (const [on, off] of seq) { o.g.gain.setTargetAtTime(g, x, .003); x += on; o.g.gain.setTargetAtTime(0, x, .005); x += off; } }
  event(k, S) {
    if (!this.ok) return;
    if (k === 'choque') { const g = Math.min(1, .25 + S.obst.vh / 90); this.play('crash', g, .85); this.play('coup', g * .6); this.play('crash', g * .35, 1.5, -.3, .09); this.play('unload', g * .3, 1.6, .2, .12); return; }
    if (this.real) {
      if (k === 'crank') { this.play('r_pin', .35 + .6 * (this.room || 0)); return; } if (k === 'fire') { this.tf = this.c.currentTime; this.engineShot('start'); return; } if (k === 'engstop') { this.engineShot('stop'); return; }
      if (k === 'notch') { this.play('r_n' + (1 + Math.random() * 3 | 0), .75, .96 + Math.random() * .08); this.play('notch', .22); return; } if (k === 'lever') { this.play('r_rev', .55); this.play('relay', .2, .8, .3, .12); return; } if (k === 'click') { this.play('r_sw', .75, .95 + Math.random() * .1); return; }
      if (k === 'clunk') { this.play('r_valve', .6); this.play('clunk', .35); return; }
    }
    if (k === 'cadena') { this.play('relay', .5, .7); this.play('unload', .3, 1.3); return; }
    if (k === 'purga') { this.play('unload', .75, .8); this.play('unload', .35, 1.5, -.2, .12); return; } if (k === 'peldano') { this.play('clunk', .28, 1.9 + Math.random() * .3); return; } if (k === 'madera') { this.play('clunk', .5, 1.5); return; } if (k === 'fixed') { this.tone(880, [[.09, .05], [.14, 0]], .05); return; }
    if (k === 'click') this.play('click', .5); else if (k === 'clack') this.play('clack', .7); else if (k === 'notch') { this.play('notch', .7, .95 + Math.random() * .1); this.play('relay', .25, 1, .2, .09); }
    else if (k === 'lever') { this.play('lever', .7); this.play('relay', .4, .8, .3, .12); } else if (k === 'blocked') this.play('lever', .4, 1.6); else if (k === 'clunk') this.play('clunk', .8); else if (k === 'pedal') this.play('lever', .25, 1.3);
    else if (k === 'unload') this.play('unload', .22); else if (k === 'slip') this.play('relay', .5); else if (k === 'fire') this.play('clunk', .5, .7); else if (k === 'crank') this.play('clunk', .9, 1.2);
    else if (k === 'asfaL3') this.tone(880, [[.18, .05]]); else if (k === 'asfaL1') this.tone(640, Array(15).fill([.12, .08]), .12); else if (k === 'asfaL7') this.tone(640, [[3, 0]], .11); else if (k === 'asfaok') { const t = this.c.currentTime; this.asfa.g.gain.cancelScheduledValues(t); this.asfa.g.gain.setTargetAtTime(0, t, .005); } else if (k === 'emer') { this.play('unload', .8, .6); this.play('clunk', .7); }
  }
  update(S, dt, L) {
    if (!this.ok) return; const c = this.c, t = c.currentTime, set = (p, v, k = .06) => p.setTargetAtTime(v, t, k), vk = S.vk, rpm = S.rpm, run = S.eng === 'run' || S.eng === 'stop';
    this.out.gain.setTargetAtTime(this.vol, t, .05);
    const win = this.win, load = Math.min(1, Math.max(S.nEff / 8, S.er && S.thr > 1 && S.sel !== -1 ? .12 : 0, S.eng === 'run' ? .5 * (S.rack || 0) : 0));
    const RR = this.rec, real = this.real; if (RR) {
      const on = real && S.eng === 'run', ks = !on ? 0 : rpm > 300 ? 1 : Math.max(0, Math.min(1, (t - this.tf - 4.5) / 6)), q = (rpm - 275) / 560; const nr = 1 + .75 * (this.room || 0); set(RR.g.gain, ks * nr * (1.75 - .35 * q), on ? .35 : .12); set(RR.sg.gain, real ? (S.eng === 'run' && rpm > 300 && this.es && this.es.k === 'start' ? 0 : 1.75 * nr) : 0, .3);
      if (real) { this.spread(RR.main, Math.max(200, rpm), .72 + .4 * load, set); this.spread(RR.exh, Math.max(200, rpm), .10 + .72 * Math.pow(load, .7), set); set(RR.lp.frequency, 2300 + 1700 * load + 1400 * q + win * 9000, .15); set(RR.xlp.frequency, 420 + 700 * load + win * 2500, .15); }
      const l = RR.l, G = (k, v, tc) => set(l[k].g.gain, real ? v : 0, tc || .1), ff = (Math.abs(S.v) + S.slipV * .6) / (Math.PI * 1.067) * 61, am = Math.min(1, Math.abs(S.amps) / 700);
      G('comp', S.comp && run ? .34 : 0, .15); set(l.comp.s.playbackRate, .75 + .45 * q); G('track', (Math.min(1, vk / 40) * .5 + vk / 100 * .35) * (this.sordo || 1)); set(l.track.s.playbackRate, .7 + vk / 170); G('axle', Math.pow(Math.min(1.2, vk / 90), 1.3) * .5); set(l.axle.s.playbackRate, .75 + vk / 260);
      G('tm', Math.min(1, vk / 10) * (.03 + .2 * am) * (S.slip > 0 ? 2 : 1)); set(l.tm.s.playbackRate, Math.max(.12, Math.min(2.2, ff / 330)), .05); const cv = Math.abs(L.curvAt(S.s)); G('flange', cv > .0014 && vk > 15 ? .1 * Math.max(0, Math.sin(t * 1.7) * Math.sin(t * .43)) : 0, .15);
      const ve = Math.max(0, -S.dTfa), re = Math.max(0, -(S.dirRate || 0)) + Math.max(0, -(S.bcRate || 0)); G('airA', Math.min(1.3, ve * 1.6), ve > .05 ? .03 : .15); G('airR', Math.min(.6, re * .4) + Math.max(0, S.dirRate || 0) * .12 + Math.min(.12, Math.max(0, S.dTfa) * .6), .05);
    }
    const sy = real ? 0 : 1, half = real ? .35 : 1;
    set(this.eb.gain, sy * run ? Math.min(1, rpm / 180) * (.62 + .5 * (rpm - 275) / 560) : 0, .12);
    const r = Math.max(120, rpm); let hi = this.eng.findIndex(e => e.r >= r); if (hi < 0) hi = this.eng.length - 1; const lo = r <= this.eng[0].r ? 0 : Math.max(0, hi - 1); const x = hi === lo ? 0 : (r - this.eng[lo].r) / (this.eng[hi].r - this.eng[lo].r);
    this.eng.forEach((e, i) => { let w = i === lo ? Math.cos(x * Math.PI / 2) : i === hi ? Math.sin(x * Math.PI / 2) : 0; if (lo === hi) w = i === lo ? 1 : 0; set(e.g[0].gain, w * (1 - .45 * load)); set(e.g[1].gain, w * (.1 + 1.15 * Math.pow(load, .7))); for (const s of e.s) set(s.playbackRate, r / e.r, .04); });
    set(this.engLP.frequency, 1250 + 1100 * load + win * 2600 + rpm * .4, .1);
    const N = this.n, q = rpm / 835;
    set(N.fan.g.gain, run ? half * (.012 + .055 * q * q) : 0); set(N.fan.f.frequency, 260 + 900 * q); set(N.blow.g.gain, run ? sy * .05 * q * q * q : 0); set(N.blow.f.frequency, 500 + 1500 * q);
    set(N.dyn.g.gain, .16 * S.dyn * Math.min(1, vk / 20), .2); set(N.dyn.f.frequency, 380 + 500 * S.dyn);
    const vv = Math.min(1.2, vk / 100);
    set(N.roll.g.gain, half * (Math.min(1.1, vk / 45) * .42 + vv * .34)); set(N.roll.f.frequency, 90 + vk * 4.5); set(N.roar.g.gain, vv * vv * .13); set(N.roar.f.frequency, 150 + vk * 3); set(N.wind.g.gain, vv * vv * (.035 + .13 * win)); set(N.wind.f.frequency, 400 + vk * 6);
    const cur = Math.abs(L.curvAt(S.s)); const VG = S.vg, chi = VG && VG.mal && vk > 2 ? .055 * Math.min(1, S.cw[0] / 3) * Math.min(1, vk / 15) * (.55 + .45 * Math.sin(t * 2.3) * Math.sin(t * .7)) * (.5 + .8 * Math.min(1, win)) : 0; set(N.squeal.g.gain, (sy && cur > .0014 && vk > 15 ? .1 * Math.max(0, Math.sin(t * 1.7) * Math.sin(t * .43)) : 0) + chi, .15);
    set(N.brk.g.gain, vk > 1 && S.bc > .3 ? .1 * S.bc / 3.8 * Math.exp(-vk / 22) : 0, .15); set(N.brk.f.frequency, 900 + vk * 25);
    const vent = Math.max(0, -S.dTfa); set(N.air.g.gain, sy * Math.min(.42, vent * .32), vent > .05 ? .03 : .12); set(N.fill.g.gain, sy * Math.min(.06, Math.max(0, S.dTfa) * .3), .1);
    const rel = Math.max(0, -(S.dirRate || 0)) + Math.max(0, -(S.bcRate || 0)); set(N.airL.g.gain, sy * (Math.min(.2, rel * .16) + Math.max(0, S.dirRate || 0) * .05) + (VG && VG.fuera ? Math.min(.3, VG.sop * .16) : 0), .05);
    set(N.rain.g.gain, S.o.rain ? .035 + vv * .03 : 0, .5); set(N.sand.g.gain, S.sand > 0 ? .035 : 0, .1);
    /* Engranaje 61:16 de los motores de tracción */
    const f = (Math.abs(S.v) + S.slipV * .6) / (Math.PI * 1.067) * 61, gl = Math.min(1, Math.abs(S.amps) / 700), ga = Math.min(1, vk / 12) * (.012 + .05 * gl); [[1, 1], [2, .45], [3, .2]].forEach(([m, a], i) => { set(this.gear[i].o.frequency, Math.max(12, f * m), .05); set(this.gear[i].g.gain, ga * a * half * (S.slip > 0 ? 3 : 1), .1); });
    set(this.comp.o.frequency, Math.max(10, rpm / 60 * 3)); set(this.comp.g.gain, sy && S.comp && run ? .1 : 0, .1);
    /* Cebado y virado con el guion medido en un arranque real: la bomba coge vueltas en 0,2 s y se para en casi 1 s; los motores de arranque suben de tono cuando los cilindros empiezan a ayudar */
    if (RR) { const rm = this.room || 0, pr = real && S.priming ? 1 : 0, ck = real && S.eng === 'crank'; this.pS = Math.max(0, Math.min(1, (this.pS || 0) + (pr ? dt / .22 : -dt / .85))); this.cS = Math.max(0, Math.min(1, (this.cS || 0) + (ck ? dt / .16 : -dt / .55))); const up = ck ? Math.max(0, S.crank - 1.7) * (S.primed >= 1 ? .42 : 0) : (this.cU || 0); this.cU = up;
      const lv = .16 + .84 * rm; set(RR.l.pmp.g.gain, Math.pow(this.pS, 1.3) * lv, .03); set(RR.l.pmp.s.playbackRate, .12 + .88 * Math.pow(this.pS, .6), .02); set(RR.l.crk.g.gain, (ck ? Math.min(1, S.crank * 9 - .7 > 0 ? 1 : 0) : Math.pow(this.cS, 1.6) * .8) * (.35 + 1.0 * rm), ck ? .02 : .06); set(RR.l.crk.s.playbackRate, (ck ? .97 + up : (.97 + up) * (.35 + .65 * this.cS)), .04); set(RR.aux.frequency, 650 + 11000 * rm, .1); }
    set(this.crankO.g.gain, S.eng === 'crank' && !real ? .07 * (1 + 1.2 * (this.room || 0)) : 0, .05); set(this.crankO.o.frequency, 160 + S.rpm * 3.4 + Math.sin(t * 38) * 12, .02); set(this.pump.g.gain, real ? 0 : S.fuel && S.eng !== 'run' ? .02 : S.priming ? .03 : 0);
    /* Juntas de carril cada 18 m: 6 ejes de la locomotora y vagones por detrás */
    const J = 18, d = Math.abs(S.v) * dt; this.jd += d; if (this.jd >= J) { this.jd %= J; const v = Math.max(.6, Math.abs(S.v)), g = Math.min(.55, .1 + vk / 170) * (this.sordo || 1); for (const [o, k] of [[0, 1], [1.95, .95], [3.9, .9], [11.6, .35], [13.5, .33], [15.4, .3]]) { this.play('joint', g * k * (real ? .7 : 1) * (.85 + Math.random() * .3), .92 + Math.random() * .12, 0, o / v); if (real) this.play('r_j' + (1 + Math.random() * 4 | 0), g * k * .3, .62 + Math.random() * .1, 0, o / v); } if (S.o.wagons) for (let w = 0; w < 3; w++) this.play('joint', g * .12 / (w + 1), .7, 0, (22 + w * 14) / v); }
    this.nevar(S, set); this.puente(S, L, set);
    if (S.o.wagons && this.la !== undefined && Math.abs(S.a - this.la) > .035 && t > (this.cT || 0) && vk < 25) { this.play('coup', Math.min(.6, Math.abs(S.a - this.la) * 5)); this.cT = t + 1.6; } if (!this.laT || t > this.laT) { this.la = S.a; this.laT = t + .4; }
    const hn = S.hold.bocina && S.mr > 3 ? 1 : 0; set(this.hornG.gain, hn * .3, hn ? .035 : .05); set(this.hornF.frequency, hn ? 2300 : 500, .09); set(this.hornN.g.gain, hn * .05, .04); for (const [o, b] of this.hornO) set(o.frequency, hn ? b : b * .94, .05);
    set(this.buzz.g.gain, S.dm.st === 1 ? .07 : 0, .005);
    if (S.lowV && S.asfa.trip && !S.asfa.al && t > (this.aT || 0)) { this.tone(720, [[.22, .08], [.22, 0]], .11); this.aT = t + .7; }
    if (S.alarm && t >= this.nextB) { this.play('bell', .3, 1, -.3); this.nextB = t + .095; }
    /* Campana del paso a nivel: se oye al acercarse, más con la ventanilla abierta */
    if (S.pn && S.pn.on && t > (this.pT || 0)) { const d = Math.abs(L.paso - S.s); if (d < 320) { this.play('bell', .16 * Math.pow(1 - d / 320, 2) * (.35 + win) + .004, .82, S.s < L.paso ? -.2 : 0); this.pT = t + .42; } }
    if (S.wiper && t > (this.wT || 0)) { this.play('unload', .05, 1.8, -.2); this.wT = t + .85; }
  }
}
const API = { Audio319, engineLoop, RPMS, vigas, chapas };
if (typeof module !== 'undefined') module.exports = API; else root.A319 = API;
})(typeof self !== 'undefined' ? self : this);
