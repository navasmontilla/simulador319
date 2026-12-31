(function () {
'use strict';
THREE.ColorManagement.enabled = false;
const $ = i => document.getElementById(i), T = THREE, { Sim, LINE, clamp } = S319, PI = Math.PI, touch = matchMedia('(pointer:coarse)').matches;
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
let S, cab, maq = null, walk = null, auto = null, W, R, audio = new A319.Audio319(), running = false, paused = false, mode = 'dia';
let zx = 0, zy = 0, zw = innerWidth, zh = innerHeight;   // zona de pantalla que ocupa la cabina
let quiereP = false, pil = null, rate = 1, libre = 0, vuelve = 0, dedo = null;
const env = { press: {}, pedalUp: 0, visor: false, win: 0, fan: 0, flexo: 0, door: 0, night: 0, rain: false, paso: 0, paso2: 0, crem: 0 };
const cv = $('cv'), wc = new T.PerspectiveCamera(60, 1, .4, 5000), cc = new T.PerspectiveCamera(60, 1, .06, 20);
/* ---------- Vistas ---------- */
const V = {
  conducir: { p: [.78, 1.44, -.24], y: .07, x: -.30, f: 70 }, pupitre: { p: [.81, 1.18, -.90], y: 0, x: -.835, f: 46 }, combinador: { p: [.88, .96, -.63], y: 1.14, x: -.6, f: 46 },
  freno: { p: [1.12, 1.34, -.6], y: -.36, x: -1.06, f: 56 }, asfa: { p: [.465, 1.075, -.71], y: .5, x: -.27, f: 34 }, armario: { p: [-.05, 1.32, -.86], y: PI, x: -.13, f: 58 }, puerta: { p: [.1, 1.45, -.42], y: -PI / 2 + .02, x: -.13, f: 72 }, ayudante: { p: [-.9, 1.4, -.35], y: -.12, x: -.22, f: 66 },
  sobre: { p: [.80, 1.42, 10.72], y: .41, x: .05, f: 50, m: 1 }, aceite: { p: [.15, 1.36, 10.74], y: .50, x: -.12, f: 48, m: 1 }, auxilio: { p: [1.06, .98, -.10], y: -.30, x: -.57, f: 50 }, mano: { p: [-.85, 1.55, -.30], y: 2.847, x: -.488, f: 54 }, retrovisor: { p: [.82, 1.43, -.26], y: -.80, x: -.10, f: 29 },
  pasillo: { p: [1.05, 1.44, 4.95], y: PI, x: -.1, f: 66, m: 1 }, motor: { p: [1.03, 1.42, 11.1], y: .60, x: -.21, px: -.46, f: 60, m: 1 }, mando: { p: [.13, 1.36, 10.93], y: .955, x: -.2, f: 60, m: 1, lx: -.38, lp: [.2, 1.38, 10.98], lf: 62 }, palanca: { p: [.86, 1.4, 10.78], y: .42, x: -.36, f: 58, m: 1, lx: -.55, lp: [.84, 1.42, 10.82], lf: 64 }, rearme: { p: [.2, 1.36, 10.68], y: .72, x: -.42, f: 50, m: 1, lx: -.55 }, paso: { p: [.62, 1.5, -.12], y: PI + .42, x: -.12, f: 66 } };
/* Encuadres para pantalla vertical: hw es la tangente de la media anchura que debe caber */
const VP = { conducir: { p: [.78, 1.44, -.24], y: .05, x: -.36, hw: .43 }, pupitre: { p: [.81, 1.52, -.55], y: 0, x: -.86, hw: .325 }, combinador: { p: [.88, .96, -.63], y: 1.09, x: -.69, hw: .34 }, asfa: { p: [.465, 1.075, -.71], y: .5, x: -.36, hw: .30 }, armario: { p: [-.05, 1.36, -1.33], y: PI, x: -.12, hw: .425 } };
const VW = n => { const v = V[n], w = VP[n], a = zw / zh; return w && a < .8 ? { p: w.p, y: w.y, x: w.x, f: Math.min(82, 360 / PI * Math.atan(w.hw / a)) / 1.22 } : v.lx && a > 1 ? { p: v.lp || v.p, y: v.y, x: v.lx, f: v.lf || v.f, m: v.m } : v.px && a < .8 ? { ...v, x: v.px } : v; };
const cam = { p: new T.Vector3(...V.conducir.p), y: V.conducir.y, x: V.conducir.x, f: 64, tp: new T.Vector3(...V.conducir.p), ty: V.conducir.y, tx: V.conducir.x, tf: 66, v: 'conducir' };
const mark = n => { const b = /^(mando|palanca|rearme|sobre|aceite)$/.test(n) ? 'motor' : n === 'auxilio' ? 'freno' : n; document.querySelectorAll('#views button').forEach(q => q.setAttribute('aria-pressed', q.dataset.v === b)); };
const turn = (a, b) => { while (b - a > PI) b -= 2 * PI; while (a - b > PI) b += 2 * PI; return b; };
function view(n) {
  const v = V[n] && VW(n); if (!v || auto) return; const inM = cam.p.z > .8;
  if (v.m || inM) { if (S && S.vk > 3 && !pil) { msg('No abandones el puesto con el tren en marcha.', 1); return; } go(n); return; }
  walk = null; cam.v = n; cam.tp.set(...v.p); cam.y = turn(v.y, cam.y); if (Math.abs(v.y - cam.y) > PI) cam.y += 2 * PI * Math.sign(v.y - cam.y); cam.ty = v.y; cam.tx = v.x; cam.tf = v.f; mark(n);
}
/* ---------- Andar por la locomotora: nudos del recorrido real entre el asiento y el frente del motor ---------- */
const NODE = [[.42, 1.5, -.28], [.6, 1.53, .02], [.95, 1.53, .36], [1.07, 1.5, .84], [1.06, 1.44, 1.35], [1.05, 1.43, 4.16], [1.05, 1.43, 7.5], [1.05, 1.43, 10.1], [1.03, 1.42, 11.1]].map(p => new T.Vector3(...p));
function needMaq() { if (maq) return; maq = MAQ.build(R, cab, low || !hq); }
function go(n, wait) {
  const v = VW(n); if (v.m || cam.p.z > .8) needMaq(); cam.v = n; mark(n); const to = new T.Vector3(...v.p), near = q => NODE.reduce((b, m, i) => m.distanceToSquared(q) < NODE[b].distanceToSquared(q) ? i : b, 0), a = near(cam.p), b = near(to), pts = [cam.p.clone()];
  if (a !== b) for (let i = a, d = Math.sign(b - a); ; i += d) { const q = NODE[i]; if (q.distanceTo(pts[pts.length - 1]) > .3 && q.distanceTo(to) > .3) pts.push(q); if (i === b) break; }
  pts.push(to); if (pts[0].distanceTo(to) < .02) { cam.ty = turn(cam.y, v.y); cam.tx = v.x; cam.tf = v.f; cam.tp.copy(to); walk = { c: null, L: 0, u: 1, d: .9, t: 0, v, w: 0 }; return; }
  const c = new T.CatmullRomCurve3(pts, false, 'centripetal'), L = c.getLength(); walk = { c, L, d: reduce ? .01 : Math.max(1.1, L / 1.35 + .5), t: 0, u: 0, v, w: reduce ? 0 : wait || 0, st: 0, cross: q => Math.min(pts[0].z, to.z) < q && Math.max(pts[0].z, to.z) > q };
}
const EP = q => q * q * (3 - 2 * q), pw = new T.Vector3(), pa = new T.Vector3();
function walkTick(dt) {
  const w = walk; if (!w) return; const v = w.v; if (w.w > 0) { w.w -= dt; }
  if (w.c && w.w <= 0) { w.t += dt; const u = w.u = Math.min(1, w.t / w.d), e = Math.min(1, w.L > 3 ? (u < .08 ? u * u / .16 : u > .92 ? 1 - (1 - u) * (1 - u) / .16 : u - .04) / .92 : EP(u)); w.c.getPointAt(Math.max(0, Math.min(1, e)), pw); const ds = pw.distanceTo(cam.p), sp = ds / Math.max(dt, .001); cam.p.copy(pw); cam.tp.copy(pw); w.dist = (w.dist || 0) + ds; const bob = Math.min(1, sp / 1.2) * (reduce ? 0 : 1); cam.bob = { y: -Math.abs(Math.sin(w.dist * PI / .74)) * .022 * bob, r: Math.sin(w.dist * PI / .74) * .006 * bob };
    if (w.dist > (w.st + 1) * .74) { w.st++; if (audio.ok) { const mq = cam.p.z > .9; audio.play('clunk', mq ? .13 : .08, 1.5 + Math.random() * .3, (w.st & 1 ? .15 : -.15)); if (mq) audio.play('clack', .05, .7 + Math.random() * .1); } } }
  else cam.bob = null;
  const u = w.c ? w.u : 1, far = w.c && w.L > 1.2 && u < 1 - Math.min(.45, 1.1 / w.L); let y = v.y, x = v.x; if (far) { w.c.getPointAt(Math.min(1, u + .7 / w.L), pa); pa.sub(cam.p); if (cam.p.z > 1.2) pa.x -= .17; if (Math.hypot(pa.x, pa.z) > .05) { y = Math.atan2(-pa.x, -pa.z); x = -.1; } }
  const k = Math.min(1, dt * (reduce ? 60 : 3.2)); cam.y += (turn(cam.y, y) - cam.y) * k; cam.x += (x - cam.x) * k; cam.f += ((far ? 68 : v.f) - cam.f) * k; cam.ty = cam.y; cam.tx = cam.x; cam.tf = cam.f;
  /* Puertas: se abren al acercarse y se cierran detrás */
  if (w.c) { const z = cam.p.z; if (w.cross(.86)) { const o = Math.abs(z - .86) < 1.35 && u < 1 ? 1 : 0; if (o !== env.paso) { env.paso = o; S.emit('clunk'); } } if (w.cross(4.16)) { const o = Math.abs(z - 4.16) < 1.7 && u < 1 ? 1 : 0; if (o !== env.paso2) { env.paso2 = o; S.emit('clunk'); } } }
  if (u >= 1 && Math.abs(turn(cam.y, v.y) - cam.y) < .02 && Math.abs(cam.x - v.x) < .02) { cam.bob = null; cam.ty = turn(cam.y, v.y); cam.tx = v.x; cam.tf = v.f; walk = null; }
}
/* ---------- Arranque automático en el propio motor, con el orden del manual (págs. 201, 204 y 306 a 309) ---------- */
let X = null; const extE = [new T.Vector3(), new T.Vector3()], extS = { on: 0, sd: null, sd0: null, lit: 0 };
/* Recorrido de cámara: claves { t, p, l, f } en el sistema de la locomotora, con alturas sobre carril */
function herm(K, t, k, i) { let n = 0; while (n < K.length - 2 && t > K[n + 1].t) n++; const a = K[n], b = K[n + 1], h = b.t - a.t, u = clamp((t - a.t) / h, 0, 1), g = q => k === 'f' ? q.f : q[k][i], sl = m => { const p = K[m - 1], c = K[m], x = K[m + 1]; return !p || !x || c.stop ? 0 : (g(x) - g(p)) / (x.t - p.t); }, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * g(a) + (u3 - 2 * u2 + u) * h * sl(n) + (3 * u2 - 2 * u3) * g(b) + (u3 - u2) * h * sl(n + 1); }
function extStart() {
  if (!X) { X = EXT.build({ env: pm.fromCubemap(probeW.texture).texture, low: low || !hq }); W.train.add(X.g); const q = X.leaf2 = new T.Mesh(X.leafG, X.mat); q.position.set(1.428, -1.62, -.555); q.visible = false; cab.P['door-1'].add(q); X.mode = mode; }
  if (X.mode !== mode) { X.mat.envMap = pm.fromCubemap(probeW.texture).texture; X.g.traverse(o => { if (o.material && o.material.envMap) o.material.envMap = X.mat.envMap; }); X.mode = mode; }
  X.mat.envMapIntensity = env.night > .5 ? 1.2 : mode === 'lluvia' ? .95 : .8; X.g.visible = true; extS.on = 1; extS.lit = 3; extS.sd0 = W.sd.clone(); if (mode !== 'lluvia') W.sd.set(-.66, mode === 'tarde' ? .27 : .62, -.52).normalize(); W.sky.material.uniforms.sd.value.copy(W.sd);
  W.loco.visible = false; W.parked.forEach(m => { m.visible = false; }); cab.P.fuera.forEach(o => { o.visible = false; }); for (const i in W.chunks) if (W.chunks[i].visible) W.chunks[i].traverse(o => { o.receiveShadow = true; });
  const u = W.sun; u.castShadow = true; u.shadow.mapSize.set(low ? 2048 : 4096, low ? 2048 : 4096); Object.assign(u.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 60, far: 140 }); u.shadow.camera.updateProjectionMatrix(); u.shadow.bias = -.0006; u.shadow.normalBias = .02; u.layers.enable(1); u.target.layers.enable(1); W.hemi.layers.enable(1); W.spot.layers.enable(1);
}
function extLuz() { if (extS.h0 != null) { cab.P.hemi.intensity = extS.h0; extS.h0 = null; } }
function extEnd(keep) { if (!keep) extLuz(); else if (extS.h0 != null) cab.P.hemi.intensity = .5; if (!extS.on) return; extS.on = 0; env.ext = null; env.puertaI = 0; if (X) { X.g.visible = false; X.leaf2.visible = false; } if (W.sun) W.sun.castShadow = false; if (extS.sd0) { W.sd.copy(extS.sd0); W.sky.material.uniforms.sd.value.copy(W.sd); } W.loco.visible = true; W.parked.forEach(m => { m.visible = true; }); cab.P.fuera.forEach(o => { o.visible = true; }); wc.near = .4; wc.far = 5000; }
/* Fuera se dibuja el mundo con la locomotora; en la subida, además, la cabina de verdad detrás del hueco de la puerta */
function extRender(Q, dt) {
  const e = env.ext, K = e.K; e.t += dt; const c = e.c = [0, 1, 2].map(i => herm(K, e.t, 'p', i)), l = [0, 1, 2].map(i => herm(K, e.t, 'l', i)), port = innerHeight > innerWidth, fov = Math.min(port ? 80 : 75, herm(K, e.t, 'f') * (port ? 1.38 : 1)); if (e.step) c[1] += e.step(e.t);
  const put = (v, a) => { v.set(a[0], a[1], a[2]).applyQuaternion(Q); v.x += q0.x; v.y += q0.y; v.z += q0.z; }; put(extE[0], c); put(extE[1], l); W.placeTrain(S, Q, q0); X.g.position.copy(W.loco.position); X.g.quaternion.copy(W.loco.quaternion); X.g.updateMatrixWorld(true); X.update(dt, e, env.night);
  wc.position.copy(extE[0]); wc.up.set(0, 1, 0).applyQuaternion(Q); wc.lookAt(extE[1]); wc.fov = fov; wc.near = .12; wc.updateProjectionMatrix(); wc.updateMatrixWorld(); W.sky.position.copy(wc.position);
  { const u = W.sun; tv.set(0, 1.6, 2.2).applyQuaternion(Q); u.target.position.set(q0.x + tv.x, q0.y + tv.y, q0.z + tv.z); u.position.copy(u.target.position).addScaledVector(W.sd, 100); u.updateMatrixWorld(); u.target.updateMatrixWorld(); }
  if (e.sube && env.night > .5) { if (extS.h0 == null) extS.h0 = cab.P.hemi.intensity; cab.P.hemi.intensity = .75; }
  const up = !!e.sube, sh = R.shadowMap; sh.needsUpdate = false; X.hole.visible = up; X.leaf2.visible = up && c[0] < -1.40; X.leaf.visible = !up; if (post) post.begin(); else R.setRenderTarget(null); R.clear(); wc.layers.enable(1); if (extS.lit > 0) { extS.lit--; sh.needsUpdate = true; }
  if (!up) { R.render(W.scene, wc); sh.needsUpdate = false; } else {
    X.body.visible = true; const v = X.g.visible; X.g.visible = false; R.render(W.scene, wc); X.g.visible = v; e.n = (e.n || 0) + 1; sh.needsUpdate = e.n < 3 || e.t > 5 && e.n % 4 === 0; R.clearDepth(); cc.position.set(c[0], c[1] - 1.62, c[2]); cc.up.set(0, 1, 0); cc.lookAt(l[0], l[1] - 1.62, l[2]); cc.fov = fov; cc.near = .05; cc.updateProjectionMatrix(); cc.updateMatrixWorld(); const fu = c[0] < -1.52, rt = post && post.main; if (fu) { let x0 = 1, x1 = -1, y0 = 1, y1 = -1; for (const y of [-.02, 1.72]) for (const z of [-.05, .59]) { tv.set(-1.455, y, z).project(cc); x0 = Math.min(x0, tv.x); x1 = Math.max(x1, tv.x); y0 = Math.min(y0, tv.y); y1 = Math.max(y1, tv.y); } const w = rt ? rt.width : innerWidth, h = rt ? rt.height : innerHeight, a = v => clamp(v * .5 + .5, 0, 1), X0 = Math.floor(a(x0) * w), Y0 = Math.floor(a(y0) * h), X1 = Math.ceil(a(x1) * w), Y1 = Math.ceil(a(y1) * h); if (rt) { rt.scissor.set(X0, Y0, X1 - X0, Y1 - Y0); rt.scissorTest = true; R.setRenderTarget(rt); } else { R.setScissor(X0, Y0, X1 - X0, Y1 - Y0); R.setScissorTest(true); } }
    R.render(cab.scene, cc); sh.needsUpdate = false; if (fu) { if (rt) { rt.scissorTest = false; R.setRenderTarget(rt); } else R.setScissorTest(false); }
    if (fu) { R.clearDepth(); const a = wc.near, b = wc.far; wc.near = .05; wc.far = 60; wc.updateProjectionMatrix(); wc.layers.set(1); R.render(W.scene, wc); wc.layers.set(0); wc.near = a; wc.far = b; } }
  wc.layers.disable(1); wc.layers.enable(0); if (post) { const pc = up ? cc : wc; post.end(pc, expo, env.night > .5 ? .55 : .32); } wc.up.set(0, 1, 0); cc.near = .06; cc.rotation.order = 'XYZ';
}
function autoStart() {
  const L = [], cap = t => { $('ct').textContent = t; }, at = (d, f, t) => L.push({ d, in: () => { t && cap(t); f && f(); } }), walkTo = (n, t, by) => L.push({ in: () => { t && cap(t); go(n, .0); }, do: () => { if (by) cap(by(cam.p.z)); return !walk; } });
  /* Preparación previa: calces, purgas y freno de mano (pág. 311 y 312) */
  S.mano = 1; S.mr = 6.2; const vert = innerHeight > innerWidth, cam3 = (K, o) => { env.ext = Object.assign({ K, t: 0, chock: env.ext ? env.ext.chock : 0, open: env.ext ? env.ext.open : [0, 0, 0] }, o || {}); };
  at(3.4, () => { extStart(); cam3([{ t: 0, p: [-6.4, 1.75, -8.6], l: [-.5, 2.0, 1.2], f: vert ? 50 : 42 }, { t: 2.6, p: [-5.3, 1.6, -4.4], l: [-.7, 1.7, 1.6], f: vert ? 52 : 44 }, { t: 5.2, p: [-3.7, 1.15, .7], l: [-.9, .75, 1.9], f: 46 }, { t: 6.8, p: [-2.75, .62, 2.55], l: [-.95, vert ? .22 : .36, 1.85], f: 44 }, { t: 12, p: [-2.62, .60, 2.75], l: [-.95, vert ? .2 : .34, 1.85], f: 43 }]); }, 'Vía de estacionamiento. La locomotora espera calzada.'); at(3.5, null, 'Antes de subir, ruedas calzadas y freno de mano apretado.');
  L.push({ in: () => { cap('Se retiran los calces.'); S.emit('madera'); }, do: (dt, t) => { env.ext.chock = Math.min(1, t / 1.6); if (t > .8 && !L.m) { L.m = 1; S.emit('madera'); } return t > 2.0; } });
  const purga = (i, d, t) => { at(d, () => { env.ext.open[i] = 1; S.emit('purga'); }, t); at(.4, () => { env.ext.open[i] = 0; S.emit('click'); }); };
  at(2.3, () => cam3([{ t: 0, p: env.ext.c, l: [-.95, vert ? .2 : .34, 1.85], f: 43 }, { t: 1.2, p: [-3.0, .82, 4.6], l: [-1.05, .62, 4.0], f: 46 }, { t: 2.4, p: [-2.72, .70, 6.9], l: [-1.1, .60, 5.72], f: vert ? 50 : 42 }, { t: 8, p: [-2.60, .66, 7.15], l: [-1.12, .58, 5.80], f: vert ? 50 : 40 }]), 'Depósitos principales de aire, detrás del bogie.'); purga(0, 1.2, 'Se abre un momento cada llave de purga: sale el agua condensada.'); purga(1, 1.2); purga(2, 1.1, 'Y la purga del filtro.');
  /* Subida: del balasto al estribo, manilla, puerta y adentro */
  const paso = [2.75, 3.35, 3.95, 4.55]; at(2.6, () => { paso.i = 0; cam3([{ t: 0, p: env.ext.c, l: [-1.12, .58, 5.8], f: vert ? 50 : 40 }, { t: 1.1, p: [-3.5, 1.25, 4.0], l: [-1.4, 1.5, 1.9], f: 54 }, { t: 2.3, p: [-3.3, 1.44, .70], l: [-1.42, 1.18, .27], f: 60 }, { t: 2.9, p: [-2.85, 1.52, .32], l: [-1.42, 1.42, .27], f: 62 }, { t: 4.9, p: [-2.45, 2.92, .30], l: [-1.42, 2.74, .22], f: 62 }, { t: 5.9, p: [-2.38, 3.02, .30], l: [-1.0, 2.80, .20], f: 62, stop: 1 }, { t: 7.4, p: [-1.35, 3.12, .24], l: [.2, 2.88, .02], f: 62 }, { t: 8.5, p: [-.80, 3.15, -.04], l: [-.62, 2.88, .8], f: 60 }, { t: 9.3, p: [-.85, 3.17, -.30], l: [-1.15, 2.62, .69], f: 54 }], { sube: 1, step: t => t > 2.75 && t < 4.9 ? Math.abs(Math.sin((t - 2.75) / .54 * PI)) * -.035 : 0 }); }, 'A la cabina, por el estribo izquierdo.');
  L.push({ in: () => cap('Peldaño a peldaño, con las dos manos en los pasamanos.'), do: () => { while (paso.i < paso.length && env.ext.t > paso[paso.i]) { paso.i++; S.emit('peldano'); } return env.ext.t > 5.1; } });
  at(2.5, () => { env.puertaI = 1; S.emit('clunk'); }, 'Se abre la puerta.'); at(1.9, () => { env.puertaI = 0; }, 'Dentro. Primero, el freno de mano.');
  at(.05, () => { const v = V.mano, k = 1; S.emit('clunk'); extEnd(k); W.parked.forEach(m => { m.visible = false; }); cam.v = 'mano'; cam.p.set(...v.p); cam.tp.copy(cam.p); cam.y = cam.ty = v.y; cam.x = cam.tx = v.x; cam.f = cam.tf = v.f; }); at(1.5, () => S.toggleMano(), 'Freno de mano, suelto. El freno directo sigue sujetando la locomotora.');
  walkTo('armario', 'Arranque en el propio motor. Primero, el armario eléctrico.'); at(.7, () => { W.parked.forEach(m => { m.visible = true; }); extLuz(); S.toggleBat(); }, 'Seccionador de batería, cerrado.'); at(.5);
  Object.keys(S.brk).forEach((k, i) => at(.24, () => { if (!S.brk[k]) S.toggleBrk(k); }, i ? '' : 'Los nueve disyuntores de la zona negra, en ON.')); at(.6);
  walkTo('pupitre', 'En el pupitre, bomba de combustible y control.'); at(.9, () => S.toggle('bomba'), 'Bomba de combustible y control, conectada.');
  walkTo('motor', 'Por la puerta de paso, hacia la sala de máquinas.', z => z < 1 ? 'Por la puerta de paso, hacia la sala de máquinas.' : z < 4.1 ? 'Compresor y soplante de los motores de tracción.' : z < 6 ? 'Generador principal, acoplado al diésel.' : z < 9.8 ? 'Motor diésel 16-567E: 16 cilindros en V.' : 'Frente de accesorios del motor.');
  at(1.4, null, 'Frente de accesorios: regulador, bomba de agua y palanca de cremalleras.'); walkTo('mando', 'Conmutador de cebado y arranque.');
  L.push({ in: () => { cap('CEBADO DE COMBUSTIBLE, hasta que el cristal de retorno quede sin burbujas.'); S.emit('click'); }, do: (dt, t) => { S.hold.cebar = 1; return S.primed >= 1 || t > 12; } }); at(.9, () => { S.hold.cebar = 0; S.emit('click'); }, 'Combustible limpio, sin burbujas.');
  walkTo('palanca', 'Palanca de cremalleras de los inyectores.'); at(1.3, () => { env.crem = 1 / 3; S.emit('lever'); }, 'Palanca de cremalleras a un tercio de la escala.');
  L.push({ in: () => { cap('Conmutador en ARRANQUE MOTOR, 15 segundos como máximo.'); S.emit('click'); }, do: (dt, t) => { S.hold.arrancar = 1; if (cam.p.z > 9) { cam.bob = { y: Math.sin(t * 60) * .0012, r: 0 }; } return S.eng === 'run' || t > 14; } });
  at(1.5, () => { S.hold.arrancar = 0; }, 'El diésel ha prendido.'); at(1.4, () => { env.crem = 0; cam.bob = null; S.emit('lever'); }, 'El regulador toma el mando: se suelta la palanca.');
  walkTo('rearme', 'Dispositivo de bajo nivel de agua.'); at(1.2, () => { env.press.agua = .35; S.emit('click'); }, 'Botón de bajo nivel de agua, rearmado.'); walkTo('motor', 'Motor al ralentí, 275 r.p.m.'); at(1.6);
  walkTo('armario', 'De vuelta a la cabina.', z => z > 1 ? 'De vuelta a la cabina.' : 'Armario eléctrico: interruptor de aislamiento.'); at(1.1, () => { S.aisl = 1; S.emit('clack'); }, 'Aislamiento en MARCHA.');
  walkTo('freno', 'Panel de freno.'); at(.8, () => { S.conm = 1; S.emit('clack'); }, 'Conmutador de control de freno en SERVICIO.');
  walkTo('pupitre', 'Marcha del motor y campo del generador.'); at(.8, () => S.toggle('marcha'), 'Marcha motor, conectada. El campo del generador se deja abierto.');
  /* Carga del freno del tren (pág. 315): campo abierto, inversor en marcha y acelerador al punto 4 para que el compresor rinda */
  walkTo('combinador', 'Carga del freno del tren.'); at(.8, () => S.setRev(1), 'Inversor en ADELANTE.'); at(.6, () => S.setSel(1), 'Selectora en 1. Sin campo no hay tracción.');
  for (let i = 1; i <= 4; i++) at(.45, () => S.setThr(i), i === 1 ? 'Acelerador al punto 4, en vacío: el compresor da más aire.' : '');
  walkTo('pupitre', 'Se afloja el freno automático y sube la presión de la tubería.'); L.push({ do: (dt, t) => { S.hold.aflojar = 1; cap('Tubería de freno: ' + S.tfa.toFixed(1).replace('.', ',') + ' kg/cm², hasta 5.'); return S.tfa > 4.92 || t > 25; } });
  at(.5, () => { S.hold.aflojar = 0; }, 'Tubería cargada.'); walkTo('combinador', 'Acelerador a ralentí.'); for (let i = 3; i >= 0; i--) at(.28, () => S.setThr(i)); at(.5, () => S.setSel(0), 'Selectora en OFF e inversor en NEUTRO.'); at(.5, () => S.setRev(0));
  walkTo('pupitre', 'Campo del generador.'); at(.8, () => S.toggle('campo'), 'Campo generador, conectado.'); walkTo('conducir', 'Todo listo. El tren es tuyo.');
  auto = { L, i: 0, t: 0 }; document.body.classList.add('auto'); encuadra();
}
/* ---------- Piloto automático: la cámara enseña cada mando que toca ---------- */
const PUI = {
  ver(v, s) { if (!pil) return; const fijo = s === 99; if (!fijo && (libre > 0 || cam.p.z > .8 && walk)) return; if (fijo) libre = 0; vuelve = fijo || v === 'conducir' ? 0 : s; if (cam.v !== v) { dedo = null; view(v); } },
  suelta() { if (pil && libre <= 0) vuelve = .8; },
  listo() { return libre > 0 || !walk && cam.p.distanceTo(cam.tp) < .04 && Math.abs(turn(cam.y, cam.ty) - cam.y) < .05 && Math.abs(cam.x - cam.tx) < .05; },
  decir(t, mal) { $('ct').textContent = t; $('cap').classList.toggle('mal', !!mal); },
  mano(id) { if (id === 'hm') env.pedalUp = .25; else env.press[id] = .16; },
  panel(t) { PANEL.pon(t, true); },
  senala(id) { if (!id) return; const o = (cam.p.z > 1 && maq ? maq.pickables : cab.pickables).filter(q => q.userData.ctl === id).pop(); dedo = o ? { o, t: 3.2 } : null; }
};
function pilOn() { if (pil || !S) return; S.hold = {}; crem = null; env.crem = 0; tip.hidden = true; pil = new PILOTO.Piloto(S, PUI); libre = vuelve = 0; setRate(1); $('cs').textContent = 'Tomar el mando'; $('ct').textContent = 'Piloto automático en marcha.'; $('cap').classList.remove('mal'); document.body.classList.add('pil'); $('bpil').hidden = true; encuadra(); if (cam.v !== 'conducir') view('conducir'); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }); } catch (e) { } }
function pilOff(t) { if (!pil) return; pil.suelta(); if (t && !S.done) view('conducir'); pil = null; setRate(1); dedo = null; $('dedo').hidden = true; $('cs').textContent = 'Saltar'; $('cap').classList.remove('mal'); document.body.classList.remove('pil'); $('bpil').hidden = false; encuadra(); gOff = S.vk > 3 || S.done; gi = -1; $('guide').hidden = !!gOff; if (t) { msg('El tren es tuyo. Acelerador en ' + (S.thr || 'ralentí') + ', a ' + Math.round(S.vk) + ' km/h. Pisa el hombre muerto antes de 30 s.'); } }
function setRate(r) { rate = r; $('cx').textContent = '×' + r; }
function pilTick(dt) {
  if (!pil || auto) return; pil.k = rate; pil.tick(dt); if (libre > 0 && (libre -= dt / rate) <= 0 && !pil.id) vuelve = .01; if (vuelve > 0 && !walk && (vuelve -= dt / rate) <= 0 && !pil.id && cam.v !== 'conducir') view('conducir');
  const d = $('dedo'); if (dedo && (dedo.t -= dt) > 0 && !walk) { dedo.o.getWorldPosition(tv).project(cc); const on = tv.z < 1 && Math.abs(tv.x) < .97 && Math.abs(tv.y) < .97; d.hidden = !on; if (on) { d.style.left = zx + (tv.x + 1) / 2 * zw + 'px'; d.style.top = zy + (1 - tv.y) / 2 * zh + 'px'; } } else if (!d.hidden) { dedo = null; d.hidden = true; }
}
$('cx').onclick = () => setRate(rate === 1 ? 2 : rate === 2 ? 4 : 1); $('bpil').onclick = () => { pause(false); pilOn(); };
function autoTick(dt) { const A = auto; if (!A) return; const q = A.L[A.i]; if (!q) { autoEnd(); return; } if (!q.s) { q.s = 1; A.t = 0; q.in && q.in(); } else A.t += dt; if (q.do ? q.do(dt, A.t) : A.t >= q.d) A.i++; }
function autoEnd(skip) {
  if (!auto) return; auto = null; document.body.classList.remove('auto'); encuadra(); S.hold = {}; env.crem = 0; cam.bob = null; extEnd(); W.parked.forEach(m => { m.visible = true; });
  if (skip) { S.mano = 0; S.thr = S.rev = S.sel = 0; S.eq = S.tfa = 5; S.pw.fill(5); S.mr = Math.max(S.mr, 8.6); S.bat = true; for (const k in S.brk) S.brk[k] = true; S.sw.bomba = S.sw.campo = S.sw.marcha = 1; S.aisl = 1; S.conm = 1; S.primed = 1; if (S.eng !== 'run') { S.eng = 'run'; S.rpm = 275; audio.tf = -99; } walk = null; env.paso = env.paso2 = 0; const v = VW('conducir'); cam.v = 'conducir'; cam.p.set(...v.p); cam.tp.copy(cam.p); cam.y = cam.ty = v.y; cam.x = cam.tx = v.x; cam.f = cam.tf = v.f; mark('conducir'); }
  gi = -1; if (quiereP) { quiereP = false; pilOn(); return; } msg('Motor en marcha. Ahora, inversor ADELANTE, selectora en 1 y afloja los frenos.');
}
$('cs').onclick = () => { if (auto) autoEnd(true); else pilOff(1); };
/* ---------- Mandos: qué hace cada pieza ---------- */
const NAME = { thr: 'Acelerador', rev: 'Inversor', sel: 'Selectora', bat: 'Seccionador de batería', aisl: 'Interruptor de aislamiento', cebar: 'Cebado de combustible (mantener)', arrancar: 'Arranque del motor (mantener)', parada: 'Parada motor', faros: 'Luz intensiva de faros', dim: 'Regulación de luz de aparatos', llamada: 'Llamada', reposicion: 'Reposición del relé de tierra', prueba: 'Prueba de luces (mantener)', urg: 'Freno de urgencia', conm: 'Conmutador de control de freno', freno: 'Freno automático: adelante afloja, atrás frena (mantener)', directo: 'Freno directo: adelante afloja, atrás frena (mantener)', rapido: 'Afloje rápido (mantener)', sobrecarga: 'Sobrecarga (mantener)', asfaalarm: 'Alarma ASFA', asfaU: 'Llave ASFA (girar hacia arriba)', asfaD: 'Llave ASFA (girar hacia abajo)', asfaack: 'Reconocimiento ASFA', asfarearm: 'Rearme ASFA', bocina: 'Bocina (mantener)', hm: 'Pedal de hombre muerto', hm2: 'Pulsador de hombre muerto', auxilio: 'Freno de auxilio', calefactor: 'Calefactor', socorro: 'Válvula de socorro', ventana: 'Ventanilla', visor: 'Quitasol', fan: 'Ventilador', flexo: 'Flexo', puerta: 'Puerta', paso: 'Puerta a la sala de máquinas', cremallera: 'Cremalleras', mano: 'Freno de mano', mot: 'Selector de motores', rAgua: 'Rearme de bajo nivel de agua', rAceite: 'Botón de baja presión de aceite', rSobre: 'Palanca de sobrevelocidad' };
const SWN = { portait: 'Luz portait', aparatos: 'Luz de aparatos', discoI: 'Disco señal izquierda', discoD: 'Disco señal derecha', cabina: 'Luz de cabina', antiI: 'Antivaho izquierdo', antiD: 'Antivaho derecho', tenueP: 'Luz tenue posterior', tenueA: 'Luz tenue anterior', bomba: 'B. combustible y control', campo: 'Campo generador', marcha: 'Marcha motor' };
const BRN = { bomba: 'Bomba de combustible', control: 'Control', modulos: 'Control módulos', local: 'Control local', campoAux: 'Campo generador auxiliar', ac: 'Control A.C.', campoGen: 'Campo generador', freno: 'Freno', taco: 'Tacómetro' };
const KEYP = ['DESCONECTADO', 'CONECTADO', 'REBASE AUTORIZADO'];
const POS = { mano: () => S.mano ? 'apretado' : 'suelto', mot: () => ['todos conectados', '1 y 4 fuera', '2 y 5 fuera', '3 y 6 fuera'][S.mot], rAgua: () => S.trpA ? 'disparado' : 'armado', rAceite: () => S.trpO ? 'disparado' : 'armado', rSobre: () => S.trpS ? 'disparada' : 'armada', cremallera: () => S.eng === 'run' ? (env.crem < -.02 ? 'cortando inyección' : Math.round(S.rpm) + ' r.p.m.') : env.crem > .02 ? Math.round(env.crem * 100) + ' % de la escala' : 'en cero', asfaU: () => KEYP[S.asfa.key], asfaD: () => KEYP[S.asfa.key], thr: () => S.thr === -1 ? 'PARAR' : S.thr === 0 ? 'RALENTÍ' : S.sel === -1 ? 'freno ' + S.thr.toFixed(1) : 'punto ' + S.thr, rev: () => ['ATRÁS', 'NEUTRO', 'ADELANTE'][S.rev + 1], sel: () => ['B', 'OFF', '1'][S.sel + 1], bat: () => S.bat ? 'cerrado' : 'abierto', aisl: () => S.aisl ? 'MARCHA' : 'ARRANQUE-AISLAMIENTO', conm: () => ['AISLAMIENTO', 'SERVICIO', 'NEUTRO'][S.conm], faros: () => ['posterior', 'apagada', 'anterior'][S.faros + 1], dim: () => Math.round(S.dim * 100) + ' %', auxilio: () => S.auxilio ? 'AUXILIO' : 'normal', urg: () => S.urg ? 'aplicado' : 'sin aplicar' };
function label(id) { if (id.startsWith('sw:')) { const k = id.slice(3); return SWN[k] + ': ' + (S.sw[k] ? 'conectado' : 'desconectado'); } if (id.startsWith('brk:')) { const k = id.slice(4); return 'Disyuntor ' + BRN[k] + ': ' + (S.brk[k] ? 'ON' : 'OFF'); } return NAME[id] + (POS[id] ? ': ' + POS[id]() : ''); }
const HOLD = { cebar: 'cebar', arrancar: 'arrancar', prueba: 'prueba', rapido: 'rapido', sobrecarga: 'sobrecarga', bocina: 'bocina' };
const click = () => S.emit('click');
const TAP = { mano: () => S.toggleMano(), mot: () => S.setMot(), rAgua: () => S.rearm('trpA'), rAceite: () => S.rearm('trpO'), rSobre: () => { if (S.trpS) S.emit('lever'); S.rearm('trpS'); }, bat: () => S.toggleBat(), aisl: () => { S.aisl ^= 1; S.emit('clack'); }, parada: () => S.stopButton(), faros: () => { S.faros = S.faros === 0 ? 1 : S.faros === 1 ? -1 : 0; click(); }, dim: () => { S.dim = S.dim >= 1 ? 0 : Math.min(1, S.dim + .2); click(); }, llamada: click, reposicion: () => S.resetGround(), urg: () => S.toggleUrg(), conm: () => { S.conm = (S.conm + 1) % 3; S.emit('clack'); }, asfaack: () => S.asfaAck(), asfarearm: () => S.asfaRearm(), asfaalarm: () => S.asfaAlarm(), asfaU: () => S.asfaKey(-1), asfaD: () => S.asfaKey(1), hm: dead, hm2: dead, auxilio: () => { S.auxilio ^= 1; S.emit('clack'); S.msg(S.auxilio ? 'Auxilio: el freno directo manda ahora sobre locomotora y tren.' : 'Freno de auxilio en posición normal.'); }, calefactor: () => { S.heater ^= 1; click(); }, socorro: () => S.toggleSocorro(), ventana: () => { env.win ^= 1; S.emit('lever'); }, visor: () => { env.visor = !env.visor; click(); }, fan: () => { env.fan ^= 1; click(); }, puerta: () => { if (!env.door && S.vk > 3) { S.msg('No se abre la puerta en marcha.', 1); S.emit('blocked'); return; } env.door ^= 1; S.emit('clunk'); }, flexo: () => { env.flexo ^= 1; click(); }, paso: () => { if (!walk) { needMaq(); env.paso ^= 1; S.emit('clunk'); } } };
/* Palanca de cremalleras. En marcha: mantener la adelanta, arrastrar la gradúa y al soltar la recoge el regulador. Parado: se queda donde se deja */
let crem = null, cremHint = false;
function cremDown(k) { crem = { k: !!k, x0: env.crem, d: 0, t: 0, drag: false }; S.emit('lever'); }
function cremDrag(d) { if (!crem) return; crem.d += d; if (Math.abs(crem.d) > 10) crem.drag = true; if (crem.drag) env.crem = clamp(crem.x0 + crem.d / 150, S.eng === 'run' ? -1 : 0, 1); }
function cremUp() { if (!crem) return; const c = crem; crem = null; if (S.eng !== 'run' && !c.drag && c.t < .5) env.crem = env.crem > .02 ? 0 : 1 / 3; S.emit('lever'); }
function cremTick(dt) {
  if (auto) { crem = null; S.crem = 0; return; } const run = S.eng === 'run';
  if (crem) { crem.t += dt; if (run && !crem.drag) env.crem = Math.min(.8, Math.max(0, env.crem) + dt * .5); }
  else if (run && env.crem) { env.crem -= Math.sign(env.crem) * dt * 2.5; if (Math.abs(env.crem) < .06) env.crem = 0; }
  if (!run && env.crem < 0) env.crem = 0; S.crem = run ? env.crem : 0;
  for (const q of ptr.values()) if (q.id === 'cremallera') showTip(q.id, q.x, q.y);
  if (run && !cremHint && !walk && cam.p.z > 10) { cremHint = true; msg('Mantén pulsada la palanca de cremalleras, o arrástrala a la derecha, y el motor se acelera. Al soltarla, vuelve al ralentí.'); }
}
function dead() { S.deadman(); env.pedalUp = .25; }
function press(id) { if (!running || paused || pil) return; audio.c && audio.c.state === 'suspended' && audio.c.resume(); if (id.startsWith('sw:')) S.toggle(id.slice(3)); else if (id.startsWith('brk:')) S.toggleBrk(id.slice(4)); else if (HOLD[id]) { S.hold[HOLD[id]] = 1; S.emit('click'); } else if (TAP[id]) { TAP[id](); env.press[id] = .16; } }
function release(id) { if (S && HOLD[id]) S.hold[HOLD[id]] = 0; }
function stepL(id, d) { if (!running || paused || pil) return; if (id === 'thr') S.setThr(S.sel === -1 ? clamp(S.thr + d * .5, 0, 8) : S.thr + d < 0 ? 0 : S.thr + d); else if (id === 'rev') S.setRev(S.rev + d); else if (id === 'sel') S.setSel(S.sel + d); }
/* ---------- Puntero: mirar, pulsar y arrastrar ---------- */
const ray = new T.Raycaster(), m2 = new T.Vector2(), ptr = new Map(); let hov = null, pinch = 0;
function pickAt(x, y) { const r = cv.getBoundingClientRect(); m2.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(m2, cc); const h = ray.intersectObjects(cam.p.z > 1 && maq ? maq.pickables : cab.pickables, false); return h.length && h[0].distance < 2.4 ? h[0].object.userData.ctl : null; }
const tip = $('tip'); function showTip(id, x, y) { if (!id) { tip.hidden = true; return; } tip.textContent = label(id); tip.hidden = false; const w = tip.offsetWidth; tip.style.left = clamp(x - w / 2, 8, innerWidth - w - 8) + 'px'; tip.style.top = Math.max(64, y - 52) + 'px'; }
cv.addEventListener('pointerdown', e => { if (!running || auto) return; cv.setPointerCapture(e.pointerId); let id = pickAt(e.clientX, e.clientY); if (pil) { if (id) showTip(id, e.clientX, e.clientY); id = null; if (!pil.id) libre = Math.max(libre, 8); } const p = { id, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, acc: 0, mv: 0 }; ptr.set(e.pointerId, p); if (id) { if (id === 'cremallera') { if (!paused) cremDown(); } else if (HOLD[id]) press(id); showTip(id, e.clientX, e.clientY); } if (ptr.size === 2) pinch = 0; });
cv.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) { if (running && !auto && e.pointerType === 'mouse') { hov = pickAt(e.clientX, e.clientY); cv.style.cursor = hov ? 'pointer' : 'grab'; showTip(hov, e.clientX, e.clientY); } return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.mv += Math.abs(dx) + Math.abs(dy);
  if (p.id === 'thr' || p.id === 'rev' || p.id === 'sel') { p.acc += (p.id === 'thr' ? -1 : p.id === 'sel' ? 1 : 1) * dx + (p.id === 'thr' ? dy : -dy) * .8; const st = 24; while (Math.abs(p.acc) > st) { const d = Math.sign(p.acc); p.acc -= d * st; stepL(p.id, d); } showTip(p.id, e.clientX, e.clientY); return; }
  if (p.id === 'freno' || p.id === 'directo') { const d = e.clientY - p.y0, f = d > 14, a = d < -14; if (p.id === 'freno') { S.hold.frenar = f; S.hold.aflojar = a; } else { S.hold.dirAp = f; S.hold.dirAf = a; } return; }
  if (p.id === 'cremallera') { cremDrag(dx - dy * .4); showTip(p.id, e.clientX, e.clientY); return; }
  if (p.id && HOLD[p.id]) return;
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.tf = clamp(cam.tf * pinch / d, 12, 82); pinch = d; return; }
  if (p.mv > 6 || !p.id) { const k = cam.f / 64 * .0036; cam.ty += dx * k; cam.tx = clamp(cam.tx + dy * k, -1.45, 1); if (p.mv > 8) showTip(null); }
});
let tapT = 0, tapX = 0, tapY = 0;
function dbl(x, y) { const n = performance.now(), hit2 = n - tapT < 330 && Math.hypot(x - tapX, y - tapY) < 30; tapT = hit2 ? 0 : n; tapX = x; tapY = y; if (!hit2) return; const f0 = VW(cam.v).f; if (cam.tf < f0 * .75) { view(cam.v); return; } pickAt(x, y); const d = ray.ray.direction; let yw = Math.atan2(-d.x, -d.z); while (yw - cam.y > PI) yw -= 2 * PI; while (cam.y - yw > PI) yw += 2 * PI; cam.ty = yw; cam.tx = Math.asin(clamp(d.y, -1, 1)); cam.tf = f0 * .42; }
const up = e => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (!p.id && p.mv < 12) dbl(e.clientX, e.clientY); if (p.id) { release(p.id); if (p.id === 'cremallera') { cremUp(); showTip(null); return; } if (p.id === 'freno') S.hold.frenar = S.hold.aflojar = 0; if (p.id === 'directo') S.hold.dirAp = S.hold.dirAf = 0; if (p.mv < 9 && !HOLD[p.id]) { if (/^(thr|rev|sel)$/.test(p.id)) { const r = cv.getBoundingClientRect(), o = { thr: cab.P.hThr, rev: cab.P.hRev, sel: cab.P.hSel }[p.id]; o.children[1].getWorldPosition(tv); tv.project(cc); const right = e.clientX > r.left + (tv.x + 1) / 2 * r.width; stepL(p.id, p.id === 'thr' ? (right ? -1 : 1) : (right ? 1 : -1)); } else press(p.id); showTip(p.id, e.clientX, e.clientY); } if (e.pointerType !== 'mouse') setTimeout(() => showTip(null), 1300); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { if (!ptr.size) showTip(null); });
cv.addEventListener('wheel', e => { e.preventDefault(); if (!running || auto) return; const id = pickAt(e.clientX, e.clientY), d = e.deltaY < 0 ? 1 : -1; if (/^(thr|rev|sel)$/.test(id)) { stepL(id, d); showTip(id, e.clientX, e.clientY); } else cam.tf = clamp(cam.tf - d * 3, 12, 82); }, { passive: false });
/* ---------- Teclado ---------- */
const KD = { KeyW: () => stepL('thr', 1), KeyS: () => stepL('thr', -1), KeyR: () => stepL('rev', 1), KeyF: () => stepL('rev', -1), KeyT: () => stepL('sel', 1), KeyG: () => stepL('sel', -1), Space: dead, KeyQ: () => press('asfaack'), Backspace: () => press('urg'), KeyL: () => press('faros'), KeyM: () => { S.wiper ^= 1; click(); }, KeyP: () => pause(), Digit1: () => view('conducir'), Digit2: () => view('pupitre'), Digit3: () => view('combinador'), Digit4: () => view('freno'), Digit5: () => view('asfa'), Digit6: () => view('armario'), Digit7: () => view('puerta'), Digit8: () => view('ayudante'), Digit9: () => view('pasillo'), Digit0: () => view('motor') };
const KH = { KeyX: 'frenar', KeyZ: 'aflojar', KeyV: 'dirAp', KeyC: 'dirAf', KeyB: 'bocina' };
addEventListener('keyup', e => { if (e.code === 'KeyK' && crem && crem.k) cremUp(); });
addEventListener('keydown', e => { if (!running || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyI' && !auto && !e.repeat) { PANEL.abre(); return; } if (PANEL.grande) { if (e.code === 'Escape') PANEL.agranda(false); return; } if (paused && e.code !== 'KeyP') return; if (auto && e.code !== 'KeyP') { if (e.code === 'Escape') autoEnd(true); return; } if (pil && e.code !== 'KeyP' && !/^Digit/.test(e.code)) { if (e.code === 'Escape') pilOff(1); return; } if (pil && e.code !== 'KeyP') { if (pil.id || walk) return; libre = 20; vuelve = 0; } if (e.code === 'KeyK' && cam.p.z > 10) { if (!crem && !e.repeat) cremDown(true); return; } if (KH[e.code]) { S.hold[KH[e.code]] = 1; e.preventDefault(); return; } if (KD[e.code]) { e.preventDefault(); if (!e.repeat || e.code === 'KeyW' || e.code === 'KeyS') KD[e.code](); } });
addEventListener('keyup', e => { if (S && KH[e.code]) S.hold[KH[e.code]] = 0; });
addEventListener('blur', () => { if (S && !auto) S.hold = {}; });
document.querySelectorAll('[data-hold]').forEach(b => { const k = b.dataset.hold, on = e => { e.preventDefault(); if (running && !paused) { S.hold[k] = 1; b.classList.add('on'); } }, off = () => { if (S) S.hold[k] = 0; b.classList.remove('on'); }; b.addEventListener('pointerdown', on); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, off); b.addEventListener('keydown', e => { if (e.key === 'Enter') on(e); }); b.addEventListener('keyup', off); b.addEventListener('contextmenu', e => e.preventDefault()); });
const ACT = { thrU: () => stepL('thr', 1), thrD: () => stepL('thr', -1), hm: dead, ack: () => press('asfaack'), revU: () => stepL('rev', 1), revD: () => stepL('rev', -1), selU: () => stepL('sel', 1), selD: () => stepL('sel', -1) };
document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => running && !paused && ACT[b.dataset.act]()));
document.querySelectorAll('#views button').forEach(b => b.addEventListener('click', () => { if (pil) { if (pil.id || walk) return; libre = 20; vuelve = 0; } view(b.dataset.v); }));
/* ---------- Avisos y guía ---------- */
let msgT = 0; function msg(t, bad) { const m = $('msg'); m.textContent = t; m.classList.toggle('bad', !!bad); m.hidden = false; msgT = 5.5 + t.length * .03; }
const GUIDE = [
  ['Cierra el seccionador de batería.', s => s.bat, 'armario', 'cold'], ['Pon en ON los nueve disyuntores de la zona negra.', s => Object.values(s.brk).every(x => x), 'armario', 'cold'],
  ['En el pupitre, conecta B. COMBUSTIBLE Y CONTROL (hacia abajo).', s => s.sw.bomba, 'pupitre'], ['En el motor, mantén CEBADO hasta que el cristal de retorno quede sin burbujas (unos 6 s).', s => s.primed >= 1 || s.eng === 'run', 'mando', 'cold'], ['Mantén ARRANQUE MOTOR hasta que el diésel prenda (15 s como máximo).', s => s.eng === 'run', 'mando', 'cold'],
  ['Pasa el interruptor de aislamiento a MARCHA.', s => s.aisl === 1, 'armario'], ['Conmutador de control de freno en SERVICIO (S).', s => s.conm === 1, 'freno', 'cold'], ['Conecta CAMPO GEN. y MARCHA MOTOR.', s => s.sw.campo && s.sw.marcha, 'pupitre'],
  ['Inversor en ADELANTE.', s => s.rev === 1, 'combinador', 0, 'R'], ['Selectora en 1.', s => s.sel === 1, 'combinador', 0, 'T'], ['Afloja el freno automático hasta 5 kg/cm² en la tubería.', s => s.tfa > 4.85, 'freno', 0, 'mantén Z'], ['Afloja el freno directo: cilindro a cero.', s => s.dir < .1 && s.bc < .3, 'freno', 0, 'mantén C'],
  ['Acelerador al punto 1 y sube muesca a muesca mirando el amperímetro.', s => s.vk > 3, 'conducir', 0, 'W']];
let gi = -1, gOff = false, fOff = null, fTx = '';
/* ---------- Escenarios ---------- */
let caso = null, pistaT = 0, prog = {}; try { prog = JSON.parse(localStorage.getItem('esc319') || '{}') || {}; } catch (e) { }
const escSel = () => { const e = document.querySelector('input[name=esc]:checked'); return ESC.get(e ? e.value : 'rampa'); };
function escLista() {
  const g = opt('grupo'), q = escSel().id, L = ESC.LISTA.filter(e => e.g === g), el = L.some(e => e.id === q) ? q : L[0].id;
  $('el').innerHTML = L.map(e => { const r = prog[e.id]; return `<label><input type="radio" name="esc" value="${e.id}"${e.id === el ? ' checked' : ''}>${e.t}<small>${e.d}</small><small class="pg">${e.min} min${e.lluvia ? ', con lluvia' : ''}${r && +r.n >= 0 ? `. <b>${r.n >= 50 ? 'Superado' : 'Intentado'}${r.e ? ' en examen' : ''}, ${+r.n}</b>` : ''}</small></label>`; }).join(''); escNota();
}
function escNota() { const e = escSel(); $('en').hidden = !(opt('modo') === 'esc' && opt('con') === 'pil' && !e.demo); $('go').textContent = opt('modo') === 'esc' ? 'Empezar el escenario' : 'Subir a la cabina'; }
document.querySelectorAll('input[name=grupo]').forEach(e => e.addEventListener('change', escLista)); $('menu').addEventListener('change', escNota); escLista();
const marca = v => v === null ? ['', ''] : v >= .99 ? ['si', 'Cumplido: '] : v <= 0 ? ['no', 'Fallado: '] : ['ca', 'A medias: '];
function escGuia() {
  const E = caso.E, G = $('guide'), ver = !caso.examen || pistaT > 0, h = caso.guia(pistaT > 0); G.hidden = false; G.classList.toggle('av', !!S.fault); $('gn').textContent = E.t; const t = ver ? h[0] : E.d; if ($('gt').textContent !== t) $('gt').textContent = t; $('gv').hidden = !ver; $('gv').dataset.v = h[1]; $('gp').hidden = !(caso.examen || E.ciego) || pistaT > 0;
  const q = caso.lista().map(([a, v]) => { const [c, x] = marca(v); return `<li class="${c}"><span class="oc">${x}</span>${a}</li>`; }).join(''); if ($('gl').dataset.q !== q) { $('gl').dataset.q = q; $('gl').innerHTML = q; }
}
function escTick(dt) { if (!caso || caso.fin) return; if (pistaT > 0) pistaT -= dt; if (caso.tick(dt)) escFin(); }
function escFin() {
  const E = caso.E, P = caso.piloto, n = caso.nota, bien = caso.fin === 'ok' && n >= 50; if (!P) { const r = prog[E.id]; if (!r || n >= r.n) { prog[E.id] = { n, e: caso.examen ? 1 : 0 }; try { localStorage.setItem('esc319', JSON.stringify(prog)); } catch (e) { } } }
  $('ft').textContent = P ? 'Así se hace' : bien ? n >= 90 ? 'Muy bien hecho' : 'Superado' : 'Todavía no'; $('fn').textContent = P ? E.t : `${E.t}: ${n} de 100${caso.X.pistas ? `, con ${caso.X.pistas} ${caso.X.pistas > 1 ? 'pistas' : 'pista'}` : ''}`; $('fl').innerHTML = caso.notas.map(([a, v]) => { const [c, x] = marca(v); return `<li class="${c}"><span class="oc">${x}</span>${a}</li>`; }).join('');
  $('fr').textContent = E.res && !P ? E.res(S, caso.X) : ''; $('fa').textContent = E.ap; $('f1').textContent = P ? 'Ahora tú' : 'Repetir'; const L = ESC.LISTA, k = L[(L.indexOf(E) + 1) % L.length]; $('f2').textContent = 'Siguiente: ' + k.t; $('f2').dataset.k = k.id;
  paused = true; if (audio.c) audio.c.suspend(); setTimeout(() => { $('fe').hidden = false; $('f1').focus({ preventScroll: true }); }, 500);
}
function escVa(id, tu) { $('fe').hidden = true; const e = ESC.get(id); $('gr_' + e.g).checked = true; escLista(); document.querySelector(`input[name=esc][value=${id}]`).checked = true; if (tu) $('m1').checked = true; running = false; paused = false; if (audio.c) audio.c.resume(); $('go').onclick(); }
$('f1').onclick = () => escVa(caso.E.id, true); $('f2').onclick = () => escVa($('f2').dataset.k); $('f3').onclick = () => { $('fe').hidden = true; $('again').onclick(); };
$('f4').onclick = () => { $('fe').hidden = true; gOff = true; $('guide').hidden = true; S.o.tope = 0; pause(false); }; $('gp').onclick = () => { if (caso) { caso.X.pistas++; pistaT = 10; escGuia(); } };
function guide() {
  if (caso && !caso.fin) { escGuia(); return; }
  const F = S.fault, H = F && !auto && S.help(); $('guide').classList.toggle('av', !!H);
  if (H) { if (fOff === F) { $('guide').hidden = true; return; } if (H[0] !== fTx) { fTx = H[0]; $('gt').textContent = H[0]; $('gn').textContent = 'Avería'; $('gv').dataset.v = H[1]; } $('guide').hidden = false; return; }
  if (fTx) { fTx = ''; gi = -1; $('guide').hidden = gOff; }
  if (gOff) return; let i = GUIDE.findIndex(g => !(g[3] === 'cold' && !S.o.cold) && !g[1](S)); if (S.vk > 3) { gOff = true; $('guide').hidden = true; msg('En marcha. Pisa el hombre muerto (Espacio) antes de cada 30 s y reconoce el ASFA (Q) en 3 s.'); return; } if (i !== gi) { gi = i; if (i < 0) return; const L = GUIDE.filter(g => !(g[3] === 'cold' && !S.o.cold)); $('gt').textContent = GUIDE[i][0] + (GUIDE[i][4] && !touch ? ' Tecla: ' + GUIDE[i][4] + '.' : ''); $('gn').textContent = (L.indexOf(GUIDE[i]) + 1) + ' de ' + L.length; $('gv').dataset.v = GUIDE[i][2]; } }
$('gv').onclick = () => view($('gv').dataset.v); $('gx').onclick = () => { if (caso && !caso.fin) { const c = $('guide').classList.toggle('min'); $('gx').textContent = c ? 'Mostrar' : 'Ocultar'; return; } if (S && S.fault && fTx) fOff = S.fault; else gOff = true; $('guide').hidden = true; };
/* ---------- Inicio y pausa ---------- */
function opt(n) { return document.querySelector(`input[name=${n}]:checked`).value; }
$('go').onclick = async () => {
  const b = $('go'), E = opt('modo') === 'esc' ? escSel() : null; b.disabled = true; mode = E && E.lluvia ? 'lluvia' : opt('cielo'); const t = opt('tren'), tr = E ? E.tren : { sola: [0, 0], medio: [420, 7], pesado: [800, 12] }[t]; caso = null; pistaT = 0;
  S = new Sim({ tons: tr[0], wagons: tr[1], cold: E ? !!E.fria : opt('arr') !== 'listo', rain: mode === 'lluvia', deadman: $('ohm').checked, faults: E ? '' : $('ofa').value }); $('bar').hidden = false;
  if (mode === 'noche') { S.faros = 1; S.sw.aparatos = S.sw.portait = 1; } const p = x => { $('bar').firstElementChild.style.width = x * 100 + '%'; };
  if (!audio.ok) { b.textContent = 'Preparando el sonido'; try { await audio.start(p); } catch (e) { console.warn(e); } } if (audio.ok) { const rq = opt('son') === 'real'; if (rq && !audio.rec) b.textContent = 'Cargando las grabaciones'; await audio.choose(rq, p); if (rq && !audio.real) setTimeout(() => S.msg('No se han podido cargar las grabaciones: suena el motor sintetizado.', 1), 1500); } b.textContent = 'Preparando la cabina'; try { await Promise.race([Promise.all(['600 20px "Archivo Narrow"', '700 20px "Archivo Narrow"', '800 20px Archivo'].map(f => document.fonts.load(f))), new Promise(f => setTimeout(f, 2500))]); } catch (e) { } await new Promise(f => setTimeout(f, 30));
  init(); const conP = opt('con') === 'pil' && !(E && !E.demo), onEng = !E && (opt('arr') === 'motor' || conP && opt('arr') === 'frio'); if (E) { caso = new ESC.Prueba(E, S, { examen: opt('ayu') === 'ex', piloto: conP }); } pilOff(); quiereP = conP && onEng; if (onEng) try { await EXT.load(); } catch (e) { console.warn(e); } auto = walk = null; env.ext = null; fOff = null; fTx = ''; if (W) extEnd(); document.body.classList.remove('auto'); env.paso = env.paso2 = env.crem = 0; cam.bob = null; cam.p.set(...V.conducir.p); if (onEng) needMaq(); setMode(); W.boot = true; frame0(); W.boot = false; probe(); frame0(); CAB.drawSheet(cab, LINE);
  gi = -1; gOff = false; $('guide').hidden = false; $('menu').hidden = true; document.body.classList.add('run'); b.disabled = false; escNota(); $('bar').hidden = true; $('guide').classList.remove('min'); $('guide').classList.toggle('bajo', !!(E && E.via)); $('guide').style.setProperty('--gb', Math.round(innerHeight - $('views').getBoundingClientRect().top) + 'px'); $('gx').textContent = E ? 'Ocultar' : 'Quitar guía'; $('gv').hidden = false; $('gp').hidden = true; $('gl').innerHTML = $('gl').dataset.q = ''; running = true; paused = false; encuadra(); view('conducir'); if (onEng) autoStart(); else if (conP) pilOn(); else if (S.o.cold) view('armario'); last = performance.now(); if (!loopOn) { loopOn = true; requestAnimationFrame(loop); } window.__s = S; if (E) { if (!conP) { guide(); msg(caso.examen ? 'Modo examen: sin instrucciones. Cada pista resta 5 puntos.' : 'Sigue los pasos del recuadro. «Ver el mando» te lleva a él.'); } } else if (!onEng && !conP) msg(touch ? 'Doble toque sobre un panel para acercarlo; otro doble toque para volver.' : 'Doble clic sobre un panel para acercarlo; otro doble clic para volver.');
};
function pause(f) { if (!running || !$('fe').hidden) return; paused = f === undefined ? !paused : f; $('pause').hidden = !paused; if (audio.c) paused ? audio.c.suspend() : audio.c.resume(); last = performance.now(); }
$('bp').onclick = () => pause(); $('res').onclick = () => pause(false); $('again').onclick = () => { pause(false); running = false; document.body.classList.remove('run'); $('menu').hidden = false; $('done').hidden = true; caso = null; escLista(); encuadra(); if (audio.ok) audio.out.gain.value = 0; };
$('vol').oninput = e => { audio.vol = +e.target.value; }; $('dx').onclick = () => { $('done').hidden = true; };
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) pause(true); });
/* ---------- Render ---------- */
const low = touch || (navigator.hardwareConcurrency || 8) < 5;
let post = null, hq = true;
function init() {
  if (!R) { R = new T.WebGLRenderer({ canvas: cv, antialias: !hq, powerPreference: 'high-performance' }); R.useLegacyLights = true; R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.autoClear = false; }
  hq = opt('cal') === 'alta' && R.capabilities.isWebGL2 && !!(R.extensions.get('EXT_color_buffer_float') || R.extensions.get('EXT_color_buffer_half_float')); R.toneMapping = hq ? T.NoToneMapping : T.ACESFilmicToneMapping; if (hq && !post) post = new Post319(R, low); if (!hq) post = null; if (post) post.fx = fx;
  if (!cab) cab = CAB.build(R, { low: low || !hq, paint: 'verde' }); if (!W) W = WORLD.build(R, low); resize();
}
/* Sonda: se captura el exterior y luego la cabina iluminada por él; así rebotan el azul, la madera y la luz de las lunas */
let probeW, probeC, camW, camC, pm;
function probe() {
  const o = { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }; if (!probeW) { probeW = new T.WebGLCubeRenderTarget(256, o); probeC = new T.WebGLCubeRenderTarget(256, o); camW = new T.CubeCamera(1, 5000, probeW); camC = new T.CubeCamera(.03, 30, probeC); pm = new T.PMREMGenerator(R); }
  const tm = R.toneMapping, ac = R.autoClear, P = cab.P, h0 = P.hemi.intensity; R.toneMapping = T.NoToneMapping; R.autoClear = true;
  camW.position.copy(wc.position); camW.quaternion.copy(wq); camW.updateMatrixWorld(true); W.sky.position.copy(wc.position); W.rain.visible = false; camW.update(R, W.scene); W.rain.visible = env.rain;
  camC.position.set(.35, 1.32, -.62); camC.updateMatrixWorld(true); cab.scene.background = probeW.texture; cab.scene.backgroundIntensity = env.night > .5 ? 1 : 1.9; cab.scene.environment = null; P.hemi.intensity = h0 * 2.4; const hid = P.rain.map(r => r.m.visible); P.rain.forEach(r => r.m.visible = false);
  for (let i = 0; i < 3; i++) { R.shadowMap.needsUpdate = true; camC.update(R, cab.scene); const t = pm.fromCubemap(probeC.texture); const old = cab.env; cab.env = t; cab.scene.environment = t.texture; if (old) old.dispose(); P.hemi.intensity = 0; }
  P.hemi.intensity = h0 * .12; P.rain.forEach((r, i) => r.m.visible = hid[i]); cab.scene.background = null; R.toneMapping = tm; R.autoClear = ac; R.setRenderTarget(null);
}
const wq = new T.Quaternion();
/* Resolución: de cerca manda la nitidez; si falta fluidez se quitan antes los efectos que los píxeles */
const dpr = devicePixelRatio || 1, RMAX = Math.min(dpr, low ? 2 : 2), RMIN = Math.min(dpr, low ? 1.35 : 1), RNEAR = Math.min(dpr, low ? 2.25 : 2.5), NEAR = /^(pupitre|combinador|freno|asfa|armario)$/;
let ratio = RMAX, fx = 2, applied = 0;
const wantRatio = () => Math.max(ratio, NEAR.test(cam.v) || cam.tf < 34 ? RNEAR : 0);
/* Con el panel «Por dentro» abierto, la cabina se dibuja en el hueco que queda libre: a su izquierda en horizontal, debajo en vertical */
function encuadra() {
  const H = innerHeight, A = innerWidth; zx = zy = 0; zw = A; zh = H; if (PANEL.on && PANEL.grande) { zx = parseFloat(cv.style.left) || 0; zy = parseFloat(cv.style.top) || 0; zw = parseFloat(cv.style.width) || A; zh = parseFloat(cv.style.height) || H; return; } if (PANEL.on && running && !auto) { const p = $('pan'); if (A > H) zw = A - p.offsetWidth; else { zy = p.offsetTop + p.offsetHeight; zh = Math.max(140, H - zy - $('views').offsetHeight - (pil ? 158 : $('pad').offsetHeight)); } }
  Object.assign(cv.style, { left: zx + 'px', top: zy + 'px', width: zw + 'px', height: zh + 'px' }); resize(); if (R && running && !auto && !walk) { const l = libre, u = vuelve; view(cam.v); libre = l; vuelve = u; }
}
PANEL.inicia(); PANEL.congela = () => PANEL.grande && !pil; let sil = false;   // en grande tapa la cabina: si conduces tú, el tren espera
PANEL.alCambiar = () => { encuadra(); const q = PANEL.congela(); if (q !== sil) { sil = q; if (S) for (const k in S.hold) S.hold[k] = 0; if (audio.c && !paused) q ? audio.c.suspend() : audio.c.resume(); } };
function resize() { if (!R) return; const w = zw, h = zh, ratio = applied = wantRatio(); R.setPixelRatio(ratio); R.setSize(w, h, false); if (post) post.size(w * ratio | 0, h * ratio | 0); wc.aspect = cc.aspect = w / h; }
addEventListener('resize', encuadra);
let expo = 1;
function setMode() { W.setEnv(mode); env.night = W.night; env.rain = mode === 'lluvia'; for (const r of cab.P.rain) { r.m.visible = env.rain; r.c.getContext('2d').clearRect(0, 0, 512, 384); } const P = cab.P, n = mode === 'noche', l = mode === 'lluvia', e = mode === 'tarde'; P.hemi.intensity = n ? .16 : l ? .55 : e ? .42 : .6; P.sun.intensity = n ? .05 : l ? .1 : e ? 3.4 : 4.2; P.sun.color.set(e ? 0xffa860 : 0xfff0d8); P.fill.intensity = n ? .01 : .12; const ei = n ? 2.2 : l ? 2.9 : e ? 2.6 : 2.5; cab.scene.traverse(o => { if (o.isMesh && o.material && 'envMapIntensity' in o.material) o.material.envMapIntensity = ei; }); P.gl.envMapIntensity = n ? .8 : .85; P.gm.envMapIntensity = n ? .8 : 1.3; for (const g of P.glass) g.material.opacity = n ? .05 : l ? .4 : .6; expo = n ? 1.15 : l ? 1.05 : 1; R.toneMappingExposure = expo * .8; R.shadowMap.needsUpdate = true; }
const tv = new T.Vector3(), eu = new T.Euler(0, 0, 0, 'YXZ'), q0 = {}, q1 = {}; let shT = 0, shHot = 1; const sunP = new T.Vector3();
function frame0() { render(0); render(0); }
function render(dt) {
  walkTick(dt);
  const v = S.vk, t = S.t, k = Math.min(1, dt * 6), am = reduce ? .15 : 1; cam.p.lerp(cam.tp, k); cam.y += (cam.ty - cam.y) * k * 1.3; cam.x += (cam.tx - cam.x) * k * 1.3; cam.f += (cam.tf - cam.f) * k;
  const port = zh > zw ? 1.22 : 1, fov = Math.min(95, cam.f * port); wc.fov = cc.fov = fov; wc.updateProjectionMatrix(); cc.updateProjectionMatrix();
  const sw = am * Math.min(1, v / 90), n1 = Math.sin(t * 5.1) * .6 + Math.sin(t * 8.7 + 1) * .4, n2 = Math.sin(t * 6.3 + 2) * .6 + Math.sin(t * 11.1) * .4, er = am * (S.eng === 'run' ? .00035 + .0004 * S.nEff / 8 : S.eng === 'crank' ? .0015 : 0) * Math.sin(t * 47);
  cc.position.copy(cam.p); cc.position.y += n1 * .0035 * sw + er + (cam.bob ? cam.bob.y : 0); cc.position.x += n2 * .003 * sw; cc.position.z += clamp(S.a * am, -1, 1) * .02; if (cam.golpe > .01) { cam.golpe *= Math.exp(-dt * 5); cc.position.y += Math.sin(t * 71) * .005 * cam.golpe * am; cc.position.z += Math.sin(t * 53) * .004 * cam.golpe * am; } cc.rotation.set(cam.x, cam.y, n2 * .0012 * sw + (cam.bob ? cam.bob.r : 0), 'YXZ');
  WORLD.at(S.s, 0, q0); WORLD.at(S.s + 9, 0, q1); const h = Math.atan2(q1.x - q0.x, -(q1.z - q0.z)), pitch = LINE.gradeAt(S.s) / 1000, cur = LINE.curvAt(S.s);
  eu.set(pitch + n1 * .0012 * sw, -h + n2 * .0012 * sw, -clamp(cur * v * v * .004, -.05, .05) + n2 * .002 * sw, 'YXZ'); const Q = wq.setFromEuler(eu); wc.position.copy(cc.position); wc.position.y += 1.62; wc.position.applyQuaternion(Q); wc.position.x += q0.x; wc.position.y += q0.y; wc.position.z += q0.z; wc.quaternion.copy(Q).multiply(cc.quaternion); wc.updateMatrixWorld(); cc.updateMatrixWorld();
  tv.copy(W.sd).applyQuaternion(Q.clone().invert()); cab.P.sun.position.copy(cab.P.sun.target.position).addScaledVector(tv, 6); const tun = 1; if ((shT -= dt) <= 0 && (tv.dot(sunP) < .99998 || shHot > 0)) { R.shadowMap.needsUpdate = true; shT = .1; sunP.copy(tv); } shHot -= dt;
  W.update(S, wc, dt); CAB.update(cab, S, Math.max(dt, .0001), env); if (!env.ext) { const nu = R.shadowMap.needsUpdate; R.shadowMap.needsUpdate = false; mirrors(Q); R.shadowMap.needsUpdate = nu; }
  if (env.ext) { extRender(Q, dt); return; }
  const sm = R.shadowMap.needsUpdate; R.shadowMap.needsUpdate = false; if (post) post.begin(); else R.setRenderTarget(null); R.clear(); const inM = cam.p.z > 1 && cab.P.paso.rotation.y > -.02, seeM = maq && (cam.p.z > .8 || cab.P.paso.rotation.y < -.01); if (!inM) R.render(W.scene, wc); R.clearDepth(); if (seeM) { cc.updateMatrixWorld(); MAQ.update(maq, S, Math.max(dt, .0001), env, cc); R.shadowMap.needsUpdate = true; R.render(maq.scene, cc); } R.shadowMap.needsUpdate = sm; if (!inM) R.render(cab.scene, cc); if (post) post.end(cc, expo, env.night > .5 ? .55 : .32);
}
/* ---------- Retrovisor: se dibuja la vía desde el ojo reflejado en el plano del espejo, con una luna algo convexa ---------- */
const MR = [], mC = new T.Vector3(), mA = new T.Vector3(), mU = new T.Vector3(), mN = new T.Vector3(), mE = new T.Vector3(), mM = new T.Matrix4(), mK = new T.Matrix4(); let mF = 0;
function mirrors(Q) {
  if (cam.p.z > .8) return; const P = cab.P, every = low ? 3 : 2; mF++;
  P.mirP.forEach((o, i) => {
    let r = MR[i]; if (!r) { r = MR[i] = { t: new T.WebGLRenderTarget(low ? 224 : 320, low ? 448 : 640, { type: T.HalfFloatType, samples: 4 }), c: new T.PerspectiveCamera() }; r.c.layers.enable(1); r.c.matrixAutoUpdate = false; r.c.matrixWorldAutoUpdate = false; o.material.map = r.t.texture; o.material.needsUpdate = true; }
    o.updateWorldMatrix(true, false); o.matrixWorld.extractBasis(mA, mU, mN); mC.setFromMatrixPosition(o.matrixWorld); tv.copy(mC).project(cc); if (tv.z > 1 || Math.abs(tv.x) > 1.25 || Math.abs(tv.y) > 1.5) { r.on = 0; return; } if (r.on && (mF + i) % every) return;
    mE.copy(cc.position).sub(mC); const D = mE.dot(mN); if (D < .05) return; r.on = 1; mE.addScaledVector(mN, -2 * D); const x = mE.dot(mA), y = -mE.dot(mU), k = 1.9, w = .085 * k, h = .171 * k, c = r.c; mE.add(mC);
    mA.negate(); mM.makeBasis(mA, mU, mN.clone().negate()); mM.setPosition(mE.x, mE.y + 1.62, mE.z); mK.compose(tv.set(q0.x, q0.y, q0.z), Q, cam1); c.matrixWorld.multiplyMatrices(mK, mM); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.projectionMatrix.makePerspective(x - w, x + w, y + h, y - h, D, 5200); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const rn = W.rain.visible; W.rain.visible = false; W.placeTrain(S, Q, q0); W.behind(S.s, 1); R.setRenderTarget(r.t); R.clear(); R.render(W.scene, c); W.behind(S.s, 0); W.rain.visible = rn; R.setRenderTarget(null);
  });
}
const cam1 = new T.Vector3(1, 1, 1);
let last = 0, loopOn = false, hudT = 0, slow = 0, fr = 0;
function loop(now) {
  requestAnimationFrame(loop); if (!running || paused) return; if (PANEL.congela()) { last = now; PANEL.dib(); return; } const dt = clamp((now - last) / 1000, 0, .1); last = now; let r = dt; const sd = pil && !auto && !pil.grave && !walk ? dt * rate : dt; r = sd; while (r > 0) { const h = Math.min(.02, r); S.step(h); r -= h; }
  escTick(sd); if (S.ev.length || ptr.size) shHot = 1.2;
  autoTick(dt); pilTick(sd); PANEL.tick(S, dt); cremTick(dt); for (const [k, d] of S.ev) { if (k === 'msg') { if (!auto && !pil) { if (caso && !caso.fin && caso.E.ciego && caso.X.tf && caso.X.t - caso.X.tf < 1) msg('Algo acaba de fallar.', 1); else msg(d.t, d.bad); } } else if (k === 'choque') { cam.golpe = Math.min(1, d / 90); audio.event(k, S); } else if (k === 'done') { if (!caso || caso.fin) arrive(); } else audio.event(k, S); } S.ev.length = 0;
  env.pedalUp = Math.max(0, env.pedalUp - dt); for (const k in env.press) env.press[k] -= dt; { const z = cam.p.z, inR = clamp((z - .9) / .5, 0, 1); audio.room = Math.max(inR * (.35 + .65 * clamp((z - 3.4) / 3, 0, 1)), env.paso * .25); audio.win = Math.min(1.3, env.win + env.door + audio.room * 1.2); } audio.update(S, dt, LINE); render(dt); if (!pil) guide();
  if (msgT > 0 && (msgT -= dt) <= 0) $('msg').hidden = true;
  /* Si el equipo no llega, baja la resolución */
  fr++; slow += dt; if (slow > 2.5) { const fps = fr / slow, near = applied > ratio + .01; if (fps < (near ? 13 : 25)) { if (fx > 0) { fx--; if (post) post.fx = fx; } else if (!near && ratio > RMIN) ratio = Math.max(RMIN, ratio * .87); } fr = 0; slow = 0; }
  if (Math.abs(wantRatio() - applied) > .01) { resize(); fr = 0; slow = 0; }
  if ((hudT -= dt) <= 0) { hudT = .15; hud(); }
}
function hud() { const g = S.nextSignal(), L = LINE.limitAt(S.s); $('hg').textContent = Math.round(S.lh); $('hv').textContent = Math.round(S.vk); $('hl').textContent = L; $('hud').classList.toggle('over', S.vk > L + 3); $('hs').textContent = g ? g.name : 'Fin de línea'; $('hd').textContent = g ? (g.d > 1000 ? (g.d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(g.d / 10) * 10 + ' m') : ''; $('hs').dataset.a = g ? g.a : ''; if (pil) $('cl').innerHTML = `<span>Acelerador <b>${String(S.thr || 'V').replace('.', ',')}</b></span><span>Selectora <b>${['B', 'OFF', '1'][S.sel + 1]}</b></span><span>Tubería <b>${S.tfa.toFixed(1).replace('.', ',')}</b></span><span>Amperios <b>${Math.round(Math.abs(S.amps) / 10) * 10}</b></span>`; $('hk').textContent = (S.s / 1000).toFixed(1).replace('.', ','); $('tt').textContent = S.thr === 0 ? 'V' : S.thr; $('tr').textContent = ['ATR', 'N', 'ADE'][S.rev + 1]; $('tse').textContent = ['B', 'OFF', '1'][S.sel + 1]; $('tf').textContent = S.tfa.toFixed(1).replace('.', ','); $('tc').textContent = S.bc.toFixed(1).replace('.', ','); const hm = $('bhm'), left = S.dm.st ? 0 : 30 - S.dm.t; hm.style.setProperty('--p', S.o.deadman && S.vk > 2 ? left / 30 : 1); hm.classList.toggle('warn', S.dm.st === 1 || left < 5); $('back').classList.toggle('warn', S.asfa.ack > 0 || (S.asfa.trip && !S.asfa.al)); }
function arrive() { const e = S.done.err, m = Math.abs(e).toFixed(0), P = !!pil; $('dt').textContent = Math.abs(e) < 15 ? 'Parada clavada en Las Heras' : 'Parado en Las Heras'; $('de').textContent = PANEL.resumen(S); $('dd').textContent = `${P ? 'El piloto se ha detenido' : 'Te has detenido'} ${m} m ${e < 0 ? 'antes' : 'después'} del punto de parada, en ${Math.floor(S.t / 60)} min ${Math.round(S.t % 60)} s. Velocidad máxima ${Math.round(S.stats.max)} km/h, ${Math.round(S.stats.over)} s por encima del límite y ${S.stats.emer} frenados de urgencia.`; $('done').hidden = false; }
self.__dbg = { get W() { return W; }, get R() { return R; }, get caso() { return caso; }, get pil() { return pil; }, pilOn, pilOff, setRate, view, cam, get auto() { return auto; }, get maq() { return maq; }, get walk() { return walk; }, render, autoEnd, stop() { walk = null; }, audio, get cab() { return cab; }, get S() { return S; }, msg, env };
})();
