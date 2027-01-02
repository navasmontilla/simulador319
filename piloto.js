/* Piloto automático: conduce, vigila y resuelve averías con los mismos mandos y enclavamientos que el usuario, y cuenta lo que hace.
   No toca la física: solo lee lo que un maquinista vería y acciona palancas, una cada vez.
   ui = { ver(vista, s), listo(), decir(texto, grave), mano(id) } */
(function (root) {
'use strict';
const { LINE, tractive, dynBrake, clamp } = root.S319 || (typeof require !== 'undefined' ? require('./sim.js') : {});
const km = d => d >= 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(50, Math.round(d / 50) * 50) + ' m';
const TRAMO = [[900, 'Empieza la rampa: 8 milésimas, es decir, 8 m de subida por kilómetro. Hará falta más potencia.'], [2600, 'La rampa se endurece a 13 milésimas, lo más duro de la línea. A baja velocidad manda la adherencia; a alta, la potencia del diésel.'], [4200, 'Coronada la rampa. El tren pesa a favor: menos acelerador.'], [5600, 'Pendiente de 12 milésimas. Aquí el trabajo es sujetar el tren, no moverlo.'], [9400, 'Otra subida, suave: 6 milésimas.'], [11200, 'Último tramo, en ligera bajada hacia Las Heras.']];
class Piloto {
  constructor(S, ui) { this.S = S; this.ui = ui; this.t = 0; this.tMano = 0; this.tEq = 0; this.id = ''; this.tId = 0; this.hecho = false; this.reg = 'nada'; this.tReg = 0; this.r = 0; this.finR = -1; this.cola = []; this.dicho = {}; this.tramo = TRAMO.findIndex(q => q[0] > S.s); if (this.tramo < 0 || LINE.real) this.tramo = 99; this.dynMax = 8; this.arr = 0; this.pide = 0; this.F0 = null; this.ack = 0; this.L1 = null; this.fin = 0; this.lim = LINE.limitAt(S.s); }
  /* ---------- Explicaciones: una cada vez, con tiempo para leerlas ---------- */
  /* Los textos duran tiempo real (this.r), aunque el viaje vaya a ×2 o ×4. o.hasta = último punto de la vía donde el texto aún es cierto */
  di(t, o = {}) { if (o.una) { if (this.dicho[o.una]) return; this.dicho[o.una] = 1; } if (o.ya) { this.cola = this.cola.filter(q => q.o.hasta); this.pon(t, o); return; } const n = this.cola.filter(q => !q.o.hasta); if (!o.hasta && n.length > 2) this.cola.splice(this.cola.indexOf(n[0]), 1); const q = { t, o, h: this.r }, i = o.hasta ? this.cola.findIndex(c => !c.o.hasta || c.o.hasta > o.hasta) : -1; i < 0 ? this.cola.push(q) : this.cola.splice(i, 0, q); }
  lee(t) { return clamp(t.length / 16, 3.2, 10); }
  pon(t, o) { if (typeof t === 'function') t = t(); this.txt = t; this.oAct = o; this.finR = this.r + this.lee(t); this.ui.decir(t, o.mal); if (o.ver) this.ui.ver(o.ver, o.s || 5); if (o.p && this.ui.panel) this.ui.panel(o.p); }
  /* Próximo aviso del recorrido que aún no ha tocado */
  luego() { const s = this.S.s; for (const a of LINE.avisos || []) if (!this.dicho['r' + a[0]] && a[1] > s) return Math.max(0, a[0] - s); return 1e9; }
  habla() {
    const s = this.S.s; this.cola = this.cola.filter(q => q.o.hasta ? s < q.o.hasta : this.r - q.h < 25); if (this.r < this.finR) return;
    const q = this.cola[0]; if (q && (q.o.hasta || this.luego() / Math.max(2, this.S.v) > this.lee(q.t) * .9)) { this.cola.shift(); this.pon(q.t, q.o); return; }
    /* Un texto de un sitio que ya quedó atrás no se deja puesto */
    if (this.oAct && this.oAct.hasta && s > this.oAct.hasta + 120) { const h = (LINE.hitos || []).find(q => q[0] > s); this.oAct = null; this.txt = ''; this.ui.decir(h ? 'Siguiente: ' + h[1] + '.' : 'Sigue la marcha hacia ' + LINE.destino + '.'); }
  }
  /* Ritmo que cabe: el pedido, o el mayor que deje leer cada texto antes de pasar de largo */
  ritmo(k) {
    const s = this.S.s, v = Math.max(.5, this.S.v); let ac = Math.max(0, this.finR - this.r), m = k; const lim = (d, t) => { if (t > .05) m = Math.min(m, Math.max(0, d) / v / t); };
    if (this.oAct && this.oAct.hasta && ac) lim(this.oAct.hasta + 80 - s, ac); const L = this.luego(); if (ac && L < 1e9) lim(L + 15, ac);
    for (const q of this.cola) if (q.o.hasta) { lim(q.o.hasta - 20 - s, ac); ac += this.lee(typeof q.t === 'function' ? q.t() : q.t); lim(q.o.hasta + 80 - s, ac); }
    m = clamp(m, 1, k); this.kr = this.kr === undefined ? m : m < this.kr ? m : Math.min(m, this.kr + .06); return this.kr;
  }
  /* ---------- Velocidad objetivo: la menor de las curvas de frenado hacia cada restricción ---------- */
  objetivo() {
    const S = this.S, s = S.s, b = .20; let v = Math.min(LINE.limitAt(s) - 4, S.o.tope || 999, S.vred - 4), por = 'lim', dist = 1e9, vF = v; const cap = (d, vc, k, a = b) => { const x = Math.sqrt(vc * vc + 2 * a * 12.96 * Math.max(0, d)); if (x < v) { v = x; por = k; dist = d; vF = vc; } };
    for (const [x, l] of LINE.limits) if (x > s) cap(x - s - 40, l - 4, 'lim'); 
    for (const g of S.signals) if (g.s > s && g.a === 'R' && !(g.s > 14000)) { cap(g.s - 300 - s - 60, 45, 'senal'); cap(g.s - 420 - s, 20, 'senal', .16); cap(g.s - 70 - s, 0, 'senal', .16); }
    if (S.obst && S.obst.en && !S.obst.hit && S.obst.s - s < 620) cap(S.obst.s - s - 27, 0, 'senal', .22);
    cap(LINE.stopB - 3 - s, 0, 'fin', s > LINE.stopB - 290 ? .17 : .16); return { v, por, dist, vF };
  }
  /* El mayor punto que admite la adherencia: el amperímetro y la experiencia dicen lo mismo a un maquinista */
  agarra(n, v, nm) {
    if (v > 14 || this.S.a > .015) this.tLen = this.t; const l = (this.S.fz || [0, 0, 1, 0, 0, 1e9])[5] * (this.t - (this.tLen || 0) > 6 ? 1.4 : .96);   // si no avanza, arriesga un punto más y deja trabajar a los areneros
     while (n > 1 && tractive(n, v) * nm > l) n--; return n;
  }
  /* ---------- Una sola mano: cada gesto espera al anterior ---------- */
  puede(d) { return this.t - this.tMano > d; }
  usa(id) { this.tMano = this.t; this.ui.mano && this.ui.mano(id); }
  aThr(n, d = .75) { const S = this.S; if (S.thr === n) return true; if (!this.puede(d)) return false; const dyn = S.sel === -1, k = dyn ? .5 : 1; S.setThr(clamp(S.thr + clamp(n - S.thr, -k, k), 0, 8)); this.usa('thr'); return S.thr === n; }
  aSel(x) { const S = this.S; if (S.sel === x) return true; if (S.thr > 0) { this.aThr(0, .4); return false; } if (!this.puede(.8)) return false; if (S.rev === 0 && x === -1) return false; S.setSel(S.sel === 0 || x === 0 ? x : 0); this.usa('sel'); return S.sel === x; }
  aEq(q) { const S = this.S, h = S.hold; h.frenar = h.aflojar = 0; if (S.auxilio) { h.dirAp = h.dirAf = 0; q = Math.max(3, q); if (S.eq > q + .04) h.dirAp = 1; else if (S.eq < q - .04) h.dirAf = 1; return; } if (q >= 4.99) { if (S.eq < 4.995) h.aflojar = 1; } else if (S.eq > q + .04) h.frenar = 1; else if (S.eq < q - .10) h.aflojar = 1; }
  aDir(x) { const S = this.S, h = S.hold; if (S.auxilio) return; h.dirAp = S.dir < x - .15 ? 1 : 0; h.dirAf = S.dir > x + .15 ? 1 : 0; if (x === 0 && S.dir > 0) h.dirAf = 1; }
  /* ---------- Lo que falta por hacer, por orden de urgencia: { id, v, t, f | h, mal } ---------- */
  pendiente() {
    const S = this.S, F = S.fault, P = (id, v, t, f, o) => Object.assign({ id, v, t, f }, o || {}), rep = () => S.t - S.gr < 10.3 ? P('gr0', 'pupitre', 'Relé de tierra: se enciende la luz y cae la potencia. Detecta una fuga de corriente a masa. El manual manda esperar 10 segundos.', null, { mal: 1, sinPot: 1 }) : P('gr1', 'pupitre', 'Pasados los 10 segundos, se pulsa REPOSICIÓN RELÉ DE TIERRA.', () => S.resetGround(), { mal: 1, sinPot: 1, mano: 'reposicion' });
    /* Frenado de urgencia heredado */
    if (S.emer) {
      if (S.vk > 4.5) return P('em0', 'conducir', 'Frenado de urgencia: el tren va a detenerse. Hasta entonces no hay nada que hacer.', null, { mal: 1, sinPot: 1 });
      if (S.emer === 'asfa') return S.asfa.al ? P('em2', 'asfa', 'Tren casi parado: se pulsa REARME ASFA.', () => S.asfaRearm(), { sinPot: 1, mano: 'asfarearm' }) : P('em1', 'asfa', 'Se reconoce la alarma del ASFA.', () => S.asfaAlarm(), { sinPot: 1, mano: 'asfaalarm' });
      if (S.emer === 'urg') return P('em3', 'freno', 'Se repone la seta de urgencia.', () => S.toggleUrg(), { sinPot: 1, mano: 'urg' }); if (S.emer === 'soc') return P('em4', 'ayudante', 'Se cierra la válvula de socorro.', () => S.toggleSocorro(), { sinPot: 1, mano: 'socorro' }); return P('em5', 'conducir', 'Se pisa el pedal de hombre muerto para reponerlo.', () => S.deadman(), { sinPot: 1 });
    }
    if (F && F.k === 'caliente') { if (S.temp > 95.2) this.cal = F; if (this.cal !== F) return null; return P('cal', 'pupitre', 'MOTOR CALIENTE: el agua pasa de 95 °C porque un ventilador del radiador no entra. Se baja al punto 3 o menos para que enfríe. Si llegara a 104 °C, el motor se pararía.', null, { mal: 1, maxN: 3 }); }
    if (F && F.k === 'vagon') {
      const G = S.vg, c = S.cw[0], o = { mal: 1, para: 1 }; if (S.vk > .3) { if (!G.visto) { if (this.t - (this.tF || 0) < 7) return null; return P('v0', 'retrovisor', 'El tren pierde velocidad con la misma potencia y no hay ninguna luz encendida. Un vistazo al retrovisor: sale humo del primer vagón. Lleva el freno agarrado.', () => { G.visto = 1; }, { mal: 1 }); }
        if (!G.afl) return G.dip ? P('v2', 'freno', 'Se afloja otra vez hasta 5 kg/cm².', null, { mal: 1, eq: 5 }) : P('v1', 'freno', 'Primero se intenta desde la cabina: un frenado ligero y volver a aflojar, por si el distribuidor suelta.', null, { mal: 1, eq: 4.4 }); return P('v3', 'conducir', 'Sigue frenado. Arrastra unos ' + Math.round(S.o.tons * .47 * 1.15 / S.cw.length * .6 / 5) * 5 + ' kilonewtons y la rueda se calienta, así que hay que parar con freno de servicio y bajar a verlo.', null, o); }
      if (!G.fuera) { if (S.thr > 0) return P('v4', 'combinador', 'Acelerador a ralentí.', () => S.setThr(0), { ...o, mano: 'thr' }); if (S.sel) return P('v5', 'combinador', 'Selectora en OFF.', () => S.setSel(0), { ...o, mano: 'sel' }); if (S.rev) return P('v6', 'combinador', 'Inversor en NEUTRO.', () => S.setRev(0), { ...o, mano: 'rev' }); if (!S.mano) return P('v7', 'mano', 'Freno de mano apretado: con gente entre los vagones, el tren no puede moverse. Se avisa por radio al responsable de circulación.', () => S.toggleMano(), { ...o, mano: 'mano' }); }
      if (G.test) return P('vt' + G.n + G.test.f, 'rueda', ['Desde la cabina, el ayudante carga la tubería para la prueba.', G.iso ? 'Frena: los demás vagones aprietan y este no se mueve, porque está aislado.' : 'Frena: las zapatas se acercan a la rueda.', G.iso ? 'Afloja: todo suelto.' : 'Afloja, pero las zapatas no se separan.'][G.test.f], null, o);
      if (!G.iso) { if (c > .4 && !G.n) return !G.vis ? P('v8', 'bogie', 'Primer vagón. Las zapatas aprietan las ruedas aunque la tubería mande aflojar, y sale humo.', () => { G.vis = 1; }, o) : P('v9', 'mandos', 'Se tira de la cadenilla: vacía el depósito de control y el cilindro suelta su aire.', null, { ...o, h: 'cadena' }); return G.n ? P('v11', 'mandos', 'Se ha vuelto a agarrar: el distribuidor está averiado. Llave de aislamiento, de vertical a horizontal: AISLADO.', () => S.llaveVagon(), { ...o, mano: 'llave' }) : P('v10', 'rueda', 'Zapatas sueltas. Falta saber si aguanta: se pide una prueba de freno.', () => S.pruebaFreno(), o); }
      if (G.cd > .2 || c > .4) return P('v12', 'mandos', 'Es un distribuidor Charmilles: al aislarlo aprieta a fondo. Hay que tirar de la cadenilla hasta vaciar del todo el depósito de control.', null, { ...o, h: 'cadena' });
      return !G.ok ? P('v13', 'rueda', 'Aislado y suelto. Segunda prueba de freno.', () => S.pruebaFreno(), o) : P('v14', 'rueda', 'Se revisa la rueda: sin planos ni grietas. Con un vagón menos frenando, se seguirá a 80 km/h como máximo.', () => S.mirarRueda(), o);
    }
    if (F && F.k === 'avfreno') return P('avf', 'combinador', 'AVISO FRENO parpadea: demasiada corriente en el freno dinámico. Se retrocede la palanca al punto 3 y el resto lo pondrá el freno de aire.', null, { mal: 1, maxD: 2.5 });
    /* Diésel parado */
    if (S.eng !== 'run') {
      const q = { agua: 'ha actuado el detector de bajo nivel de agua, que protege al motor de quemarse', aceite: 'ha caído la presión del aceite de engrase, y sin aceite los cojinetes se gripan', sobre: 'ha saltado el dispositivo de sobrevelocidad' }[F && F.k] || 'se ha quedado sin combustible';
      if (S.vk > .3) return P('p0', 'conducir', 'El diésel se ha parado: ' + q + '. Sin motor no hay tracción ni compresor, así que se detiene el tren con el freno de aire.', null, { mal: 1, para: 1 });
      const o = { mal: 1, para: 1 }; if (S.thr > 0) return P('p1', 'combinador', 'Acelerador a ralentí.', () => S.setThr(0), { ...o, mano: 'thr' }); if (S.sel) return P('p2', 'combinador', 'Selectora en OFF.', () => S.setSel(0), { ...o, mano: 'sel' }); if (S.rev) return P('p3', 'combinador', 'Inversor en NEUTRO: nadie moverá el tren mientras se trabaja en el motor.', () => S.setRev(0), { ...o, mano: 'rev' });
      for (const k in S.brk) if (!S.brk[k] && k !== 'freno') return P('b' + k, 'armario', 'Un disyuntor está en OFF: se rearma.', () => S.toggleBrk(k), { ...o, mano: 'brk:' + k }); if (!S.bat) return P('bat', 'armario', 'Se cierra el seccionador de batería.', () => S.toggleBat(), { ...o, mano: 'bat' }); if (!S.sw.bomba) return P('bom', 'pupitre', 'Se conecta la bomba de combustible.', () => S.toggle('bomba'), { ...o, mano: 'sw:bomba' });
      if (S.aisl) return P('p4', 'armario', 'En el armario, aislamiento en ARRANQUE-AISLAMIENTO: el generador queda desconectado y se permite arrancar.', () => { S.aisl = 0; S.emit('clack'); }, { ...o, mano: 'aisl' });
      if (S.trpA) return P('p5', 'rearme', 'Junto al motor. El botón rojo del detector de bajo nivel de agua ha saltado hacia fuera: se oprime para rearmarlo.', () => S.rearm('trpA'), { ...o, mano: 'rAgua' });
      if (S.trpO) return P('p6', 'aceite', 'El botón BAJA PRESIÓN DE ACEITE del regulador ha saltado: se oprime para rearmarlo.', () => S.rearm('trpO'), { ...o, mano: 'rAceite' });
      if (S.trpS) return P('p7', 'sobre', 'La palanca de sobrevelocidad está caída: se vuelve a armar.', () => S.rearm('trpS'), { ...o, mano: 'rSobre' });
      if (S.eng === 'stop') return P('p8', 'mando', 'El motor termina de pararse.', null, o);
      if (S.primed < 1) return P('p9', 'mando', 'CEBADO: la bomba eléctrica llena los inyectores hasta que el cristal de retorno queda sin burbujas.', null, { ...o, h: 'cebar' });
      return P('p10', 'mando', 'ARRANQUE MOTOR: los motores eléctricos giran el diésel hasta que prende. Como mucho, 15 segundos.', null, { ...o, h: 'arrancar' });
    }
    if (F && F.k === 'disy' && !S.brk[F.b]) { const n = { ac: 'CONTROL A.C.', modulos: 'CONTROL MÓDULOS', campoGen: 'CAMPO GENERADOR', control: 'CONTROL' }[F.b], e = { ac: 'sin él, el diésel cae a ralentí y no hay excitación', modulos: 'sin él, la electrónica no excita el generador', campoGen: 'sin él, el generador no da corriente a los motores', control: 'sin él, se corta el combustible y el diésel se para en segundos' }[F.b]; return this.t - (this.tF || 0) < 1.2 ? P('d0', 'armario', 'Se ha ido la tracción sin que haya luz de relé de tierra: suele ser un disyuntor. Al armario.', null, { mal: 1, sinPot: 1 }) : P('d1', 'armario', 'El que está en OFF es ' + n + ': ' + e + '. Se rearma.', () => S.toggleBrk(F.b), { mal: 1, sinPot: 1, mano: 'brk:' + F.b }); }
    if (F && F.k === 'freno') { if (F.n < 1) return P('f0', 'armario', 'El freno automático no responde: ha saltado el disyuntor FRENO. Se rearma una vez, por si fue un disparo aislado.', () => { S.brk.freno = true; S.emit('clack'); }, { mal: 1, mano: 'brk:freno' }); if (S.brk.freno) return P('f1', 'armario', 'Se observa si aguanta.', null, { mal: 1 }); return P('f2', 'auxilio', 'Vuelve a saltar: el panel de freno está averiado. No se insiste. Llave roja a AUXILIO, y la palanca del freno directo frenará locomotora y tren.', () => { S.auxilio = 1; S.emit('clack'); }, { mal: 1, mano: 'auxilio' }); }
    if (F && F.k === 'motor') {
      if (F.n < 2) return S.gr !== false ? rep() : null; const N = ['', '1 y 4', '2 y 5', '3 y 6'][F.p], o = { mal: 1, sinPot: 1 };
      if (S.mot !== F.p) { if (S.aisl) return S.thr > 0 ? P('m0', 'combinador', 'El relé de tierra vuelve a actuar: la avería es permanente. El motor de tracción ' + F.m + ' tiene una derivación a masa. Acelerador a ralentí.', null, o) : P('m1', 'armario', 'Avería en el motor de tracción ' + F.m + '. Para anularlo hay que pasar antes el aislamiento a ARRANQUE-AISLAMIENTO.', () => { S.aisl = 0; S.emit('clack'); }, { ...o, mano: 'aisl' }); return P('m2' + S.mot, 'armario', 'SELECTOR MOTORES hasta ' + N + ' FUERA. Los motores se anulan por parejas, una de cada bogie, para no desequilibrar la locomotora.', () => S.setMot(), { ...o, mano: 'mot', d: S.mot ? .7 : 0 }); }
      if (!S.aisl) return P('m3', 'armario', 'Pareja ' + N + ' fuera de servicio. Aislamiento otra vez en MARCHA.', () => { S.aisl = 1; S.emit('clack'); }, { ...o, mano: 'aisl' }); if (S.gr !== false) return rep();
    }
    if (S.gr !== false) return rep();
    /* Preparación y comprobaciones */
    for (const k in S.brk) if (!S.brk[k] && !(k === 'freno' && S.auxilio)) return P('b' + k, 'armario', 'Un disyuntor está en OFF: se rearma.', () => S.toggleBrk(k), { mano: 'brk:' + k }); if (!S.bat) return P('bat', 'armario', 'Se cierra el seccionador de batería.', () => S.toggleBat(), { mano: 'bat' });
    if (!S.aisl) return P('ais', 'armario', 'Motor en marcha. Aislamiento en MARCHA: la locomotora puede volver a traccionar.', () => { S.aisl = 1; S.emit('clack'); }, { sinPot: 1, mano: 'aisl' });
    if (S.mano) return P('man', 'mano', 'Se suelta el freno de mano.', () => S.toggleMano(), { mano: 'mano' }); if (S.conm !== 1 && !S.auxilio) return P('con', 'freno', 'Conmutador de freno en SERVICIO: la palanca manda en la tubería del tren.', () => { S.conm = 1; S.emit('clack'); }, { mano: 'conm' });
    if (S.asfa.key !== 1 && !S.asfa.rebase) return P('ask', 'asfa', 'Se conecta el ASFA.', () => S.asfaKey(1 - S.asfa.key)); if (!S.sw.bomba) return P('bom', 'pupitre', 'Se conecta la bomba de combustible.', () => S.toggle('bomba'), { mano: 'sw:bomba' });
    if (!S.sw.marcha) return P('mar', 'pupitre', 'Se conecta MARCHA MOTOR: el diésel obedecerá al acelerador.', () => S.toggle('marcha'), { sinPot: 1, mano: 'sw:marcha' }); if (!S.sw.campo) return P('cam', 'pupitre', 'Se conecta CAMPO GENERADOR: sin campo, el generador gira pero no da corriente.', () => S.toggle('campo'), { sinPot: 1, mano: 'sw:campo' });
    if (S.pcs) { if (S.thr > 0) return P('pc0', 'combinador', 'Acelerador a ralentí para reponer el control neumático.', () => S.setThr(0), { ...{ sinPot: 1 }, mano: 'thr' }); if (S.sel) return P('pc1', 'combinador', 'Selectora en OFF.', () => S.setSel(0), { ...{ sinPot: 1 }, mano: 'sel' }); return S.pcsArm ? P('pc3', 'combinador', 'Y de nuevo a ADELANTE: control neumático repuesto.', () => S.setRev(1), { ...{ sinPot: 1 }, mano: 'rev' }) : P('pc2', 'combinador', 'Inversor a NEUTRO.', () => S.setRev(0), { ...{ sinPot: 1 }, mano: 'rev' }); }
    if (S.rev !== 1 && S.vk < .4 && !S.done) return S.sel ? P('rv0', 'combinador', 'Selectora en OFF para poder mover el inversor.', () => S.setSel(0), { ...{ sinPot: 1 }, mano: 'sel' }) : P('rv', 'combinador', 'Inversor en ADELANTE.', () => S.setRev(1), { sinPot: 1, mano: 'rev' });
    if (S.wiper === 0 && S.o.nieve) return P('wip', 'conducir', 'Vía nevada: limpiaparabrisas en marcha, porque la cuña levanta nieve, y tracción con tacto: el carril agarra menos.', () => { S.wiper = 1; S.emit('click'); });
    if (S.wiper === 0 && S.o.rain) return P('wip', 'conducir', 'Llueve: limpiaparabrisas en marcha y tracción con más tacto, porque el carril mojado agarra menos.', () => { S.wiper = 1; S.emit('click'); });
    return null;
  }
  ejecuta(q, dt) {
    const S = this.S, h = S.hold; h.cebar = h.arrancar = h.cadena = 0; if (!q) { if (this.id) { this.id = ''; this.ui.suelta && this.ui.suelta(); } return; }
    if (q.id !== this.id) { this.id = q.id; this.tId = this.t; this.hecho = false; this.quieto = 0; this.di(q.t, { ya: 1, mal: q.mal }); this.ui.ver(q.v, 99); }
    if (!this.ui.listo()) return; if (this.quieto <= .4 && this.quieto + dt > .4 && this.ui.senala) this.ui.senala(q.mano || q.h); this.quieto += dt; const lee = q.d || clamp(q.t.length / 38, 1.4, 4.2);
    if (q.h) { if (this.quieto > 1.6) h[q.h] = 1; } else if (q.f && this.quieto > lee && (!this.hecho || this.t - this.hecho > 4)) { this.hecho = this.t; q.f(); if (q.mano) this.usa(q.mano); }
  }
  /* ---------- Marcha ---------- */
  conduce(q, dt) {
    const S = this.S, v = S.vk, para = q && (q.para || S.emer), O = this.objetivo(), m = S.mass * 1.07, fz = S.fz || [0, 0, 1], nm = S.mot ? 4 / 6 : 1; let vt = para ? 0 : O.v; const quieta = S.done || v < .6 && S.s > LINE.stopB - 210 || para && v < .3;
    if (S.vg && S.vg.test) { S.hold.frenar = S.hold.aflojar = 0; return; }
    if (S.emer) { this.aThr(0, .3); return; } if (q && q.eq) { if (S.thr > 0) this.aThr(0, .4); this.aEq(q.eq); return; }
    if (quieta) { if (S.thr > 0) this.aThr(0, .4); this.aEq(4.1); this.aDir(2.6); this.arr = 0; return; }
    /* Parado y con todo listo: arrancar */
    if (v < .6 && !this.arr && vt > 3) { if (this.t < (this.pausa || 0) || !this.ui.listo()) { this.aDir(2.6); return; } if (q && (q.sinPot || q.v !== 'conducir')) { this.aDir(2.6); return; } this.arr = 1; this.tA = this.t; this.di(S.s < 500 ? 'Todo a punto. Se afloja el freno automático: la tubería sube a 5 kg/cm² y las zapatas de los vagones sueltan.' : 'Se afloja el freno del tren para reanudar la marcha.', { ya: 1, p: 'fre', ver: 'freno', s: 4 }); }
    if (this.arr) {
      const lleno = S.tfa > 4.86 && S.bcT < .75; if (q && (q.sinPot || q.para)) { this.arr = 0; return; } this.aEq(5); if (!lleno && v < 2) { if (this.arr === 1) { this.aDir(S.auxilio ? 0 : 2.6); if (S.tfa > 4.5) this.aSel(1); return; } }
      if (this.arr === 1 && this.aSel(1)) { this.arr = 2; this.tA = this.t; S.hold.bocina = 1; this.di('Selectora en 1 y un toque de bocina antes de mover.', { ver: 'combinador', s: 5, ya: 1 }); }
      if (this.arr === 2) { if (this.t - this.tA > 1) S.hold.bocina = 0; if (this.t - this.tA > 2) { const sube = fz[0] > 25; if (sube && S.thr < 3) { this.aThr(3, .8); return; } this.aDir(0); if (S.thr < 1) this.aThr(1); if (S.dir < .3) { this.arr = 3; this.tA = this.t; this.di(sube ? 'Arranque en rampa: primero algo de tiro y después se suelta el freno directo, para que el tren no retroceda.' : 'Freno directo suelto y acelerador al punto 1: se estiran los enganches sin tirones. Después, punto a punto.', { p: 'cur' }); } } return; }
      if (this.arr === 3) { this.aDir(0); if (v > 4) { this.arr = 0; this.reg = 'tira'; } else if (this.t - this.tA > 3) this.aThr(this.agarra(Math.min(4, 1 + Math.floor((this.t - this.tA) / 3)), v, nm), 1.2); if (this.t - this.tA > 40) this.arr = 0; return; }
    }
    if (S.dir > 0 && !S.auxilio && vt > 2 && v > 1) this.aDir(0);
    /* Aceleración que se quiere y fuerza que hace falta */
    const e = vt - v; let ad = clamp(e / 3.6 / (e < 0 ? 5 : 9), -.5, .30); if (O.por !== 'lim' || O.dist < 5000 && O.vF < v) { const pend = O.v < LINE.limitAt(S.s) - 5 ? -(O.por === 'lim' ? .20 : .16) : 0; if (!para && pend && e < 4) ad = Math.min(ad, pend * clamp(1 - e / 4, 0, 1) + Math.min(0, e / 3.6 / 4)); }
    if (para) ad = -.32; const nec = m * ad + fz[0] + fz[1], tA = this.fr === undefined ? nec : this.fr + (nec - this.fr) * Math.min(1, dt * 1.2); this.fr = tA;
    const pot = !(q && q.sinPot) && S.er && !para, maxN = Math.min(q && q.maxN || 8, S.temp < 55 ? 3 : 8);
    /* Régimen: tira, deriva o frena */
    if (this.reg === 'nada') this.reg = 'tira'; this.tReg += dt;
    if (this.reg !== 'frena' && tA < -14 && this.tReg > 3 || para && this.reg !== 'frena') { this.reg = 'frena'; this.tReg = 0; } else if (this.reg === 'frena' && !para && (tA > 14 && this.tReg > 4 || e > 5 && tA > 0)) { this.reg = 'tira'; this.tReg = 0; }
    if (this.reg === 'tira') {
      this.aEq(5); if (!pot) { if (S.thr > 0) this.aThr(0, .35); return; } if (S.sel !== 1) { this.aSel(1); return; }
      let n = 0; if (tA > 4) for (n = 1; n < maxN && tractive(n, v) * nm < tA; n++); n = this.agarra(n, v, nm); if (S.slip > 0 && !this.pat) { this.pat = this.t; n = Math.max(1, S.thr - 1); this.di('PATINAJE: las ruedas resbalan. Actúan los areneros y se quita un punto hasta que agarren.', { una: 'pat' + (S.t / 240 | 0), ver: 'pupitre', s: 4 }); } if (this.pat && this.t - this.pat < 7) n = Math.min(n, Math.max(1, S.thr)); else this.pat = 0;
      if (S.bcT > .5 && n > 2) n = 2; n = Math.min(n, maxN); const df = Math.abs(n - S.thr); if (n !== S.thr && (df > 1 || this.t - this.tN > 5 || n > maxN - 0 || S.thr > maxN)) { if (this.aThr(n, n < S.thr ? .6 : 1.5) || df > 1) this.tN = this.t; } if (this.tN === undefined) this.tN = this.t;
      if (S.thr >= 4) this.di('El amperímetro mide la corriente de los motores de tracción: mucha a baja velocidad, menos al coger marcha. Por eso se sube punto a punto.', { una: 'amp', p: 'pot', ver: 'pupitre', s: 6 }); return;
    }
    /* Frenar: primero el dinámico, que no gasta zapatas; el aire completa */
    let B = Math.max(0, -tA); const puedeD = !S.mot && S.er && S.sw.campo && !para && !(q && q.sinPot), maxD = Math.min(q && q.maxD || 8, this.dynMax), va = puedeD && (v > 16 || S.sel === -1 && v > 10); if (q && q.maxD) this.dynMax = 2.5;
    let Fd = 0; if (va) { if (S.sel === 1) { if (S.thr > 0) this.aThr(0, .45); else this.aSel(0); } else if (S.sel === 0) { if (S.t - S.selT > 10.2 && B > 6) { if (this.aSel(-1)) this.di('Freno dinámico: selectora en B. Los motores de tracción trabajan como generadores y su resistencia sujeta el tren sin gastar zapatas.', { una: 'dyn', p: 'pot', ver: 'combinador', s: 6 }); } else if (S.t - S.selT < 4) this.di('Selectora en OFF. El manual pide 10 segundos de espera antes del freno dinámico, para que se descarguen los motores.', { una: 'off', p: 'pot', ver: 'combinador', s: 5 }); } else { const n = clamp(Math.round(B / dynBrake(Math.max(v, 1)) * 16) / 2, .5, maxD); this.aThr(n, .35); Fd = dynBrake(v) * clamp(S.thr / 8, 0, 1); } } else if (S.sel === -1) { this.aSel(0); } else if (S.thr > 0) this.aThr(0, .4);
    const espera = va && S.sel === 0 && S.t - S.selT < 10.4 && e > -4, R = B - Fd, cil = x => (118 * Math.min(x, 3.8) + S.o.tons * .47 * 1.15 * x) / 3.8 * fz[2], falta = R > (S.eq < 4.9 ? -12 : 16) && !espera && (e < 1.5 || para || v < 25) && !(S.o.tope && O.por === 'lim' && S.eq > 4.9 && e > -4 && !(q && q.maxD));
    let bt = 0; if (falta) { const u = cil(1); bt = clamp(R / u, 0, 3.8); if (bt < .74) bt = .74; } let eq = bt ? 5 - bt / 2.55 : 5; if (S.eq < 4.9 && bt && eq > S.eq && eq - S.eq < .22) eq = S.eq;
    if (v < 9 && O.dist < 60 && (O.por === 'fin' || O.por === 'senal')) { eq = Math.min(eq, 4.62); if (O.dist < 6 || v < 1) this.aDir(2.2); }
    if (this.t - this.tEq > .15) this.aEq(eq); if (S.eq < 4.8) this.di(S.auxilio ? 'Freno de auxilio: la palanca del directo baja la presión de la tubería y frena todo el tren.' : 'Freno automático: al bajar la presión de la tubería, cada vagón aplica sus zapatas. Tarda unos segundos en llegar a la cola, por eso se frena con antelación.', { una: S.auxilio ? 'aux' : 'aire', p: 'fre', ver: 'freno', s: 6 });
  }
  /* ---------- Paso a nivel: señal, silbato y obstáculo ---------- */
  pasoNivel() {
    const S = this.S, P = LINE.paso, s = S.s, h = S.hold, O = S.obst, d = O ? O.s - s : 0;
    if (O && O.en && !O.hit && d < 620) {
      if (!this.obs) { this.obs = this.t; const a = S.v * S.v / 2 / Math.max(1, d - 10); if (a > .42 && !S.emer) { S.toggleUrg(); this.usa('urg'); this.di('¡Furgoneta en la vía a ' + Math.round(d) + ' metros! Seta de urgencia y silbato. A ' + Math.round(S.vk) + ' km/h no da tiempo a parar: cada kilómetro por hora que se quite cuenta.', { ya: 1, mal: 1, ver: 'conducir', s: 9 }); } else this.di('Furgoneta parada en el paso, a ' + Math.round(d) + ' metros. Las barreras están bajadas y la señal decía «protegido», pero la vía no está libre. Silbato y a frenar.', { ya: 1, mal: 1, ver: 'conducir', s: 9 }); }
      const x = (this.t - this.obs) % 3.4; h.bocina = S.vk > 3 && x < 2.2 ? 1 : 0; this.silb = this.t; return;
    }
    if (O && O.hit && !this.och) { this.och = 1; h.bocina = 0; this.di('Ha sido inevitable. El tren apenas pierde velocidad en el choque: pesa ' + Math.round(S.mass * 1000 / O.m) + ' veces lo que la furgoneta.', { ya: 1, mal: 1, ver: 'conducir', s: 9 }); }
    if (s > P - 1200 && s < P - 1000) this.di('Señal de paso a nivel: la barra blanca indica «protegido», las barreras ya están bajadas. Con el aspa amarilla a destellos habría que prepararse para parar ante el paso.', { una: 'spn', hasta: P - 560, ver: 'conducir', s: 6 });
    if (s > P - 515 && s < P - 250 && !this.silb) { this.silb = this.t; h.bocina = 1; this.di('Cartelón con una S: silbar. Se avisa a quien pueda estar cruzando el paso a nivel.', { una: 'silb', hasta: P - 120, ver: 'conducir', s: 5 }); } else if (this.silb && h.bocina && this.t - this.silb > 2.3 && !this.arr) h.bocina = 0;
  }
  /* ---------- Relato del viaje ---------- */
  cuenta(q) {
    const S = this.S, s = S.s, v = S.vk;
    this.pasoNivel();
    if (this.tramo < TRAMO.length && s > TRAMO[this.tramo][0]) { if (!q) this.di(TRAMO[this.tramo][1], { p: 'cur', hasta: TRAMO[this.tramo][0] + 400 }); this.tramo++; }
    const L = LINE.limitAt(s); if (L > this.lim && !q) this.di('El límite sube a ' + L + ' km/h.' + (v < L - 30 && (S.fz || [0])[0] > 20 ? ' En plena rampa, con ' + Math.round(S.mass) + ' toneladas, el tren no llegará a tanto.' : ' Más acelerador.'), { hasta: s + 400 }); this.lim = L;
    for (const [x, l] of LINE.limits) if (x > s && x - s < 1100 && l < L && v > l && !q) this.di(() => 'A ' + km(Math.max(50, x - S.s)) + ', el límite baja a ' + l + ' km/h. Con ' + Math.round(S.mass) + ' toneladas hay que empezar a reducir ya.', { una: 'l' + x, hasta: x });
    const g = S.nextSignal(); if (g && !q) { if (g.a === 'R' && g.d < 1500 && S.asfa.last === 'L1' && s < 12900) this.di('La próxima señal está en rojo. Se llega a la baliza previa por debajo de 60 km/h, porque si no el ASFA frenaría de urgencia.', { una: 'r' + S.signals.findIndex(k => k.s > s), hasta: s + g.d, ver: 'conducir', s: 5 }); if (g.a === 'R' && g.d < 440 && s < 13000) this.di('Marcha lenta hacia la señal en rojo. Hay que esperar a que abra.', { una: 'rr' }); }
    if (LINE.real && !q) for (const [a, b, , t] of LINE.avisos || []) if (s > a && s < b) this.di(t + ((LINE.luces || []).some(q => q[0] > a && q[0] - b < 60) && !S.sw.aparatos ? ' Se encienden los faros y la luz de aparatos.' : ''), { una: 'r' + a, hasta: b, ver: 'conducir', s: 4 });
    if (LINE.real && s > 8900) { this.tClav = v < 2 && !S.fault && !S.done ? (this.tClav || 0) + .06 : 0; if (this.tClav > 45) this.di('El tren se ha quedado clavado: la rampa pide más esfuerzo del que dan los motores o la adherencia. En la realidad se pediría una máquina de auxilio. Prueba con menos carga.', { una: 'clav', ya: 1, mal: 1 }); }
    /* Túneles largos: faros, luz de aparatos y del cuadro de marcha; al salir se apaga lo que se encendió */
    if (LINE.luces) { const en = LINE.luces.some(l => s > l[0] - 110 && s < l[1] + 30), sw = S.sw; if (en && !this.luz) { this.luz = { f: S.faros, a: sw.aparatos, p: sw.portait }; if (S.faros !== 1) { S.faros = 1; S.emit('click'); } if (!sw.portait) S.toggle('portait'); if (!sw.aparatos) { S.toggle('aparatos'); this.usa('sw:aparatos'); if (!q) this.ui.ver('pupitre', 3.5); } } else if (!en && this.luz) { const l = this.luz; this.luz = null; if (S.faros !== l.f) S.faros = l.f; if (!l.p && sw.portait) S.toggle('portait'); if (!l.a && sw.aparatos) { S.toggle('aparatos'); this.usa('sw:aparatos'); this.di('De nuevo con luz de día: se apagan los faros y la luz de aparatos.', { una: 'luz' + Math.round(s / 1000), hasta: s + 150, ver: 'conducir', s: 3 }); } } }
    if (LINE.real && !this.arr && !q) { const h = S.hold, z = [10760, 11880, 13120, 13672, 13838, 14942, 16120].some(k => s > k - 4 && s < k + 24); if (z && v > 5) { h.bocina = 1; this.pito = 1; } else if (this.pito) { this.pito = 0; h.bocina = 0; } }
    if (!LINE.real && S.s > 13000 && !q) this.di('Entrada en Las Heras. Se frena poco a poco para detener la cabina en el punto de parada.', { una: 'lh', hasta: 13500 }); if (!LINE.real && s > 6050 && s < 6900 && this.abre && S.signals[2].a === 'V') { this.abre = 0; this.di('La señal ha abierto: vía libre. Se reanuda la marcha.', { ver: 'conducir', s: 5, ya: !q }); } if (!LINE.real && s > 5500 && S.signals[2].a === 'R') this.abre = 1;
    if (v > 40 && Math.abs(LINE.curvAt(s)) > 1 / 1500 && !q) this.di('En la curva, un vistazo al retrovisor: se comprueba que el tren viene entero y sin humo en los ejes.', { una: 'retro' + (s > 8000 ? 2 : 1), ver: 'retrovisor', s: 6 });
  }
  tick(dt) {
    const S = this.S; this.t += dt; this.r += dt / (this.k || 1); const F = S.fault;
    if (F !== this.F0) { if (F) { this.tF = this.t; this.nF = (this.nF || 0) + 1; } else if (this.F0) { const k = this.F0.k; this.di({ tierra: 'Relé de tierra repuesto y sin nuevas fugas: era un disparo aislado. Vuelve la potencia.', disy: 'Disyuntor rearmado: vuelve la tracción.', caliente: 'El ventilador ha entrado y el agua baja de 84 °C. Ya se puede pedir potencia.', motor: 'Avería aislada. Se sigue con cuatro motores: menos tiro y sin freno dinámico, así que se frenará solo con aire.', vagon: 'Vagón aislado. Se vuelve a la cabina, se suelta el freno de mano y se reanuda la marcha, a 80 km/h como máximo.', freno: 'En AUXILIO se frena sin graduación fina, así que con tiento y antes de lo normal.', avfreno: 'Se apaga AVISO FRENO. En lo que queda de viaje no se pasará de ese punto.' }[k] || 'Motor en marcha y con tensión. Avería resuelta: se reanuda el viaje.', { ya: 1 }); this.pausa = this.t + 4.5; if (S.vk > 2) this.ui.ver('conducir', 1); } this.F0 = F; }
    /* Vigilancia: pedal y ASFA, siempre por delante de lo demás */
    if (S.o.deadman && (S.dm.t > 22 || S.dm.st)) { S.deadman(); this.usa('hm'); this.di('Pedal de hombre muerto: hay que soltarlo y volver a pisarlo antes de 30 segundos, o el tren frena solo.', { una: 'hm' }); }
    if (S.asfa.ack > 0) { this.ack += dt; if (this.ack > 1.1) { S.asfaAck(); this.usa('asfaack'); this.ack = 0; this.nA = (this.nA || 0) + 1; if (!this.id) this.di(this.nA === 1 ? 'Pitido del ASFA: baliza previa de una señal en anuncio de parada, es decir, la siguiente puede estar en rojo. Hay 3 segundos para pulsar RECONOCIMIENTO.' : this.nA === 2 ? 'Otro pitido, ahora al pie de la propia señal. Se reconoce igual: el sistema comprueba que el maquinista la ha visto.' : 'Anuncio de parada: pitido del ASFA y reconocimiento en menos de 3 segundos.', { ya: 1, ver: 'asfa', s: 5 }); } } else this.ack = 0;
    if (S.asfa.lamp === 'V') this.di('Luz verde del ASFA: la baliza de la vía confirma señal en vía libre.', { una: 'asfaV', ver: 'asfa', s: 4 });
    const q = S.done || !S.fault && this.t < (this.pausa || 0) && !S.emer && S.eng === 'run' ? null : this.pendiente(); this.grave = !!(q && q.mal); S.hold.cebar = S.hold.arrancar = 0; this.ejecuta(q, dt); this.conduce(q, dt); if (!S.done) this.cuenta(q);
    else if (!this.fin) { this.fin = 1; this.di('Parados en ' + (LINE.real ? 'Villanúa' : 'Las Heras') + '. Acelerador a ralentí y frenos aplicados: fin del viaje.', { ya: 1 }); }
    this.habla();
  }
  suelta() { const h = this.S.hold; for (const k in h) h[k] = 0; }
}
root.PILOTO = { Piloto }; if (typeof module !== 'undefined') module.exports = { Piloto };
})(typeof self !== 'undefined' ? self : this);
