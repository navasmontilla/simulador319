/* Modelo de la locomotora 319.200 (J16CW/AC): datos y curvas del Manual del Maquinista, MACOSA, julio 1984.
   Lo que el manual no da (tiempos de freno, resistencia al avance, adherencia) son estimaciones marcadas con [est]. */
(function (root) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const toward = (x, t, d) => x < t ? Math.min(t, x + d) : Math.max(t, x - d);
const G = 9.81;

/* ---------- Línea (inventada) ---------- */
const LINE = {
  length: 15200, start: 262, stopB: 13990, paso: 9500, x0: 200, x1: 14200, destino: 'Las Heras', real: 0, hitos: null, avisos: null, luces: null, puentes: null,
  curves: [[1500, 2300, 1100], [3100, 3800, -560], [5200, 6000, 1300], [7600, 8500, -900], [9900, 10700, 1000], [11600, 12200, -1200]],
  grades: [[0, 900, 0], [900, 2600, 8], [2600, 4200, 13], [4200, 5600, -3], [5600, 7400, -12], [7400, 9400, -5], [9400, 11200, 6], [11200, 12800, -4], [12800, 16000, 0]],
  limits: [[0, 50], [900, 100], [3000, 70], [3950, 100], [7500, 90], [8650, 100], [12900, 50]],
  stations: [{ name: 'VALDEOCA', s0: 90, s1: 330 }, { name: 'LAS HERAS', s0: 13760, s1: 14010 }],
  signals: [
    { s: 480, id: 'Salida de Valdeoca', a: 'V' },
    { s: 4700, id: 'Avanzada del apartadero', a: 'A' },
    { s: 6300, id: 'Entrada del apartadero', a: 'R', opens: true },
    { s: 8900, id: 'Intermedia', a: 'V' },
    { s: 11400, id: 'Avanzada de Las Heras', a: 'A' },
    { s: 12950, id: 'Entrada de Las Heras', a: 'A' },
    { s: 14120, id: 'Salida de Las Heras', a: 'R' }]
};
const pick = (tab, s) => { let r = tab[0]; for (const e of tab) if (s >= e[0]) r = e; return r; };
LINE.gradeAt = s => { const w = 60; let a = 0; for (const o of [-w, 0, w]) a += pick(LINE.grades, s + o)[2]; return a / 3; };
LINE.curvAt = s => { for (const [a, b, R] of LINE.curves) if (s > a && s < b) { const t = 110; return clamp(Math.min(s - a, b - s) / t, 0, 1) / R; } return 0; };
LINE.limitAt = s => pick(LINE.limits, s)[1];

/* Cambio de línea: se sustituye el contenido, así los demás módulos no se enteran */
const FICT = { ...LINE }; LINE.pon = q => { for (const k in FICT) LINE[k] = q && k in q ? q[k] : FICT[k]; };

/* ---------- Curvas del manual ---------- */
const F0 = [0, 50, 175, 255, 390, 480, 480, 480, 480];          // kN en el arranque, puntos 1 a 8
const P0 = [0, 28, 125, 278, 465, 645, 840, 1010, 1190];        // kW en llanta, leídos de la curva V-esfuerzo
const EF = [[0, .6], [6, .66], [10, .78], [20, .95], [35, 1], [90, 1.02], [130, .97]];
function interp(t, x) { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; return p + (q - p) * (x - a) / (b - a); } return t[t.length - 1][1]; }
function teNotch(n, v) { if (n <= 0) return 0; const f = F0[n] * (1 - Math.min(v, 6) * .005), h = P0[n] * interp(EF, v) * 3.6 / Math.max(v, .1); const p = n < 5 ? 2.2 : 9; return f / Math.pow(1 + Math.pow(f / h, p), 1 / p); }
function tractive(n, v) { n = clamp(n, 0, 8); const i = Math.floor(n), r = n - i; return teNotch(i, v) * (1 - r) + (r ? teNotch(i + 1, v) * r : 0); }
function dynBrake(v) { return 163 * (v < 35 ? v / 35 : 35 / v); }  // máximo de 163 kN a 35 km/h
function motorAmps(F, v) { if (F < .5) return 0; const k = F / 6; return Math.max(Math.min(k * 40, k / .065 + 170), F * v / 3.6 / .9 / (3 * 1.25)); }

/* ---------- Consumo [est]: recta de Willans, del orden de los valores publicados del 16-567C (unas 15 l/h en ralentí y 400 en el punto 8) ---------- */
const GAS = { b: .205, Pr: 300, rho: .845, pci: 42.7, R: .012, ng: .90 };        // kg/kWh indicado, kW de rozamiento a 835 r.p.m., kg/l, MJ/kg, ohmios por motor, rendimiento del generador
const TAU = .05;                                                                // s, constante de tiempo de la tubería entre dos vehículos [est]

const ASPECT = { V: 'Vía libre', A: 'Anuncio de parada', R: 'Parada' };

class Sim {
  constructor(o = {}) {
    this.o = Object.assign({ tons: 0, wagons: 0, rain: false, cold: false, faults: false, deadman: true }, o);
    const hot = !this.o.cold;
    this.t = 0; this.s = LINE.start; this.v = 0; this.a = 0;
    this.signals = LINE.signals.map(x => ({ ...x }));
    this.bat = hot; this.brk = {}; for (const k of ['bomba', 'control', 'modulos', 'local', 'campoAux', 'ac', 'campoGen', 'freno', 'taco']) this.brk[k] = hot;
    this.aisl = hot ? 1 : 0;                                    // 0 arranque-aislamiento, 1 marcha
    this.sw = { portait: 0, aparatos: hot, discoI: 0, discoD: 0, cabina: 0, antiI: 0, antiD: 0, tenueP: 0, tenueA: hot, bomba: hot, campo: 0, marcha: 0 };
    this.crem = 0; this.faros = 0; this.dim = .8; this.wiper = 0; this.heater = 0;
    this.thr = 0; this.rev = 0; this.sel = 0; this.selT = -99;
    this.eng = hot ? 'run' : 'off'; this.rpm = hot ? 275 : 0; this.primed = 0; this.crank = 0; this.lock = 0; this.starve = 0; this.temp = hot ? 68 : 38;
    this.nEff = 0; this.F = 0; this.amps = 0; this.Fd = 0; this.dyn = 0; this.slip = 0; this.sand = 0; this.adhCap = 1; this.slipV = 0;
    this.conm = hot ? 1 : 0; this.eq = 3.4; this.tfa = 3.4; this.mr = hot ? 8.8 : 6.2; this.comp = false; this.bcA = 3.8; this.bcT = 3.5; this.dir = 3.2; this.bc = 3.8;
    this.auxilio = 0; this.hold = {}; this.urg = 0; this.socorro = 0; this.emer = null; this.pcs = false; this.pcsArm = false;
    this.dm = { t: 0, st: 0 }; this.asfa = { on: true, ack: 0, last: '', lamp: '', lampT: 0, rebase: 0, trip: false, al: false, key: 1 };
    this.gr = false; this.grN = 0; this.mano = 0; this.mot = 0;                  // selector de motores: 0 todos, 1 = 1-4, 2 = 2-5, 3 = 3-6
    this.trpA = false; this.trpO = false; this.trpS = false;                    // disparos: bajo nivel de agua, baja presión de aceite, sobrevelocidad
    this.fault = null; this.bag = []; this.wt = 0; this.nextFault = this.o.faults === 'azar' ? 90 + Math.random() * 90 : 12; this.avT = 0; this.avCut = false;
    this.ev = []; this.dTfa = 0; this.over = 0; this.done = null; this.stats = { over: 0, max: 0, emer: 0 }; this.openT = 0;
    this.pw = new Array(this.o.wagons + 1).fill(this.tfa); this.cw = new Array(this.o.wagons).fill(this.bcT);
    /* Primer vagón, distribuidor Charmilles. mal = se agarra tras cada frenado; iso = llave en aislado; cd = depósito de control; T = llanta */
    this.vg = this.o.wagons ? { mal: 0, lat: 0, iso: 0, cd: 5, T: 20, sop: 0, test: null, n: 0, ok: 0, insp: 0, tir: 0, afl: 0, visto: 0, fuera: 0 } : null;   // presión de la tubería y de los cilindros, vehículo a vehículo
    this.lh = 0; this.litros = 0; this.pot = { gas: 0, freno: 0, aux: 0, gen: 0, joule: 0, rueda: 0, dyn: 0, aire: 0, res: 0, V: 0, I: 0 };
    this.vj = null;                                                             // contadores del viaje, desde que el tren se mueve
  }
  emit(k, d) { this.ev.push([k, d]); }
  msg(t, bad) { this.emit('msg', { t, bad }); }
  get lowV() { return this.bat || (this.eng === 'run' && this.brk.campoAux); }
  get vk() { return Math.abs(this.v) * 3.6; }
  /* Adherencia en seco, mojado o con nieve, y empuje de la cuña: nieve que hay que apartar (250 kg/m³) y arrastre [est] */
  get mu0() { return this.o.rain ? .21 : this.o.nieve ? .25 : .33; }
  /* Cuña: la nieve cortada (3,1 m de ancho) se amontona delante y la reja la vierte a los lados, tanto mejor cuanto más deprisa se va. monte = m³ que se van empujando [est].
     Fuerza en kN: cambio de cantidad de movimiento de la nieve apartada, rozamiento del montón y compactación */
  amonta() { const s = this.s, ds = this.mS === undefined ? 0 : s - this.mS, v = Math.abs(this.v); this.mS = s; const d = this.dep = this.o.nieve ? this.o.nieve(s + 3.15) : 0; if (ds < 0 || ds > 60) return this.monte = 0; const k = .55 + 1.1 * v / 12, eq = 3.1 * d / k; return this.monte = eq + ((this.monte || 0) - eq) * Math.exp(-k * ds); }
  cuna(v) { if (!this.o.nieve) return 0; const M = this.amonta(), d = this.dep; return .085 * 250 * 3.1 * d * v * v / 1000 + .86 * M * Math.min(1, v * 2) + 2.6 * d; }
  get mass() { return 110 + this.o.tons; }

  /* ---------- Mandos con los enclavamientos de la pág. 224-225 ---------- */
  setThr(n) {
    if (n === this.thr) return true;
    if (this.sel === 0 && n > 0) { this.msg('Enclavado: con la selectora en OFF el acelerador solo va a RALENTÍ o PARAR.', 1); this.emit('blocked'); return false; }
    if (this.sel !== -1) n = Math.round(n);
    this.thr = clamp(n, -1, 8); this.emit('notch');
    if (this.thr === -1 && this.eng === 'run') this.stopEngine('Acelerador en PARAR: motor diésel detenido.');
    if (this.thr > 3 && this.temp < 55 && this.sel === 1 && this.eng === 'run') this.msg('Agua por debajo de 55 °C: no pases del punto 3.', 1);
    return true;
  }
  setRev(r) {
    r = clamp(r, -1, 1); if (r === this.rev) return true;
    if (this.sel === -1) { this.msg('Enclavado: el inversor no se mueve con la selectora en B.', 1); this.emit('blocked'); return false; }
    if (this.thr > 0) { this.msg('Enclavado: lleva antes el acelerador a RALENTÍ.', 1); this.emit('blocked'); return false; }
    if (this.vk > .5 && r !== 0 && !this.pcs) { this.msg('El inversor solo se mueve con la locomotora parada.', 1); this.emit('blocked'); return false; }
    this.rev = r; this.emit('lever'); return true;
  }
  setSel(x) {
    x = clamp(x, -1, 1); if (x === this.sel) return true;
    if (this.thr > 0) { this.msg('Enclavado: la selectora no cambia con el acelerador abierto.', 1); this.emit('blocked'); return false; }
    if (x === -1 && this.rev === 0) { this.msg('Enclavado: con el inversor en NEUTRO no se puede pasar a B.', 1); this.emit('blocked'); return false; }
    if (x === 0) this.selT = this.t;
    if (x === -1 && this.t - this.selT < 10) this.msg('El manual pide esperar 10 s en OFF antes del freno dinámico. Actuará al cumplirse.');
    this.sel = x; this.emit('lever'); return true;
  }
  toggle(k) { this.sw[k] = this.sw[k] ? 0 : 1; this.emit('click'); }
  toggleBrk(k) { this.brk[k] = !this.brk[k]; this.emit('clack'); }
  toggleBat() { this.bat = !this.bat; this.emit('clack'); }
  stopEngine(m) { if (this.eng === 'run') { this.eng = 'stop'; this.emit('engstop'); if (m) this.msg(m); } }
  stopButton() { this.emit('click'); this.stopEngine('Motor diésel parado con el pulsador.'); }
  resetGround() { this.emit('click'); if (this.gr) { if (this.t - this.gr < 10) this.msg('Espera 10 s antes de reponer el relé de tierra.', 1); else { this.gr = false; this.msg(this.grN >= 3 ? 'Tercera actuación: el manual manda aislar la unidad.' : 'Relé de tierra repuesto.'); } } }
  deadman() { this.dm.t = 0; if (this.dm.st) { this.dm.st = 0; } this.emit('pedal'); if (this.emer === 'hm') this.clearEmer('hm'); }
  asfaAck() { if (this.asfa.trip && !this.asfa.al) return this.asfaAlarm(); this.emit('click'); if (this.asfa.ack > 0) { this.asfa.ack = 0; this.emit('asfaok'); } }
  asfaAlarm() { this.emit('click'); const A = this.asfa; if (A.trip && !A.al) { A.al = true; this.emit('asfaok'); this.msg('Alarma reconocida. Por debajo de 5 km/h, pulsa REARME ASFA (naranja).'); } }
  asfaRearm() { this.emit('click'); const A = this.asfa; if (!A.trip) return; if (!A.al) this.msg('Reconoce antes la alarma con el pulsador rojo.', 1); else if (this.vk > 5) this.msg('El ASFA no se rearma hasta bajar de 5 km/h.', 1); else { A.trip = A.al = false; A.lamp = ''; this.clearEmer('asfa'); } }
  /* Llave: 0 desconectado, 1 conectado, 2 rebase autorizado (vuelve sola a los 10 s) */
  asfaKey(d) { const A = this.asfa, k = clamp(A.key + d, 0, 2); if (k === A.key) return; A.key = k; A.rebase = k === 2 ? 10 : 0; this.emit('clack'); if (k === 0) { A.ack = 0; if (!A.trip) A.lamp = ''; this.emit('asfaok'); } this.msg(['ASFA desconectado: nadie vigila las señales.', 'ASFA conectado.', 'Rebase autorizado: tienes 10 s para pasar la señal.'][k], k === 0); }
  toggleUrg() { this.urg = this.urg ? 0 : 1; this.emit('clunk'); if (this.urg) this.trip('urg', 'Freno de urgencia.'); else this.clearEmer('urg'); }
  toggleSocorro() { this.socorro = this.socorro ? 0 : 1; this.emit('clunk'); if (this.socorro) this.trip('soc', 'Válvula de socorro abierta.'); else this.clearEmer('soc'); }
  trip(c, m) { if (!this.emer) { this.emer = c; this.pcs = true; this.pcsArm = false; this.stats.emer++; this.emit('emer'); this.msg(m, 1); } }
  clearEmer(c) { if (this.emer === c) { this.emer = null; this.eq = this.tfa; this.msg('Para recuperar potencia: acelerador en RALENTÍ, inversor en NEUTRO y de nuevo en marcha. Después afloja el freno.'); } }

  /* ---------- Rearmes, selector de motores y freno de mano ---------- */
  rearm(k) {
    this.emit('click'); const on = this[k]; this[k] = false; if (!on) return;
    this.msg({ trpA: 'Detector de bajo nivel de agua rearmado.', trpO: 'Botón de baja presión de aceite rearmado.', trpS: 'Palanca de sobrevelocidad armada.' }[k] + (this.eng === 'run' ? '' : ' Ya puedes arrancar.'));
  }
  setMot() {
    if (this.aisl !== 0) { this.msg('Selector de motores bloqueado: pon antes el aislamiento en ARRANQUE-AISLAMIENTO.', 1); this.emit('blocked'); return; }
    this.mot = (this.mot + 1) % 4; this.emit('clack'); this.msg(['Los seis motores de tracción, conectados.', 'Motores 1 y 4 seccionados.', 'Motores 2 y 5 seccionados. El amperímetro mide justo esa pareja: marcará cero.', 'Motores 3 y 6 seccionados.'][this.mot] + (this.mot ? ' Sin freno dinámico.' : ''));
  }
  toggleMano() { this.mano = this.mano > .5 ? 0 : 1; this.emit('clunk'); this.msg(this.mano ? 'Freno de mano apretado.' : 'Freno de mano suelto.'); }

  /* ---------- Averías, según la tabla de localización del manual (pág. 401 a 416) ---------- */
  startFault(k) {
    const F = this.fault = { k, t: this.t, n: 0 }; this.emit('fault');
    if (k === 'tierra') this.ground();
    else if (k === 'disy') { const L = ['ac', 'modulos', 'campoGen', 'control']; F.b = L[Math.random() * L.length | 0]; this.brk[F.b] = false; this.emit('clack'); }
    else if (k === 'agua') { this.trpA = true; this.stopEngine('El diésel se para: ha actuado el detector de bajo nivel de agua.'); }
    else if (k === 'aceite') { this.trpO = true; this.stopEngine('El diésel se para: baja presión de aceite de engrase.'); }
    else if (k === 'motor') { F.m = 1 + Math.random() * 6 | 0; F.p = (F.m - 1) % 3 + 1; this.ground(); }
    else if (k === 'freno') { this.brk.freno = false; this.emit('clack'); }
    else if (k === 'vagon') { const G = this.vg; Object.assign(G, { mal: 1, lat: 1, n: 0, ok: 0, insp: 0, tir: 0, afl: 0, visto: 0, dip: 0, mira: 0, T: Math.max(G.T, 90) }); this.cw[0] = Math.max(this.cw[0], 2.4); /* cuando se nota, ya lleva un rato arrastrando [est] */ }
    else if (k === 'caliente') this.msg('La temperatura del agua sube demasiado: un ventilador del radiador no arranca.', 1);
  }
  ground() { this.gr = this.t; this.grN++; if (this.fault) this.fault.n++; this.emit('clack'); this.msg('Relé de tierra: sin potencia.', 1); }
  endFault(m) { this.fault = null; this.wt = 0; this.nextFault = this.o.faults === 'azar' ? 100 + Math.random() * 120 : 1e9; this.msg(m); this.emit('fixed'); }
  overspeed() { this.trpS = true; this.fault = { k: 'sobre', t: this.t, n: 0 }; this.emit('clunk'); this.stopEngine('Sobrevelocidad: el dispositivo ha cortado la inyección y el diésel se para.'); }
  faults(dt, braking) {
    const F = this.fault, run = this.eng === 'run';
    if (!F) {
      if (!this.o.faults || this.done || this.emer) return; const o = this.o.faults;
      if (o === 'avfreno') { if (braking && this.dyn > .35) this.wt += dt; if (this.wt > 5) { this.wt = -1e9; this.startFault('avfreno'); } return; }
      if (this.vk > 10 && this.nEff > .5) this.wt += dt; if (this.wt < this.nextFault) return;
      if (o === 'vagon' && !this.vg) { if (!this.sinVag) { this.sinVag = 1; this.msg('La locomotora va sola: sin vagones no hay avería de vagón. Elige un tren con vagones.'); } return; } if (o !== 'azar') { this.startFault(o); return; }
      if (!this.bag.length) this.bag = ['tierra', 'disy', 'caliente', 'agua', 'aceite', 'motor', 'freno', 'vagon'].filter(k => !(k === 'motor' && this.mot) && !(k === 'freno' && this.auxilio) && !(k === 'vagon' && (!this.vg || this.vg.iso || this.s > LINE.stopB - 2490))).sort(() => Math.random() - .5);
      this.startFault(this.bag.pop()); return;
    }
    const k = F.k;
    if (k === 'tierra') { if (this.gr === false) this.endFault('Relé de tierra repuesto: vuelve la potencia.'); }
    else if (k === 'disy') { if (this.brk[F.b] && !run) { F.k = 'parado'; this.msg('Disyuntor rearmado, pero el diésel se ha quedado sin combustible y hay que arrancarlo.', 1); } else if (this.brk[F.b]) this.endFault('Disyuntor rearmado: todo vuelve a la normalidad.'); }
    else if (k === 'caliente') { if (this.temp > 95) F.hot = 1; if (this.temp > 104 && run) { this.fault = null; this.startFault('agua'); } else if ((F.hot || this.t - F.t > 40) && this.thr <= 3 && this.temp < 84) this.endFault('El ventilador ha entrado y el agua baja de 84 °C. Puedes volver a pedir potencia.'); }
    else if (k === 'agua' || k === 'aceite' || k === 'sobre' || k === 'parado') { if (run && this.aisl === 1 && !this.trpA && !this.trpO && !this.trpS && !this.pcs) this.endFault('Motor otra vez en marcha y con tensión. Sigue el viaje.'); }
    else if (k === 'motor') {
      if (this.mot === F.p && this.aisl === 1 && this.gr === false) { this.endFault('Pareja averiada fuera de servicio. Sigues con cuatro motores, menos tiro y sin freno dinámico.'); return; }
      if (this.gr === false && this.mot !== F.p && Math.abs(this.amps0) > 120) { F.w = (F.w || 0) + dt; if (F.w > 7) { F.w = 0; this.ground(); } }
    }
    else if (k === 'vagon') { const G = this.vg; if (this.tfa < 4.65) G.dip = 1; else if (G.dip && this.tfa > 4.85 && this.vk > 3) G.afl = 1; if (G.iso && G.ok && G.insp && G.cd < .3) { G.mal = 0; this.endFault('Primer vagón aislado y comprobado. Sigues con un 9 % menos de freno: máximo 80 km/h.'); } }
    else if (k === 'freno') { if (this.brk.freno) { F.w = (F.w || 0) + dt; if (F.w > 1.5) { F.w = 0; F.n++; this.brk.freno = false; this.emit('clack'); this.msg('El disyuntor FRENO vuelve a saltar: el panel de freno está averiado.', 1); } } if (this.auxilio) this.endFault('Freno de auxilio en servicio: la palanca del freno directo manda ahora en locomotora y tren. Actúa sin graduación, así que con tiento.'); }
    else if (k === 'avfreno') { this.avT += dt; if (this.sel !== -1 || this.thr <= 3) { this.avT = 0; this.endFault('Esfuerzo de frenado corregido: se apaga AVISO FRENO.'); } else if (this.avT > 6 && !this.avCut) { this.avCut = true; this.msg('Freno dinámico desconectado por sobreintensidad.', 1); } }
  }
  /* Qué hacer ahora, paso a paso: [texto, vista] */
  help() {
    const F = this.fault; if (!F) return null; const k = F.k, stop = () => this.vk > 3 ? ['El diésel está parado. Detén el tren con el freno: a la sala de máquinas no se va en marcha.', 'freno'] : null;
    const gnd = () => this.t - this.gr < 10 ? ['Relé de tierra: espera 10 s antes de tocar nada.', 'pupitre'] : ['Pulsa REPOS. R. TIERRA en el pupitre.', 'pupitre'];
    if (k === 'tierra') return gnd();
    if (k === 'vagon') return this.ayudaVagon();
    if (k === 'disy') return ['Ha saltado un disyuntor. Busca en la zona negra del armario el que está en OFF y rearmalo.', 'armario'];
    if (k === 'caliente') return ['Motor caliente: ' + Math.round(this.temp) + ' °C. Baja el acelerador al punto 2 o menos hasta que enfríe; a 104 °C se para.', 'conducir'];
    if (k === 'avfreno') return ['AVISO FRENO: exceso de corriente en el freno dinámico. Retrocede la palanca al punto 3 o menos.', 'combinador'];
    if (k === 'motor') {
      if (F.n < 2) return this.gr !== false ? gnd() : ['Repuesto. Vigila si vuelve a actuar.', 'conducir'];
      const P = ['', '1 Y 4', '2 Y 5', '3 Y 6'][F.p];
      if (this.mot !== F.p) return this.aisl ? ['Golpes en el motor de tracción ' + F.m + '. Acelerador en ralentí y aislamiento en ARRANQUE-AISLAMIENTO.', 'armario'] : ['Gira SELECTOR MOTORES hasta ' + P + ' FUERA.', 'armario'];
      return this.aisl ? gnd() : ['Pareja ' + P + ' fuera. Devuelve el aislamiento a MARCHA.', 'armario'];
    }
    if (k === 'freno') return [F.n ? 'No insistas: deja el disyuntor FRENO abierto y gira la llave roja de AUXILIO. Frenarás con el freno directo.' : 'El freno automático no responde: ha saltado el disyuntor FRENO. Prueba a rearmarlo una vez; si insiste, usa el freno de AUXILIO.', F.n ? 'auxilio' : 'armario'];
    /* Motor parado por un dispositivo de protección */
    const s = stop(); if (s) return s;
    if (this.eng !== 'run') {
      if (this.thr > 0) return ['Acelerador en ralentí.', 'combinador']; if (this.aisl) return ['Aislamiento en ARRANQUE-AISLAMIENTO.', 'armario'];
      if (this.trpA) return ['Junto al motor, oprime el botón rojo REARME BAJO NIVEL DE AGUA.', 'rearme']; if (this.trpO) return ['Oprime el botón BAJA PRESIÓN DE ACEITE del regulador.', 'aceite']; if (this.trpS) return ['Vuelve a armar la palanca de SOBREVELOCIDAD, junto a la de cremalleras.', 'sobre'];
      if (this.primed < 1) return ['Mantén CEBADO hasta que el cristal de retorno quede sin burbujas.', 'mando']; return ['Mantén ARRANQUE MOTOR hasta que prenda.', 'mando'];
    }
    if (!this.aisl) return ['Motor en marcha. Aislamiento en MARCHA.', 'armario'];
    return ['Repón el control neumático: acelerador en ralentí, inversor en NEUTRO y de nuevo en marcha.', 'combinador'];
  }

  /* ---------- Paso de integración ---------- */
  step(dt) {
    this.t += dt; const h = this.hold, vk = this.vk;
    /* Diésel 16-567E: 275 r.p.m. en ralentí y +80 por punto hasta 835 */
    const lv = this.lowV, fuel = lv && this.brk.bomba && this.brk.control && this.sw.bomba;
    this.fuel = fuel; this.lock = Math.max(0, this.lock - dt);
    this.priming = !!(h.cebar && fuel && this.eng === 'off');
    if (this.priming) { const p = this.primed; this.primed = Math.min(1, p + dt / 6); if (p < 1 && this.primed >= 1) this.msg('Combustible sin burbujas en el cristal. Pasa a ARRANQUE.'); }
    const canCrank = h.arrancar && this.eng !== 'run' && this.bat && this.brk.control && this.brk.local && this.aisl === 0 && !this.lock;
    if (canCrank) {
      if (this.eng !== 'crank') { this.eng = 'crank'; this.crank = 0; this.emit('crank'); if (!(this.brk.campoGen && this.brk.ac && this.brk.campoAux)) this.msg('Riesgo para los motores de arranque: faltan disyuntores de campo o control C.A.', 1); }
      this.crank += dt; this.rpm = toward(this.rpm, 95, dt * 70);
      const trp = this.trpA || this.trpO || this.trpS; if (this.crank > 3.2 && trp && !this._tr) { this._tr = 1; this.msg('Gira pero no prende: hay un dispositivo de protección sin rearmar.', 1); } if (!trp) this._tr = 0;
      if (this.crank > 3.2 && this.primed >= 1 && fuel && !trp) { this.eng = 'run'; this.emit('fire'); this.msg('Motor diésel en marcha. Pulsador de bajo nivel de agua rearmado.'); }
      else if (this.crank > 15) { this.lock = 120; this.msg('15 s de arranque sin éxito: espera 2 minutos.', 1); }
    } else if (this.eng === 'crank') { this.eng = 'off'; }
    if (h.arrancar && !canCrank && this.eng !== 'run' && !this._cr) { this.msg(this.lock ? 'Motores de arranque enfriándose: ' + Math.ceil(this.lock) + ' s.' : !this.bat ? 'Seccionador de batería abierto.' : this.aisl ? 'El arranque exige el conmutador en ARRANQUE-AISLAMIENTO.' : 'Faltan los disyuntores CONTROL o CONTROL LOCAL.', 1); }
    this._cr = h.arrancar;
    if (this.eng === 'run') {
      if (!fuel) { this.starve += dt; if (this.starve > 7) this.stopEngine('Motor parado por falta de combustible.'); } else this.starve = 0;
    }
    const er = this.eng === 'run' && this.aisl === 1 && this.sw.marcha && !this.pcs && !this.gr && this.brk.control && this.brk.ac;
    this.er = er;
    const braking = this.sel === -1 && this.rev !== 0 && er && this.sw.campo && this.brk.campoGen && this.t - this.selT > 10 && !this.mot && !this.avCut; if (this.sel !== -1) this.avCut = false;
    if (this.eng === 'run') {
      let r = 275; if (er) r = this.sel === -1 ? (this.thr > .4 ? 435 : 275) : 275 + 80 * Math.max(0, this.thr - 1);
      /* Palanca de cremalleras: en la mano abre inyección por encima del regulador, y sin carga el motor sube deprisa; en cero, se para */
      const man = this.crem > .02 ? 275 + 560 * Math.min(1, this.crem) + 1400 * Math.max(0, this.crem - .93) : 0, hand = man > r; if (hand) r = man; this.rack = hand ? clamp((r - this.rpm) / 160, 0, 1) : Math.max(0, (this.rack || 0) - dt * 3);
      this.rpm += clamp(r - this.rpm, -62 * dt, (this.rpm < 270 ? 130 : hand ? 60 + 90 * this.rack : 48) * dt);
      if (this.rpm > 905 && !this.trpS) this.overspeed();
      this.cut = this.crem < -.9 ? (this.cut || 0) + dt : 0; if (this.cut > .25) { this.cut = 0; this.stopEngine('Cremalleras en inyección nula: motor diésel parado.'); }
      const hf = this.fault && this.fault.k === 'caliente', Tt = hf ? (this.thr <= 3 ? 68 : 118) : 62 + 20 * this.nEff / 8; this.temp += (Tt - this.temp) * dt / (hf ? 55 : this.temp < 55 ? 260 : this.temp > 84 ? 60 : 160);
    } else if (this.eng !== 'crank') { this.rpm = toward(this.rpm, 0, dt * 85); if (this.eng === 'stop' && this.rpm < 1) { this.eng = 'off'; this.primed = 0; } }

    /* Tracción */
    const pull = er && this.sw.campo && this.brk.campoGen && this.brk.modulos && this.sel === 1 && this.rev !== 0 && this.thr >= 1;
    const nT = pull ? Math.min(this.thr, (this.rpm - 275) / 80 + 1.25, this.temp > 95 ? 4 : 8) : 0, nm = this.mot ? 4 / 6 : 1;
    this.nEff = toward(this.nEff, nT, dt * (nT > this.nEff ? .55 : 2.2));
    let F = tractive(this.nEff, vk) * nm;
    const mu0 = this.mu0, mu = mu0 * (7.5 / (vk + 44) + .161) / .3315 * (this.sand > 0 ? 1.18 : 1), lim = mu * 110 * G * nm;
    if (F * this.adhCap > lim && this.slip <= 0) { this.slip = 1.1; this.sand = 6; this.adhCap = Math.max(.25, lim / F * .8); this.emit('slip'); }
    if (this.slip > 0) { this.slip -= dt; this.slipV = Math.min(12, this.slipV + dt * 9); } else { this.slipV = Math.max(0, this.slipV - dt * 9); this.adhCap = Math.min(1, this.adhCap + dt * .035); }
    this.adhCap = Math.min(this.adhCap, Math.max(.2, F > 1 ? lim * .985 / F + (this.slip > 0 ? 0 : .03) : 1));
    if (this.sand > 0) this.sand -= dt;
    F *= this.adhCap; this.F = F;
    const dT = braking ? clamp(this.thr / 8, 0.04, 1) : 0; this.dyn = toward(this.dyn, dT, dt * .35);
    this.Fd = dynBrake(vk) * this.dyn;
    const I = this.dyn > .01 ? -600 * this.dyn * clamp(vk / 12, 0, 1) : motorAmps(F / nm, vk); this.amps0 = (this.amps0 || 0) + (I - (this.amps0 || 0)) * Math.min(1, dt * 3); this.amps = this.mot === 2 ? 0 : this.amps0;

    /* Aire: depósito principal ~9 kg/cm², T.F.A. 5 kg/cm² */
    if (this.mr < 8) this.comp = true; if (this.mr > 9.3) { if (this.comp) this.emit('unload'); this.comp = false; }
    if (this.comp && this.eng === 'run') this.mr += 6.67 / 60 * .95 * this.rpm / 835 * dt;
    const srv = this.conm === 1 && this.brk.freno && lv && !this.auxilio, tf0 = this.tfa;
    if (!this.emer) {
      if (srv) {
        if (h.frenar) { if (this.eq > 4.7) this.eq = 4.65; this.eq = Math.max(3.2, this.eq - .38 * dt); }
        if (h.aflojar && this.eq < 5) this.eq = Math.min(5, this.eq + .45 * dt);
        if (h.rapido) this.eq = Math.min(5.05, this.eq + 1.3 * dt);
        if (h.sobrecarga) this.eq = Math.min(5.4, this.eq + .12 * dt); else if (this.eq > 5) this.eq = Math.max(5, this.eq - .006 * dt);
      } else if (this.auxilio) { if (h.dirAp) this.eq = Math.max(3, this.eq - .5 * dt); if (h.dirAf) this.eq = Math.min(5, this.eq + .5 * dt); }
      if (srv || this.auxilio) {
        const up = (this.o.tons ? .11 : .3) * (h.rapido ? 2 : 1);
        this.tfa = this.eq < this.tfa ? Math.max(this.eq, this.tfa - .55 * dt) : Math.min(this.eq, this.mr - .2, this.tfa + up * dt);
        if (this.tfa > tf0) this.mr -= (this.tfa - tf0) * (this.o.tons ? .9 : .22);
      }
    } else this.tfa = Math.max(0, this.tfa - 3.2 * dt), this.eq = Math.max(0, this.eq - 2 * dt);
    this.dTfa = (this.tfa - tf0) / dt;
    const bt = this.tfa > 4.72 ? 0 : Math.min(3.8, (5 - this.tfa) * 2.55);
    const bcA0 = this.bcA;
    this.bcA = toward(this.bcA, bt, dt * (bt > this.bcA ? 1.1 : .55)); this.tuberia(dt);
    const d0 = this.dir; if (!this.auxilio) { if (h.dirAp) this.dir = Math.min(3.5, this.dir + 1.5 * dt); if (h.dirAf) this.dir = Math.max(0, this.dir - 1.7 * dt); }
    this.dirRate = (this.dir - d0) / dt; this.bcRate = (this.bcA - bcA0) / dt;
    if (this.dir > d0) this.mr -= (this.dir - d0) * .06;
    this.bc = Math.max(this.bcA, this.dir);

    /* Hombre muerto: 30 s pisado como máximo, 2,5 s de aviso y urgencia */
    if (this.o.deadman && this.rev !== 0 && vk > 2 && !this.emer) {
      this.dm.t += dt;
      if (this.dm.st === 0 && this.dm.t > 30) { this.dm.st = 1; this.dm.t = 0; this.emit('hm'); }
      else if (this.dm.st === 1 && this.dm.t > 2.5) { this.dm.st = 2; this.sand = 5; this.trip('hm', 'Hombre muerto: frenado de urgencia.'); }
    } else if (!this.emer && this.dm.st) this.dm.st = 0;

    /* Control neumático */
    if (this.pcs && !this.emer && this.thr <= 0) { if (this.rev === 0) this.pcsArm = true; else if (this.pcsArm) { this.pcs = false; this.pcsArm = false; this.msg('Control neumático repuesto.'); } }

    /* Averías */
    this.faults(dt, braking);
    this.alarm = this.gr !== false || lv && this.temp > 95 || (this.aisl === 1 && this.sw.marcha && this.sw.bomba && lv && (this.eng !== 'run' || !this.brk.ac));

    /* ASFA analógico */
    const A = this.asfa; if (A.rebase > 0 && (A.rebase -= dt) <= 0) { A.rebase = 0; A.key = 1; this.emit('clack'); } if (A.lampT > 0 && (A.lampT -= dt) <= 0 && !A.trip) A.lamp = '';
    if (A.ack > 0 && !this.emer) { A.ack -= dt; if (A.ack <= 0) { A.ack = 0; this.asfaTrip('Sin reconocimiento en 3 s: ASFA frena de urgencia.'); } }

    /* Dinámica longitudinal */
    const T = this.o.tons, V = vk, len = 20 + this.o.wagons * 14;
    const grade = (LINE.gradeAt(this.s) * 110 + (T ? (LINE.gradeAt(this.s - len * .3) + LINE.gradeAt(this.s - len * .8)) / 2 * T : 0)) / 1000 * G;
    const res = (110 * 16 + 20 * V + .55 * V * V) / 1000 + T * (2 + V * V / 2400) / 100 + Math.abs(LINE.curvAt(this.s)) * 600 * G * this.mass / 1000 * 1 + this.cuna(Math.abs(this.v));   // [est]
    const kf = .62 + .38 * Math.exp(-V / 28), bL = Math.min(118 * this.bc / 3.8 * kf, mu * 110 * G) + 55 * this.mano, bT = T * .47 * this.bcT / 3.8 * kf * 1.15, brake = bL + bT;            // [est]
    this.fz = [grade, res, kf, bL, bT, lim]; const vA = this.v; let drive = F * this.rev - grade; const oppose = res + brake + this.Fd, m = this.mass * 1.07;
    if (Math.abs(this.v) < .02 && Math.abs(drive) <= res + (T ? T * .02 : 1) + brake) { this.a = 0; this.v = 0; }
    else { const dir = Math.abs(this.v) < .02 ? Math.sign(drive) : Math.sign(this.v), a = (drive - dir * oppose) / m; const v1 = this.v + a * dt; this.a = a; this.v = (this.v !== 0 && Math.sign(v1) !== Math.sign(this.v)) ? 0 : v1; }
    this.energia(dt, (vA + this.v) / 2, grade, res, brake, braking);
    const s0 = this.s; this.s = clamp(this.s + this.v * dt, 40, LINE.length - 200); if (this.s === 40 || this.s === LINE.length - 200) this.v = 0;
    this.balises(s0, this.s); this.paso(dt);

    /* Señal que abre, exceso de velocidad y llegada */
    for (const g of this.signals) if (g.opens && g.a === 'R' && g.s - this.s < 450 && g.s > this.s) { if (vk < 25) this.openT += dt; if (this.openT > 14) { g.a = 'V'; this.msg('La señal de entrada ha abierto: vía libre.'); this.emit('sig'); } }
    this.stats.max = Math.max(this.stats.max, vk);
    if (vk > Math.min(LINE.limitAt(this.s), this.vred) + 4) this.stats.over += dt;
    if (vk > 119.7 && !this.over) { this.over = 1; this.msg('Velocidad máxima de la relación 61:16 superada (119,7 km/h).', 1); } else if (vk < 115) this.over = 0;
    if (!this.done && this.v === 0 && this.s > LINE.stopB - 210 && this.s < LINE.stopB + 129) { this.done = { err: this.s - LINE.stopB }; this.emit('done'); }
  }
  /* Tubería del freno: cadena de tramos con resistencia y capacidad. La orden sale de la cabeza y llega a la cola con retraso.
     Cada vagón tiene su distribuidor y su cilindro; bcT es la media, que es lo que frena */
  tuberia(dt) {
    const p = this.pw, c = this.cw, n = c.length, k = Math.min(.5, dt / TAU), pc = x => x > 4.72 ? 0 : Math.min(3.8, (5 - x) * 2.55), cil = (y, b) => y + (b - y) * dt / (b > y ? (this.emer ? 4 : 7) : 11);
    p[0] = this.tfa; if (!n) { this.bcT = cil(this.bcT, pc(this.tfa)); return; }
    let a = p[0], m = 0; for (let i = 1; i <= n; i++) { const q = p[i], d = i < n ? p[i + 1] : q; p[i] = q + k * (a - 2 * q + d); a = q; m += c[i - 1] = i === 1 && this.vg ? this.vagon1(dt, p[1], c[0]) : cil(c[i - 1], pc(p[i])); }
    this.bcT = m / n;
  }
  /* Distribuidor del primer vagón: compara el depósito de control con la tubería. Aislado, la tubería no cuenta y frena hasta que se vacía el depósito [est] */
  vagon1(dt, p, y) {
    const G = this.vg, V = Math.abs(this.v), tira = this.hold.cadena && V < .1; if (tira && !G.t0) { G.tir++; this.emit('cadena'); } G.t0 = tira;
    if (tira) G.cd = Math.max(0, G.cd - dt * 1.25); else if (!G.iso && G.cd < p) G.cd += (p - G.cd) * Math.min(1, dt / 1.5);
    const d = G.iso ? G.cd : G.cd - p; let b = d < .28 ? 0 : Math.min(3.8, d * 2.55); if (!G.iso) { if (tira && d < .28) G.lat = 0; else if (G.mal && b > 1) G.lat = 1; if (G.lat) b = Math.max(b, 3.4); }
    const y1 = y + (b - y) * dt / (b > y ? (this.emer ? 4 : G.iso ? 2.5 : 7) : tira || d < .28 && (G.iso || G.cd < 4.6) ? 1.6 : 11); G.sop = Math.max(0, y - y1) / dt + (tira && G.cd > .05 ? .5 : 0);
    const kf = .62 + .38 * Math.exp(-V * 3.6 / 28), P = this.o.tons * .47 * 1.15 / this.cw.length * y1 / 3.8 * kf * V; G.P = P; G.T += (P / 190 - (G.T - 20) / (V > 1 ? 300 : 800)) * dt; G.Tm = Math.max(G.Tm || 20, G.T);
    const Q = G.test; if (Q) { if (Q.f || Q.t + dt < Q.a || (G.iso || G.cd > 4.9) && this.pw[this.cw.length] > 4.85) Q.t += dt; const f = Q.t < Q.a ? 5 : Q.t < Q.a + 9 ? 4.1 : 5; this.eq += clamp(f - this.eq, -.5 * dt, .5 * dt); if (Q.f === 0 && Q.t >= Q.a) { Q.f = 1; this.msg('Prueba: tu ayudante frena desde la cabina.'); } if (Q.f === 1 && Q.t >= Q.a + 9) { Q.f = 2; Q.c = y1; this.msg('Prueba: ahora afloja. Mira las zapatas.'); } if (Q.f && Q.f < 3) Q.x = Math.max(Q.x || 0, y1);
      if (Q.t > Q.a + 26) { G.test = null; G.n++; const bien = y1 < .4; G.ok = bien && (G.iso ? Q.x < .4 : !G.mal) ? 1 : 0; G.res = bien ? 1 : 0; this.msg(G.iso ? bien ? 'Prueba correcta: este vagón no frena y los otros ' + (this.cw.length - 1) + ' frenan y aflojan.' : 'El vagón sigue apretado.' : bien ? 'Prueba correcta: el vagón frena y afloja.' : 'Las zapatas no han soltado: el freno se ha vuelto a agarrar.', !bien); } }
    return y1;
  }
  inmovil() { return Math.abs(this.v) < .05 && this.rev === 0 && this.mano > .5; }
  llaveVagon() { const G = this.vg; if (!G || Math.abs(this.v) > .1 || G.test) return; G.iso ^= 1; G.ok = 0; this.emit('lever'); }
  pruebaFreno() { const G = this.vg; if (!G || G.test || Math.abs(this.v) > .1) return; if (this.emer) { this.msg('Antes de la prueba, repón en la cabina el frenado de urgencia.', 1); return; } if (!this.inmovil()) { this.msg('Antes de soltar el freno del tren, inmoviliza la locomotora con el freno de mano.', 1); return; } G.test = { t: 0, f: 0, a: 3 }; this.msg('Pides por radio la prueba de freno. Primero se carga la tubería.'); }
  mirarRueda() { const G = this.vg; if (!G) return; const T = Math.round(G.T / 5) * 5; if (this.cw[0] > .4) { this.msg('Zapatas pegadas a la rueda. Llanta a unos ' + T + ' °C.', 1); return; } G.insp = 1; this.msg('Llanta a unos ' + T + ' °C. ' + ((G.Tm || 20) > 320 ? 'Está azulada por el calor: sin planos ni grietas, pero hay que avisar para que la revisen.' : 'Sin planos, grietas ni aportes de metal: puede seguir.'), (G.Tm || 20) > 320); }
  get vred() { return this.vg && this.vg.iso ? 80 : 999; }
  ayudaVagon() {
    const G = this.vg, c = this.cw[0], V = this.vk, T = Math.round(G.T / 10) * 10;
    if (this.emer && V > 1) return ['Frenado de urgencia. Espera a que el tren pare.', 'conducir'];
    if (V > 1) { if (!G.visto) return ['El tren tira mal: pide más potencia que antes para ir igual. Mira el retrovisor.', 'retrovisor']; if (!G.afl) return this.eq > 4.6 && !G.dip ? ['Sale humo del primer vagón: freno agarrado. Prueba a soltarlo desde aquí: mantén FRENAR hasta 4,5.', 'freno'] : ['Ahora mantén AFLOJAR hasta 5, a ver si suelta.', 'freno']; return this.thr > 0 ? ['No suelta. Hay que parar: quita tracción.', 'combinador'] : ['No suelta. Detén el tren con el freno automático, sin urgencia.', 'freno']; }
    if (this.emer) return this.emer === 'asfa' ? ['El ASFA ha frenado de urgencia: reconoce la alarma y pulsa REARME ASFA.', 'asfa'] : this.emer === 'urg' ? ['Repón la seta de URGENCIA.', 'freno'] : ['Repón el frenado de urgencia: pisa el hombre muerto o cierra la válvula de socorro.', 'conducir'];
    if (!G.fuera && !(G.ok && G.insp)) { if (this.thr > 0) return ['Acelerador en RALENTÍ.', 'combinador']; if (this.sel) return ['Selectora en OFF.', 'combinador']; if (this.rev) return ['Inversor en NEUTRO.', 'combinador']; if (this.dir < 2.5 && !this.auxilio) return ['Aprieta el freno directo de la locomotora.', 'freno']; if (this.mano < .5) return ['Aprieta el freno de mano.', 'mano']; return ['Tren inmovilizado. Avisas por radio al responsable de circulación. Baja al primer vagón.', G.tir ? 'mandos' : 'bogie']; }
    if (G.test) return [G.test.f === 0 ? 'Prueba de freno: la tubería se está cargando.' : G.test.f === 1 ? 'El ayudante frena: ' + (G.iso ? 'este vagón no debe moverse.' : 'las zapatas se acercan a la rueda.') : 'El ayudante afloja: mira si las zapatas se separan.', 'rueda'];
    if (!G.iso) { if (G.n) return ['Se ha vuelto a agarrar: el distribuidor está averiado. Gira la llave a AISLADO.', 'mandos']; return c > .4 ? ['Zapatas apretadas y rueda a unos ' + T + ' °C. Mantén pulsada la CADENILLA para aflojar a mano.', G.fuera > 2.5 || G.tir ? 'mandos' : 'bogie'] : ['Ha soltado. ¿Aguantará? Pide una PRUEBA DE FRENO y mira las zapatas.', 'rueda']; }
    if (G.cd > .25 || c > .4) return ['Charmilles: al aislarlo se aprieta a fondo. Mantén la CADENILLA hasta vaciar el depósito de control.', 'mandos'];
    if (!G.ok) return ['Aislado y suelto. Pide otra PRUEBA DE FRENO: este vagón no debe frenar y los demás sí.', 'rueda']; return ['Prueba correcta. Mira la rueda, por si el calor la ha dañado.', 'rueda'];
  }
  /* Contabilidad de potencia, gasóleo y energía. No influye en la marcha */
  energia(dt, v, grade, res, brake, braking) {
    const P = this.pot, u = Math.abs(v), run = this.eng === 'run', w = this.rpm / 835, I = this.F > .5 ? Math.abs(this.amps0 || 0) : 0, nm = this.mot ? 4 : 6;
    P.rueda = this.F * u; P.joule = nm * GAS.R * I * I / 1000; P.I = this.dyn > .01 ? Math.abs(this.amps0 || 0) : I; P.V = I > 5 ? (P.rueda + P.joule) / (nm / 2 * I) * 1000 : 0;
    P.gen = P.rueda + P.joule > 0 ? (P.rueda + P.joule) / GAS.ng : braking ? 25 * this.dyn : 0; P.aux = run ? 79 * w * w * w + (this.comp ? 35 * w : 0) : 0; P.freno = run ? P.gen + P.aux : 0;
    const kg = run ? GAS.b * (P.freno + GAS.Pr * Math.pow(w, 1.5)) : 0; P.gas = kg * GAS.pci / 3.6; this.lh = kg / GAS.rho; this.litros += this.lh * dt / 3600; P.dyn = this.Fd * u; P.aire = brake * u; P.res = res * u;
    if (!this.vj) { if (u < .03) return; this.vj = { t: 0, L: 0, m: 0, trac: 0, dyn: 0, aire: 0, res: 0, alt: 0, cin: 0, gen: 0 }; }
    const J = this.vj, h = dt / 3600; if (this.done) return; J.t += dt; J.L += this.lh * h; J.m += u * dt; J.trac += this.F * this.rev * v * h; J.dyn += P.dyn * h; J.aire += P.aire * h; J.res += P.res * h; J.alt += grade * v * h; J.gen += P.gen * h; J.cin = .5 * this.mass * 1.07 * this.v * this.v / 3600;
  }
  /* Paso a nivel del km 9,5. Aviso a 1.750 m: 7 s de luces y campana, 8 s de bajada. Abre al pasar la cola */
  paso(dt) {
    const P = LINE.paso, cola = this.s - 20 - this.o.wagons * 14, on = this.s > P - 1750 && cola < P + 12; if (!this.pn) this.pn = { on, t: 99, k: on ? 1 : 0 }; const Q = this.pn;
    if (on !== Q.on) { Q.on = on; Q.t = 0; } Q.t += dt; Q.k = clamp(Q.k + (on ? Q.t > 7 ? dt / 8 : 0 : -dt / 7), 0, 1);
    /* Obstáculo en la vía: choque por conservación de la cantidad de movimiento, con restitución e */
    const O = this.obst; if (O && !O.hit && O.en && this.s + 1.9 >= O.s && this.v > 0) { const M = this.mass * 1000, m = O.m, e = .15; O.hit = this.t; O.vh = this.vk; O.vt = this.v; this.v -= (1 + e) * m / (M + m) * this.v; this.msg('Choque con la furgoneta a ' + Math.round(O.vh) + ' km/h.', 1); this.emit('choque', O.vh); if (O.vh > 25 && !this.emer) { this.urg = 1; this.trip('urg', 'El golpe ha roto la tubería de freno: el tren frena de urgencia.'); } }
  }
  asfaTrip(m) { this.asfa.trip = true; this.asfa.al = false; this.asfa.ack = 0; this.asfa.lamp = 'R'; this.trip('asfa', m); }
  balises(a, b) {
    if (b <= a) return; const A = this.asfa; if (!this.lowV || !A.key) return;
    for (const g of this.signals) for (const [x, prev] of [[g.s - 300, 1], [g.s - 3, 0]]) if (a < x && b >= x) {
      if (g.a === 'V') { A.lamp = 'V'; A.lampT = 4; A.last = 'L3'; this.emit('asfaL3'); }
      else if (g.a === 'A') { A.lamp = 'A'; A.lampT = 10; A.last = 'L1'; A.ack = 3; this.emit('asfaL1'); }
      else if (prev) { A.last = 'L7'; if (this.vk > 60) this.asfaTrip('Baliza previa L7 a más de 60 km/h: ASFA frena de urgencia.'); else { A.lamp = 'R'; A.lampT = 10; this.emit('asfaL7'); } }
      else { A.last = 'L8'; if (A.rebase > 0) { A.lamp = 'R'; A.lampT = 10; this.emit('asfaL7'); } else this.asfaTrip('Señal en parada rebasada: ASFA frena de urgencia.'); }
    }
  }
  nextSignal() { for (const g of this.signals) if (g.s > this.s) return { d: g.s - this.s, name: ASPECT[g.a], a: g.a }; return null; }
  lamps() {
    const p = this.hold.prueba && this.lowV, l = this.lowV, bl = this.t % .5 < .25;
    return { neum: p || l && this.pcs, avfreno: p || l && this.fault && this.fault.k === 'avfreno' && bl, engmotor: p || l && this.eng !== 'run' && this.eng !== 'crank' && this.aisl === 1 && this.sw.marcha, caliente: p || l && this.temp > 95, tierra: p || l && this.gr !== false, hm: p || l && this.dm.st > 0, patin: p || l && this.slip > 0 && bl, ca: p || l && this.aisl === 1 && this.sw.marcha && (this.eng !== 'run' || !this.brk.ac), engcomp: p, sobre: p || l && this.eq > 5.06 };
  }
}
const API = { Sim, LINE, GAS, TAU, F0, P0, EF, teNotch, tractive, dynBrake, toward, motorAmps, clamp };
if (typeof module !== 'undefined') module.exports = API; else root.S319 = API;
})(typeof self !== 'undefined' ? self : this);
