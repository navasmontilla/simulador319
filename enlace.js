/* Enlaces con la partida ya elegida. La configuración viaja tras la almohadilla como palabras sueltas separadas por guiones, en cualquier orden:
     #canfranc-nieve-7vagones-automatico-piloto      #escenario-rampa-examen
   Lo que no se dice queda como venga de serie. */
(function () {
'use strict';
const $ = i => document.getElementById(i), F = document.querySelector('#menu form'), val = n => { const e = document.querySelector(`input[name=${n}]:checked`); return e ? e.value : ''; };
/* palabra: [id de la opción, cómo se cuenta] */
const P = { lasheras: ['ru1', 'Las Heras'], canfranc: ['ru2', 'Canfranc'], sola: ['t1', 'locomotora sola'], '7vagones': ['t2', '7 vagones'], '12vagones': ['t3', '12 vagones'],
  dia: ['c1', 'de día'], tarde: ['c2', 'de tarde'], lluvia: ['c3', 'con lluvia'], noche: ['c4', 'de noche'], nieve: ['c5', 'con nieve'], enmarcha: ['a1', 'motor en marcha'], automatico: ['a3', 'arranque automático'], manual: ['a2', 'arranque manual'],
  conduces: ['m1', 'conduces tú'], piloto: ['m2', 'piloto automático'], alta: ['q1', ''], ligera: ['q2', 'imagen ligera'], grabado: ['so1', ''], sintetizado: ['so2', 'sonido sintetizado'] };
const de = ids => Object.keys(P).find(k => P[k][0] === ids.find(i => $(i).checked)), mayus = t => t.charAt(0).toUpperCase() + t.slice(1);
/* Lee las opciones: palabras del enlace y frase que las resume */
function lee() {
  const W = [], T = [], pon = k => { W.push(k); if (P[k][1]) T.push(P[k][1]); }, esc = val('modo') === 'esc';
  if (esc) { const e = ESC.get(val('esc')); W.push('escenario', e.id); T.push('escenario «' + e.t + '»'); if (val('ayu') === 'ex') { W.push('examen'); T.push('examen'); } if (!e.lluvia) pon($('c5').checked ? 'dia' : de(['c1', 'c2', 'c3', 'c4'])); }
  else { const r = de(['ru1', 'ru2']); pon(r); pon(r === 'lasheras' && $('c5').checked ? 'dia' : de(['c1', 'c2', 'c3', 'c4', 'c5'])); pon(de(['t1', 't2', 't3'])); pon(de(['a1', 'a3', 'a2'])); }
  pon(de(['m1', 'm2'])); if ($('q2').checked) pon('ligera'); if ($('so2').checked) pon('sintetizado'); if (!$('ohm').checked) { W.push('sinhombremuerto'); T.push('sin hombre muerto'); } if (!$('opa').checked) W.push('sinavisos');
  const a = $('ofa'); if (!esc && a.value) { W.push('averia' + a.value); T.push('avería: ' + a.selectedOptions[0].textContent.toLowerCase()); }
  return { h: W.join('-'), t: mayus(T.join(', ')) + '.' };
}
function aplica(h) {
  let W; try { W = decodeURIComponent(h).toLowerCase().split('-').filter(Boolean); } catch (e) { return 0; }
  const avisa = e => e.dispatchEvent(new Event('change', { bubbles: true })), marca = i => { const e = $(i); if (e) { e.checked = true; avisa(e); } }; let n = 0;
  const k = W.indexOf('escenario'), id = k >= 0 && W[k + 1], E = id && ESC.LISTA.find(e => e.id.toLowerCase() === id);
  if (E) { marca('mo2'); marca('gr_' + E.g); const r = document.querySelector(`input[name=esc][value="${E.id}"]`); if (r) { r.checked = true; avisa(r); } marca(W.includes('examen') ? 'ay2' : 'ay1'); W.splice(k, 2); n++; }
  for (const w of W) { if (P[w]) { marca(P[w][0]); n++; } else if (w === 'sinhombremuerto') { $('ohm').checked = false; n++; } else if (w === 'sinavisos') { $('opa').checked = false; n++; } else if (w.startsWith('averia') && [...$('ofa').options].some(o => o.value && o.value === w.slice(6))) { $('ofa').value = w.slice(6); n++; } }
  if (!E && W.includes('nieve') && !W.includes('lasheras')) marca('ru2'); return n;
}
const M = document.querySelector('meta[name=enlace]') , base = M ? M.content : location.href.split('#')[0];
let mio = '';
const pinta = () => { const q = lee(); $('enx').textContent = q.t; if (!$('enc').hidden) $('enu').value = base + '#' + q.h; $('enk').textContent = ''; };
function prepara() { const h = location.hash.slice(1); if (!h || h === mio || $('menu').hidden) return; if (aplica(h)) { F.classList.add('listo'); $('enp').hidden = false; pinta(); } }
$('enm').onclick = () => { F.classList.remove('listo'); $('enp').hidden = true; F.querySelector('input').focus({ preventScroll: true }); };
$('enb').onclick = async () => {
  $('enc').hidden = false; pinta(); const u = $('enu').value; mio = u.split('#')[1]; try { location.replace('#' + mio); } catch (e) { }
  let ok = 0; try { await navigator.clipboard.writeText(u); ok = 1; } catch (e) { $('enu').focus(); $('enu').select(); } $('enk').textContent = (ok ? 'Enlace copiado.' : 'Selecciónalo y cópialo de aquí.');
};
$('enu').onfocus = e => e.target.select(); F.addEventListener('change', pinta); addEventListener('hashchange', prepara); prepara(); self.ENLACE = { lee, aplica };
})();
