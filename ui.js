'use strict';
/* =================== Utilidades =================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isNum = Motor.isNum;
const clon = o => JSON.parse(JSON.stringify(o));
const vac = v => v === '' || v === null || v === undefined;
function fmtN(x, dec = 2) {
  if (!isNum(x)) return '';
  const r = Math.abs(x).toFixed(dec), neg = x < 0 && Number(r) !== 0, [e, d] = r.split('.');
  return (neg ? '-' : '') + e.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d ? ',' + d : '');
}
const alt = (x, a) => (vac(x) ? a : String(x));
const money = (x, dec = 2, a = '—') => isNum(x) ? (x < 0 && Number(Math.abs(x).toFixed(dec)) !== 0 ? '-$' : '$') + fmtN(Math.abs(x), dec) : alt(x, a);
const pct = (x, dec = 1, a = '—') => isNum(x) ? fmtN(x * 100, dec) + '%' : alt(x, a);
const num = (x, dec = 0, a = '—') => isNum(x) ? fmtN(x, dec) : alt(x, a);
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fFecha = s => (typeof s === 'string' && s.length >= 10) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '';
const fMes = s => s ? `${MES[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : '';
const fMesC = s => s ? `${MES[+s.slice(5, 7) - 1]} ${s.slice(2, 4)}` : '';
const fDia = s => s ? `${+s.slice(8, 10)} ${MES[+s.slice(5, 7) - 1]}` : '';
const compacto = x => { if (!isNum(x)) return ''; const a = Math.abs(x), s = x < 0 ? '-' : ''; return a >= 1000 ? `${s}$${fmtN(a / 1000, a >= 10000 || a % 1000 === 0 ? 0 : 1)}K` : `${s}$${fmtN(a, a < 10 && a % 1 ? 2 : 0)}`; };
const FMT = {
  money: x => money(x, 2, ''), money3: x => money(x, 3, ''), money4: x => money(x, 4, ''), pct: x => pct(x, 1, ''),
  int: x => num(x, 0, ''), dec1: x => num(x, 1, ''), dec2: x => num(x, 2, ''), fecha: x => (isNum(x) ? '' : fFecha(x)), mes: x => fMes(x), txt: x => alt(x, '')
};
const fmt = (t, v) => (FMT[t] || FMT.txt)(v);
function badge(t) {
  if (vac(t)) return '';
  const s = String(t), c = s.startsWith('✅') ? 'ok' : s.startsWith('❌') ? 'no' : s.startsWith('⚠') ? 'av' : 'neu';
  return `<span class="badge ${c}">${esc(s)}</span>`;
}
const signo = (x, f = money) => (isNum(x) ? (x > 0 ? '+' : '') + f(x) : '—');
const nuevoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ahora = () => { const t = new Date(); return `${String(t.getDate()).padStart(2, '0')}/${String(t.getMonth() + 1).padStart(2, '0')}/${t.getFullYear()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`; };
const guardarLocal = (k, v) => { try { localStorage.setItem('fintia:' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento local */ } };
const leerLocal = (k, d) => { try { const v = localStorage.getItem('fintia:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };

/* =================== Estado y almacenamiento =================== */
const App = { base: clon(ORIGINAL), res: null, db: null, modo: 'cargando', localOk: true, hoy: Motor.hoyLocal(), vista: null, sub: null, overlay: new Map(), fallidos: new Set() };
const MANTENER = Symbol('mantener');
const RUTA = { config: 'modelo/config', productos: 'productos', facturas: 'facturas', detalle: 'detalle', compras: 'compras' };
const COLS = ['productos', 'facturas', 'detalle', 'compras'];
const cache = { config: null, productos: [], facturas: [], detalle: [], compras: [] };
const llego = {}, confirmado = {};
let fuenteLocal = desdeDatos(ORIGINAL);
const CLAVE_LOCAL = 'datos-v1';

function desdeDatos(o) {
  return {
    config: { params: clon(o.params), costos: clon(o.costos), pedido: clon(o.pedido), resumen: clon(o.resumen), motivos: clon(o.motivos), metodo: o.metodo || 'mejorado', caja: clon(o.caja || {}), seguridad: clon(o.seguridad || {}) },
    productos: o.productos.map((p, i) => ({ ...clon(p), orden: p.orden ?? i + 1 })), facturas: clon(o.facturas), detalle: clon(o.detalle), compras: clon(o.compras || [])
  };
}
const optsCalc = extra => ({ hoy: App.hoy, mejorado: true, ...(extra || {}) });
function recalcular() { App.res = Motor.calcular(App.base, optsCalc()); }

function ensamblar() {
  const src = App.modo === 'db' ? cache : fuenteLocal, ov = App.overlay;
  const col = k => {
    const m = new Map((src[k] || []).map(x => [x.id, x]));
    for (const [p, b] of ov) if (p.startsWith(k + '/')) { const id = p.slice(k.length + 1); if (b === null) m.delete(id); else m.set(id, { ...clon(b), id }); }
    return [...m.values()];
  };
  const cfg = ov.has(RUTA.config) ? ov.get(RUTA.config) : (src.config || desdeDatos(ORIGINAL).config);
  const o = ORIGINAL;
  App.base = {
    params: clon(cfg.params || o.params), costos: clon(cfg.costos || o.costos), pedido: clon(cfg.pedido || o.pedido),
    resumen: clon(cfg.resumen || o.resumen), motivos: clon(cfg.motivos || o.motivos), metodo: cfg.metodo || 'mejorado', caja: clon(cfg.caja || {}), seguridad: clon(cfg.seguridad || {}),
    productos: col('productos').sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0)),
    facturas: col('facturas').sort((a, b) => a.orden - b.orden),
    detalle: col('detalle').sort((a, b) => a.orden - b.orden),
    compras: col('compras').sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')) || String(b.creado || '').localeCompare(String(a.creado || '')))
  };
  if (!App.base.pedido.cantidades) App.base.pedido.cantidades = {};
  normalizar(App.base);
  programar();
}
const configActual = () => ({ params: App.base.params, costos: App.base.costos, pedido: App.base.pedido, resumen: App.base.resumen, motivos: App.base.motivos, metodo: App.base.metodo || 'mejorado', caja: App.base.caja || {}, seguridad: App.base.seguridad || {} });
// Datos guardados antes de los cambios: mano de obra en un solo valor y merma en porcentaje general.
function normalizar(b) {
  const C = b.costos;
  if (C.manoObraProceso === undefined && C.manoObraCalidad === undefined) { C.manoObraProceso = isNum(C.manoObra) ? C.manoObra : null; C.manoObraCalidad = null; }
  b.productos = b.productos.map(p => {
    const q = { ...p }, e = Motor.mermaKg(q, b.params);
    if (!isNum(q.mermaMinKg) && isNum(e.min)) q.mermaMinKg = e.min;
    if (!isNum(q.mermaMaxKg) && isNum(e.max)) q.mermaMaxKg = e.max;
    return q;
  });
}

const usar = n => (window.claude && typeof window.claude.use === 'function') ? Promise.resolve(window.claude.use(n)).catch(() => null) : Promise.resolve(null);
// Sin la base de datos de claude.ai (por ejemplo, publicada en GitHub Pages) los datos se guardan en este navegador.
function cargarLocal() {
  const g = leerLocal(CLAVE_LOCAL, null);
  if (g && g.config && Array.isArray(g.productos) && Array.isArray(g.facturas) && Array.isArray(g.detalle)) fuenteLocal = { config: g.config, productos: g.productos, facturas: g.facturas, detalle: g.detalle, compras: Array.isArray(g.compras) ? g.compras : [] };
}
let relojLocal;
function persistirLocal() {
  clearTimeout(relojLocal);
  relojLocal = setTimeout(() => {
    try { localStorage.setItem('fintia:' + CLAVE_LOCAL, JSON.stringify(fuenteLocal)); App.localOk = true; }
    catch (e) { App.localOk = false; }
    estado();
  }, 300);
}
async function iniciarAlmacenamiento() {
  App.timer = setTimeout(() => { if (App.modo === 'cargando') { App.modo = 'lento'; estado(); } }, 10000);
  const db = await usar('db');
  if (!db) { clearTimeout(App.timer); App.modo = 'local'; cargarLocal(); ensamblar(); estado(); return; }
  App.db = db;
  const fallo = e => {
    console.warn('db', e);
    if (App.modo === 'cargando' || App.modo === 'lento') { clearTimeout(App.timer); App.modo = 'local'; App.db = null; cargarLocal(); ensamblar(); }
    else aviso('Se perdió la conexión con el almacenamiento: los cambios nuevos podrían no guardarse.');
    estado();
  };
  const recibir = (k, s, datos) => { cache[k] = datos; llego[k] = true; if (!s.metadata || !s.metadata.fromCache) confirmado[k] = true; revisar(); };
  try {
    db.doc(RUTA.config).onSnapshot(s => recibir('config', s, s.exists ? clon(s.data()) : null), fallo);
    COLS.forEach(k => db.collection(RUTA[k]).onSnapshot(s => recibir(k, s, s.docs.map(d => ({ ...clon(d.data()), id: d.id }))), fallo));
  } catch (e) { fallo(e); }
}
function revisar() {
  const ks = ['config', ...COLS];
  if (!ks.every(k => llego[k])) return;
  const hay = cache.config || cache.productos.length || cache.facturas.length || cache.detalle.length;
  if (!hay && !ks.every(k => confirmado[k])) return;
  clearTimeout(App.timer);
  App.modo = hay ? 'db' : 'vacio';
  ensamblar(); estado();
}
function puedeEditar() {
  if (App.modo === 'cargando' || App.modo === 'lento') { toast('Espera un momento: se están cargando tus datos guardados.'); return false; }
  if (App.modo === 'vacio') { toast('Primero carga los datos iniciales (botón arriba).'); return false; }
  return true;
}

// Escritura: se refleja al instante (overlay) y se guarda una vez por pausa, de a un documento a la vez.
const colas = new Map(), relojes = new Map();
function guardarDoc(ruta, cuerpo, demora = 0) {
  App.overlay.set(ruta, cuerpo);
  if (!App.db) { if (App.modo === 'local') aplicarLocal(ruta, cuerpo); ensamblar(); return; }
  ensamblar();
  clearTimeout(relojes.get(ruta));
  relojes.set(ruta, setTimeout(() => encolar(ruta, cuerpo), demora));
  estado();
}
function aplicarLocal(ruta, cuerpo) {
  App.overlay.delete(ruta);
  if (ruta === RUTA.config) { fuenteLocal.config = clon(cuerpo); persistirLocal(); return; }
  const [k, id] = ruta.split('/'); const arr = fuenteLocal[k]; const i = arr.findIndex(x => x.id === id);
  if (cuerpo === null) { if (i >= 0) arr.splice(i, 1); } else if (i >= 0) arr[i] = { ...clon(cuerpo), id }; else arr.push({ ...clon(cuerpo), id });
  persistirLocal();
}
function encolar(ruta, cuerpo) {
  let q = colas.get(ruta);
  if (!q) { q = { cuerpo: undefined, corriendo: false }; colas.set(ruta, q); }
  q.cuerpo = cuerpo;
  if (!q.corriendo) bombear(ruta, q);
}
async function bombear(ruta, q) {
  q.corriendo = true; estado();
  while (q.cuerpo !== undefined) {
    const b = q.cuerpo; q.cuerpo = undefined;
    let ok = false;
    for (let intento = 0; intento < 3 && !ok; intento++) {
      try { if (b === null) await App.db.doc(ruta).delete(); else await App.db.doc(ruta).set(b); ok = true; }
      catch (e) {
        if (e && (e.code === 'unavailable' || e.code === 'resource_exhausted') && intento < 2) { await new Promise(r => setTimeout(r, 900 + Math.random() * 900)); continue; }
        App.fallidos.add(ruta);
        toast(e && e.code === 'quota_exceeded' ? 'No hay espacio para guardar más datos (límite de la base de datos).' : e && e.code === 'invalid_argument' ? 'No tienes permiso para guardar cambios en esta aplicación.' : 'No se pudo guardar un cambio. Revisa tu conexión.');
        break;
      }
    }
    if (ok) { App.fallidos.delete(ruta); if (q.cuerpo === undefined && App.overlay.get(ruta) === b) App.overlay.delete(ruta); }
  }
  q.corriendo = false; estado();
}
function guardarConfig(parcial, demora = 500) { if (!puedeEditar()) return false; guardarDoc(RUTA.config, { ...clon(configActual()), ...clon(parcial), actualizado: new Date().toISOString() }, demora); return true; }
const sinId = o => { const { id, ...r } = o; return r; };

// Reemplaza todos los datos (carga inicial de una base vacía)
async function reemplazarTodo(datos) {
  const cfg = { params: datos.params, costos: datos.costos, pedido: datos.pedido, resumen: datos.resumen || ORIGINAL.resumen, motivos: datos.motivos || ORIGINAL.motivos, metodo: datos.metodo || App.base.metodo || 'mejorado', caja: datos.caja || App.base.caja || {}, version: 1, actualizado: new Date().toISOString() };
  if (!App.db) { fuenteLocal = desdeDatos({ ...datos, resumen: cfg.resumen, motivos: cfg.motivos, metodo: cfg.metodo, caja: cfg.caja }); App.overlay.clear(); if (App.modo === 'vacio') App.modo = 'local'; persistirLocal(); ensamblar(); return true; }
  const ops = [['set', RUTA.config, cfg]];
  datos.productos.forEach((p, i) => ops.push(['set', 'productos/' + p.id, { ...sinId(p), orden: p.orden ?? i + 1 }]));
  datos.facturas.forEach(f => ops.push(['set', 'facturas/' + f.id, sinId(f)]));
  datos.detalle.forEach(l => ops.push(['set', 'detalle/' + l.id, sinId(l)]));
  ['productos', 'facturas', 'detalle'].forEach(k => { const ids = new Set(datos[k].map(x => x.id)); cache[k].forEach(x => { if (!ids.has(x.id)) ops.push(['del', k + '/' + x.id]); }); });
  let i = 0, hechos = 0, errores = 0;
  const barra = progreso('Guardando los datos…', ops.length);
  const trabajador = async () => {
    while (i < ops.length) {
      const [t, p, b] = ops[i++];
      for (let intento = 0; intento < 4; intento++) {
        try { if (t === 'del') await App.db.doc(p).delete(); else await App.db.doc(p).set(b); break; }
        catch (e) { if (e && (e.code === 'resource_exhausted' || e.code === 'unavailable') && intento < 3) { await new Promise(r => setTimeout(r, 1200 * (intento + 1))); continue; } errores++; break; }
      }
      barra(++hechos);
    }
  };
  await Promise.all([trabajador(), trabajador()]);
  barra(null);
  App.overlay.clear();
  if (errores) toast(`No se pudieron guardar ${errores} registros. Inténtalo de nuevo.`);
  return errores === 0;
}

/* =================== Interfaz común =================== */
function estado() {
  const el = $('#estado'); if (!el) return;
  let t = 'Guardado', c = '';
  if (App.modo === 'cargando') { t = 'Conectando…'; c = 'local'; }
  else if (App.modo === 'lento') { t = 'Cargando datos…'; c = 'pend'; }
  else if (App.modo === 'local' && !App.localOk) { t = 'Sin guardar'; c = 'err'; }
  else if (App.modo === 'vacio') { t = 'Base de datos vacía'; c = 'pend'; }
  else if (App.fallidos.size) { t = 'No se pudo guardar'; c = 'err'; }
  else if ([...colas.values()].some(q => q.corriendo || q.cuerpo !== undefined) || App.overlay.size) { t = 'Guardando…'; c = 'pend'; }
  el.className = 'estado ' + c; el.textContent = t;
  const av = $('#aviso');
  const msj = {
    lento: 'Cargando tus datos…',
    local: App.localOk ? '' : 'Este navegador no deja guardar: los cambios se pierden al cerrar.',
    vacio: 'No hay datos todavía.'
  }[App.modo];
  if (msj) { av.hidden = false; av.innerHTML = `<span>${esc(msj)}</span>` + (App.modo === 'vacio' ? '<button class="mint sm" id="av-cargar">Cargar datos iniciales</button>' : ''); }
  else if (!av.dataset.fijo) av.hidden = true;
  const b = $('#av-cargar'); if (b) b.onclick = async () => { b.disabled = true; const ok = await reemplazarTodo(clon(ORIGINAL)); if (ok) toast('Datos cargados.'); };
  $('#view').classList.toggle('dim', App.modo === 'cargando');
}
function aviso(t) { const av = $('#aviso'); av.hidden = false; av.dataset.fijo = '1'; av.innerHTML = `<span>${esc(t)}</span><button class="sm" id="av-x">Cerrar</button>`; $('#av-x').onclick = () => { av.hidden = true; delete av.dataset.fijo; estado(); }; }

let toastT;
function toast(msg, accion) {
  const el = $('#toast'); clearTimeout(toastT);
  el.innerHTML = `<span>${esc(msg)}</span>` + (accion ? `<button class="sm mint" id="toast-a">${esc(accion.txt)}</button>` : '');
  el.hidden = false;
  if (accion) $('#toast-a').onclick = () => { el.hidden = true; accion.fn(); };
  toastT = setTimeout(() => { el.hidden = true; }, accion ? 9000 : 4200);
}
function modal({ titulo, html = '', botones = [{ txt: 'Cerrar', valor: null }], ancho }) {
  return new Promise(res => {
    const m = $('#modal'), d = $('.dlg', m);
    d.style.maxWidth = ancho || '';
    d.innerHTML = `<h2>${esc(titulo)}</h2><div class="dlg-c">${html}</div><div class="dlg-b">${botones.map((b, i) => `<button class="${b.clase || ''}" data-i="${i}">${esc(b.txt)}</button>`).join('')}</div>`;
    m.hidden = false;
    const cerrar = v => { m.hidden = true; d.innerHTML = ''; document.removeEventListener('keydown', tecla); res(v); };
    const tecla = e => { if (e.key === 'Escape') cerrar(null); };
    document.addEventListener('keydown', tecla);
    $$('.dlg-b button', d).forEach(b => { b.onclick = () => { const bt = botones[+b.dataset.i], v = bt.fn ? bt.fn(d) : bt.valor; if (v !== MANTENER) cerrar(v); }; });
    m.onclick = e => { if (e.target === m) cerrar(null); };
    const f = $('input,select,textarea', d) || $('.dlg-b button:last-child', d); if (f) f.focus();
  });
}
const confirmar = (titulo, texto, si = 'Sí, continuar', peligro) => modal({ titulo, html: `<p>${esc(texto)}</p>`, botones: [{ txt: 'Cancelar', valor: false }, { txt: si, valor: true, clase: peligro ? 'dan pri' : 'pri' }] });
function progreso(titulo, total) {
  const m = $('#modal'), d = $('.dlg', m);
  d.innerHTML = `<h2>${esc(titulo)}</h2><div class="barra"><i style="width:0"></i></div><p class="nota" id="pg-t">0 de ${total}</p>`;
  m.hidden = false; m.onclick = null;
  return n => { if (n === null) { m.hidden = true; d.innerHTML = ''; return; } $('i', d).style.width = (100 * n / total).toFixed(1) + '%'; $('#pg-t').textContent = `${n} de ${total}`; };
}
/* =================== Gráficos =================== */
const PAL = {
  light: { s: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'], good: '#0aac23', bad: '#dc3c3d', neutro: '#9a9a9a', ink: '#191919', ink2: '#666666', grid: '#e7e7e7', axis: '#c2c2c2', surf: '#ffffff' },
  dark: { s: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'], good: '#0aac23', bad: '#dc3c3d', neutro: '#6f6f6f', ink: '#efefef', ink2: '#9c9c9c', grid: '#303030', axis: '#474747', surf: '#141414' }
};
const tema = () => { const t = document.documentElement.dataset.theme; return t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'; };
const Graf = new Map();
function grafico(id, fn) {
  const cv = document.getElementById(id); if (!cv || !window.Chart) return null;
  const cfg = fn(PAL[tema()]), prev = Graf.get(id);
  if (prev && prev.canvas === cv) { prev.data = cfg.data; prev.options = cfg.options; prev.update('none'); return prev; }
  if (prev) prev.destroy();
  const ch = new Chart(cv, cfg); Graf.set(id, ch); return ch;
}
function limpiarGraficos() { Graf.forEach(c => c.destroy()); Graf.clear(); }
function opc(P, o = {}) {
  const { horizontal = false, stacked = false, leyenda = true, eje = 'money', ejeCat } = o;
  const vt = eje === 'pct' ? (v => fmtN(v * 100, 0) + '%') : eje === 'num' ? (v => fmtN(v, 0)) : compacto;
  const fv = eje === 'pct' ? (v => pct(v)) : eje === 'num' ? (v => num(v, 0)) : (v => money(v));
  const ejeV = { grid: { color: P.grid, drawTicks: false }, border: { display: false }, ticks: { color: P.ink2, callback: vt, padding: 6, maxTicksLimit: 6 }, stacked, beginAtZero: true };
  const ejeC = { grid: { display: false }, border: { color: P.axis }, ticks: { color: P.ink2, maxRotation: 0, autoSkip: true, autoSkipPadding: 10, ...(ejeCat ? { callback: ejeCat } : {}) }, stacked };
  return {
    responsive: true, maintainAspectRatio: false, animation: { duration: 220 }, indexAxis: horizontal ? 'y' : 'x',
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: leyenda, position: 'top', align: 'start', labels: { color: P.ink2, boxWidth: 10, boxHeight: 10, padding: 14 } },
      tooltip: { backgroundColor: P.surf, titleColor: P.ink, bodyColor: P.ink, borderColor: P.grid, borderWidth: 1, padding: 10, boxPadding: 4, callbacks: { label: c => ` ${fv(c.parsed[horizontal ? 'x' : 'y'])}${c.dataset.label ? '  ·  ' + c.dataset.label : ''}` } }
    },
    scales: horizontal ? { x: ejeV, y: ejeC } : { x: ejeC, y: ejeV }
  };
}
const barra = (label, data, color, extra = {}) => ({ type: 'bar', label, data, backgroundColor: color, borderRadius: 4, borderSkipped: 'start', maxBarThickness: 24, categoryPercentage: 0.72, barPercentage: 0.9, ...extra });
const linea = (label, data, color, extra = {}) => ({ type: 'line', label, data, borderColor: color, backgroundColor: color, borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, pointHitRadius: 12, tension: 0, ...extra });
const refLinea = (label, valor, n, P) => linea(label, Array(n).fill(valor), P.ink2, { borderWidth: 1.5, borderDash: [6, 4], pointHoverRadius: 0 });
const porSigno = (data, P) => data.map(v => (isNum(v) && v < 0 ? P.bad : P.good));
function tablaDatos(etiquetas, series, f = FMT.money) {
  return `<details class="datos"><summary>Ver los datos del gráfico</summary><div class="scroll"><table><thead><tr><th></th>${series.map(s => `<th class="n">${esc(s.n)}</th>`).join('')}</tr></thead><tbody>${etiquetas.map((e, i) => `<tr><td>${esc(e)}</td>${series.map(s => `<td class="n">${esc((s.f || f)(s.d[i]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}
function leyendaHTML(items) { return `<div class="leg">${items.map(([n, c]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}</div>`; }

/* =================== Navegación =================== */
const Vistas = {};
const vista = (n, def) => { Vistas[n] = def; };
const ICON = {
  panel: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6"/>',
  pedido: '<path d="M3 7.5 12 3l9 4.5-9 4.5-9-4.5Z"/><path d="M3 7.5v9L12 21l9-4.5v-9"/><path d="M12 12v9"/>',
  compras: '<path d="M5 8h14l-1.3 12H6.3L5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  datos: '<ellipse cx="12" cy="5.5" rx="8" ry="2.8"/><path d="M4 5.5v13c0 1.6 3.6 2.8 8 2.8s8-1.2 8-2.8v-13"/><path d="M4 12c0 1.6 3.6 2.8 8 2.8s8-1.2 8-2.8"/>',
  modelo: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M9 9.5V20M15 9.5V20"/>',
  simulador: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  proyecciones: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  cotizador: '<path d="M3 12.5V4h8.5L21 13.5 13.5 21 3 12.5Z"/><circle cx="7.5" cy="8.5" r="1.6"/>',
  inicio: '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
  productos: '<path d="M6 18.5C6 11 10.5 5.5 19 5c.2 8.6-5 13.5-13 13.5Z"/><path d="M6 18.5 13 11.5"/>',
  costos: '<rect x="5" y="3" width="14" height="18" rx="2.2"/><path d="M8.5 7.5h7"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01"/>',
  registradas: '<rect x="5" y="4" width="14" height="17" rx="2.2"/><path d="M9.5 4V2.8h5V4"/><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4"/>',
  facturas: '<path d="M6 3h12v18l-2.4-1.6L13.2 21l-2.4-1.6L8.4 21 6 19.4V3Z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
  detalle: '<path d="M5 6.5h14M5 11.5h14M5 16.5h7"/><path d="M15.5 16.5h4"/>',
  candado: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><path d="M12 14.5v2.5"/>',
  abierto: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.5a4 4 0 0 1 7.7-1.5"/><path d="M12 14.5v2.5"/>',
  llave: '<circle cx="8" cy="15" r="4"/><path d="M11 12 20 3M16.5 6.5l2.5 2.5M14 9l2 2"/>',
  salir: '<path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14"/><path d="M10 16.5 5.5 12 10 7.5M5.5 12H15"/>',
  flecha: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  alerta: '<path d="M12 4 2.8 19.5h18.4L12 4Z"/><path d="M12 10v4.5M12 17.2v.01"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.7 2.7L16.2 9.5"/>'
};
const svgI = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;
// Tres botones: Compras y Cotizador abiertos; Administrativo con clave.
const GRUPOS = [
  { id: 'compras', t: 'Compras', d: 'Registra lo que se compra', icon: 'compras', items: [['compras', 'Registrar compra', 'compras']] },
  { id: 'cotizador', t: 'Cotizador', d: 'Productos, costos y precio a ofertar', icon: 'cotizador', items: [['cotizador', 'Precio a ofertar', 'cotizador'], ['datos-productos', 'Productos', 'productos'], ['datos-costos', 'Costos y parámetros', 'costos']] },
  { id: 'admin', t: 'Administrativo', d: 'Ganancias, facturas y compras', icon: 'candado', clave: true, items: [['panel', 'Panel ejecutivo', 'panel'], ['pedido', 'Pedido: ¿gano o pierdo?', 'pedido'], ['registradas', 'Compras registradas', 'registradas'], ['datos-facturas', 'Facturas', 'facturas'], ['datos-detalle', 'Detalle y notas de crédito', 'detalle'], ['modelo', 'Modelo financiero', 'modelo'], ['simulador', 'Simulador', 'simulador'], ['proyecciones', 'Proyecciones y cobros', 'proyecciones']] }
];
const SUBS_DATOS = ['productos', 'costos', 'facturas', 'detalle'];
const claveRuta = (v, sub) => (v === 'datos' ? 'datos-' + (SUBS_DATOS.includes(sub) ? sub : 'productos') : v);
const grupoDe = k => GRUPOS.find(g => g.items.some(i => i[0] === k)) || null;
const itemDe = k => { for (const g of GRUPOS) { const i = g.items.find(x => x[0] === k); if (i) return i; } return null; };

// Clave de Administrativo: solo se guarda su huella, nunca la clave. Se cambia desde Administrativo.
const CLAVE_INICIAL = { sal: 's810mgenjy90e', hash: '45ed97bbb4685197ac2079b73a702da516b50a41df8a32d7547de6b967cb2b3a' };
const claveAdmin = () => { const s = (App.base && App.base.seguridad) || {}; return s.admin || s.compras || CLAVE_INICIAL; };
function adminAbierto() { try { return sessionStorage.getItem('fintia:admin-ok') === '1'; } catch (e) { return !!App.adminOk; } }
function abrirAdmin(si) { App.adminOk = !!si; try { if (si) sessionStorage.setItem('fintia:admin-ok', '1'); else sessionStorage.removeItem('fintia:admin-ok'); } catch (e) { /* sin sesión */ } }
async function huella(clave, sal) {
  const txt = sal + '|' + clave;
  if (window.crypto && crypto.subtle) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  let h = 2166136261; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
  return 'f' + (h >>> 0).toString(16);
}
async function claveCorrecta(txt) { const c = claveAdmin(); return (await huella(txt, c.sal)) === c.hash; }
async function cambiarClave() {
  if (!puedeEditar()) return;
  const r = await modal({ titulo: 'Cambiar clave', html: `<div class="form2"><label class="f">Clave actual<input type="password" id="cc-0" autocomplete="current-password"></label><label class="f">Clave nueva<input type="password" id="cc-1" autocomplete="new-password"></label><label class="f">Repite la clave nueva<input type="password" id="cc-2" autocomplete="new-password"></label></div><p class="msg" id="cc-m" role="alert"></p>`,
    botones: [{ txt: 'Cancelar', valor: null }, { txt: 'Cambiar', clase: 'pri', fn: d => { const v = $('#cc-0', d).value, a = $('#cc-1', d).value, b = $('#cc-2', d).value; if (a.length < 4) { $('#cc-m', d).textContent = 'Usa al menos 4 caracteres.'; return MANTENER; } if (a !== b) { $('#cc-m', d).textContent = 'Las dos claves nuevas no son iguales.'; return MANTENER; } return { v, a }; } }] });
  if (!r) return;
  if (!await claveCorrecta(r.v)) { toast('La clave actual no es correcta.'); return; }
  const sal = nuevoId('s'), hash = await huella(r.a, sal), cfg = clon(configActual());
  cfg.seguridad = { ...(cfg.seguridad || {}), admin: { sal, hash } };
  guardarConfig(cfg, 0); toast('Clave cambiada.');
}
function cerrarAdmin() { abrirAdmin(false); const antes = location.hash; location.hash = '#inicio'; if (antes === '#inicio') ir(); toast('Administrativo cerrado.'); }
function armarMenu() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-acc]'); if (!b) return;
    if (b.dataset.acc === 'cerrar') cerrarAdmin(); else if (b.dataset.acc === 'clave') cambiarClave();
  });
}
// Menú lateral (computadora), barra de abajo y subsecciones (celular)
function pintarMenu(k) {
  const ga = grupoDe(k), ab = adminAbierto(), bloq = g => !!g.clave && !ab;
  const icoG = g => svgI(g.clave ? (ab ? 'abierto' : 'candado') : g.icon);
  const accAdmin = `<div class="subm-acc"><button type="button" class="lnk" data-acc="clave">${svgI('llave')}<span>Cambiar clave</span></button><button type="button" class="lnk" data-acc="cerrar">${svgI('salir')}<span>Cerrar Administrativo</span></button></div>`;
  $('#menu').innerHTML = GRUPOS.map(g => {
    const on = !!ga && ga.id === g.id, abre = on && !bloq(g) && g.items.length > 1;
    const subs = abre ? `<div class="subm">${g.items.map(([r, t, i]) => `<a href="#${r}" class="${r === k ? 'on' : ''}"${r === k ? ' aria-current="page"' : ''}>${svgI(i)}<span>${esc(t)}</span></a>`).join('')}${g.clave ? accAdmin : ''}</div>` : '';
    return `<div class="grp${on ? ' on' : ''}"><a class="gbtn" href="#${g.items[0][0]}"${on && g.items.length === 1 ? ' aria-current="page"' : ''}><i>${icoG(g)}</i><span><b>${esc(g.t)}</b><small>${esc(bloq(g) ? 'Con clave' : g.d)}</small></span></a>${subs}</div>`;
  }).join('');
  $('#tabbar').innerHTML = GRUPOS.map(g => { const on = !!ga && ga.id === g.id; return `<a href="#${g.items[0][0]}" class="${on ? 'on' : ''}"${on ? ' aria-current="true"' : ''}>${icoG(g)}<span>${esc(g.t)}</span></a>`; }).join('');
  const sn = $('#subnav'), subs = ga && ga.items.length > 1 && !bloq(ga) ? ga.items : null;
  sn.hidden = !subs;
  sn.innerHTML = !subs ? '' : subs.map(([r, t]) => `<a href="#${r}" class="${r === k ? 'on' : ''}"${r === k ? ' aria-current="page"' : ''}>${esc(t)}</a>`).join('') +
    (ga.clave ? '<button type="button" class="lnk" data-acc="clave">Cambiar clave</button><button type="button" class="lnk" data-acc="cerrar">Cerrar</button>' : '');
  // Si la subsección elegida no se ve completa, se desliza lo justo para mostrarla
  const act = sn.querySelector('a.on');
  if (act) { const a = act.getBoundingClientRect(), b = sn.getBoundingClientRect(); if (a.right > b.right - 14) sn.scrollLeft += a.right - b.right + 14; }
}
function ir() {
  const h = (location.hash || '#inicio').slice(1);
  const i = h.indexOf('-'); let v = i < 0 ? h : h.slice(0, i), sub = i < 0 ? undefined : h.slice(i + 1);
  if (!Vistas[v] || v === 'clave') { v = 'inicio'; sub = undefined; }
  const k = v === 'inicio' ? 'inicio' : claveRuta(v, sub), g = grupoDe(k);
  if (g && g.clave && !adminAbierto()) { montar('clave', k); return; }
  if (v === 'datos') sub = k.slice(6);
  montar(v, sub);
}
function montar(v, sub) {
  limpiarGraficos();
  App.vista = v; App.sub = sub;
  const def = Vistas[v];
  const k = v === 'clave' ? sub : v === 'inicio' ? 'inicio' : claveRuta(v, sub), it = itemDe(k), g = grupoDe(k);
  $('#vt').textContent = v === 'clave' ? 'Administrativo' : it ? it[1] : def.titulo;
  $('#vg').textContent = g && v !== 'clave' ? g.t : '';
  pintarMenu(k);
  document.body.dataset.grupo = g ? g.id : v;
  // Contenedor nuevo en cada vista: así no se acumulan los eventos de vistas anteriores
  const viejo = $('#view'), el = viejo.cloneNode(false); viejo.replaceWith(el);
  if (!App.res) recalcular();
  try { def.montar(el, sub); if (def.actualizar) def.actualizar(); }
  catch (e) { console.error(e); el.innerHTML = `<div class="card"><h3>No se pudo mostrar esta sección</h3><p class="nota">${esc(e.message)}</p></div>`; }
  window.scrollTo(0, 0);
  guardarLocal('vista', location.hash);
}
let rafPend = false;
function programar() {
  if (rafPend) return; rafPend = true;
  requestAnimationFrame(() => {
    rafPend = false; recalcular();
    const d = Vistas[App.vista];
    if (d && d.actualizar) { try { d.actualizar(); } catch (e) { console.error(e); } }
    estado();
  });
}
function iniciarApp() {
  armarMenu();
  recalcular();
  addEventListener('hashchange', ir);
  if (!location.hash) { const v = leerLocal('vista', ''); if (v && /^#[a-z-]{2,40}$/.test(v)) { try { history.replaceState(null, '', v); } catch (e) { /* sin historial */ } } }
  ir(); estado();
  const reTema = () => { limpiarGraficos(); programar(); };
  new MutationObserver(reTema).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', reTema); } catch (e) { /* navegador antiguo */ }
  // La librería de gráficos carga en paralelo: la app funciona sin esperarla y dibuja los gráficos cuando llega.
  let intentos = 0;
  const esperarChart = () => {
    if (window.Chart) { Chart.defaults.font.family = 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif'; Chart.defaults.font.size = 12.5; limpiarGraficos(); programar(); return; }
    if (++intentos < 120) setTimeout(esperarChart, 250);
  };
  esperarChart();
  setInterval(() => { const h = Motor.hoyLocal(); if (h !== App.hoy) { App.hoy = h; programar(); } }, 60000);
  iniciarAlmacenamiento();
}
