import {estadoNuevo, leerMonto, fechaLocal, moverMes, aplicarFijos, resumen, leerRespaldo, aCSV} from './logica.js';
import {clave, sugerir, repetido, enPesos, conocidos, limpiar, codigoConexion, leerConexion} from './banco.js';
import {qr} from './qr.js';

const CLAVE = 'mis-finanzas-v1', CLAVE_CORREO = 'mis-finanzas-correo';
const MONEDAS = {MXN:'Peso mexicano',USD:'Dólar',EUR:'Euro',ARS:'Peso argentino',BOB:'Boliviano',CLP:'Peso chileno',COP:'Peso colombiano',CRC:'Colón costarricense',DOP:'Peso dominicano',GTQ:'Quetzal',HNL:'Lempira',NIO:'Córdoba',PEN:'Sol peruano',PYG:'Guaraní',UYU:'Peso uruguayo',VES:'Bolívar'};
const PAIS = {MX:'MXN',ES:'EUR',AR:'ARS',BO:'BOB',CL:'CLP',CO:'COP',CR:'CRC',DO:'DOP',GT:'GTQ',HN:'HNL',NI:'NIO',PE:'PEN',PY:'PYG',UY:'UYU',VE:'VES'};
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);

let danado = false;
let estado = cargar();
let vista = 'inicio', mes = fechaLocal().slice(0, 7), busqueda = '';
let relojAviso;
// La conexión con el correo se guarda aparte para que su clave nunca salga en un respaldo.
let correo = cargarCorreo(), consultando = false;

function cargar() {
  const inicial = () => estadoNuevo(PAIS[(navigator.language.split('-')[1] || '').toUpperCase()] || 'USD');
  let t; try { t = localStorage.getItem(CLAVE); } catch { return inicial(); }
  if (!t) return inicial();
  try { return leerRespaldo(t); }
  catch { danado = true; try { localStorage.setItem(CLAVE + '-danado', t); } catch {} return inicial(); }
}
function cargarCorreo() {
  try { const c = JSON.parse(localStorage.getItem(CLAVE_CORREO)); if (c && typeof c.clave === 'string') return {...c, pendientes:limpiar(c.pendientes)}; } catch {}
  return {clave:'', url:'', dolar:0, ultima:0, pendientes:[], sinLeer:[], ignorados:[]};
}
function guardarCorreo() { try { localStorage.setItem(CLAVE_CORREO, JSON.stringify(correo)); return true; } catch { aviso('No se pudo guardar en este dispositivo.'); return false; } }
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); return true; }
  catch { aviso('No se pudo guardar en este dispositivo. Descarga un respaldo en Ajustes.'); return false; }
}

const dinero = (c, compacto) => new Intl.NumberFormat('es-' + (Object.keys(PAIS).find(p => PAIS[p] === estado.moneda) || 'MX'),
  {useGrouping:'always', style:'currency', currency:estado.moneda, currencyDisplay:'narrowSymbol', ...(compacto ? {notation:'compact', maximumFractionDigits:1} : c % 100 ? {minimumFractionDigits:2, maximumFractionDigits:2} : {minimumFractionDigits:0, maximumFractionDigits:0})}).format(c / 100);
const aFecha = f => new Date(f + 'T12:00:00');
const nombreMes = (m, largo = true) => aFecha(m + '-01').toLocaleDateString('es', largo ? {month:'long', year:'numeric'} : {month:'short'});
const cat = id => estado.categorias.find(c => c.id === id) || {nombre:'Otros', icono:'📦'};
const editable = c => (c / 100).toFixed(c % 100 ? 2 : 0);

function aviso(texto, deshacer) {
  const a = $('#aviso'); a.textContent = texto;
  if (deshacer) { const b = document.createElement('button'); b.textContent = 'Deshacer'; b.onclick = () => { a.className = ''; deshacer(); }; a.append(b); }
  a.className = 'ver'; clearTimeout(relojAviso); relojAviso = setTimeout(() => a.className = '', 6000);
}

/* ---------- Pantallas ---------- */
const filaMov = m => `<button class="fila" data-accion="editar" data-id="${esc(m.id)}"><span class="emoji" aria-hidden="true">${esc(cat(m.categoria).icono)}</span>
  <span class="txt"><span>${esc(m.nota || cat(m.categoria).nombre)}</span><span class="sub">${esc(cat(m.categoria).nombre)}</span></span>
  <span class="monto">${m.tipo === 'ingreso' ? '+' : '−'}${dinero(m.monto)}</span></button>`;

function lista(movs) {
  let dia = '';
  return movs.map(m => {
    const cab = m.fecha === dia ? '' : `<div class="dia">${aFecha(m.fecha).toLocaleDateString('es', {weekday:'long', day:'numeric', month:'long'})}</div>`;
    dia = m.fecha; return cab + filaMov(m);
  }).join('');
}
const delMes = () => estado.movimientos.map((m, i) => [m, i]).filter(([m]) => m.fecha.startsWith(mes))
  .sort(([a, i], [b, j]) => b.fecha.localeCompare(a.fecha) || j - i).map(([m]) => m);

function grafica() {
  const meses = [-5,-4,-3,-2,-1,0].map(p => moverMes(mes, p)), datos = meses.map(m => resumen(estado.movimientos, m));
  const max = Math.max(...datos.flatMap(d => [d.ingreso, d.gasto]));
  if (!max) return '';
  const pot = 10 ** Math.floor(Math.log10(max)), tope = [1,2,4,5,10].map(x => x * pot).find(x => x >= max);
  const y = v => 150 - v / tope * 130;
  const barra = (x, v, clase) => { if (!v) return ''; const h = Math.max(150 - y(v), 1), r = Math.min(4, h); return `<path fill="var(--${clase})" d="M${x} 150v${-(h-r)}q0 ${-r} ${r} ${-r}h${16-2*r}q${r} 0 ${r} ${r}v${h-r}z"/>`; };
  return `<section><h2>Últimos 6 meses</h2>
  <div class="leyenda"><span><i class="punto ing"></i>Ingresos</span><span><i class="punto gas"></i>Gastos</span></div>
  <svg viewBox="0 0 360 175" role="group" aria-label="Ingresos y gastos por mes">
  ${[0, tope/2, tope].map(v => `<line x1="52" x2="358" y1="${y(v)}" y2="${y(v)}" stroke="var(--${v ? 'linea' : 'base'})"/><text x="46" y="${y(v)+4}" text-anchor="end">${dinero(v, true)}</text>`).join('')}
  ${datos.map((d, i) => { const x = 54 + i * 51; const t = `${nombreMes(meses[i])}\nIngresos: ${dinero(d.ingreso)}\nGastos: ${dinero(d.gasto)}`;
    return `<g tabindex="0" role="img" aria-label="${esc(t)}" data-globo="${esc(t)}"><rect x="${x}" y="10" width="50" height="165" fill="transparent"/>${barra(x+8, d.ingreso, 'ingreso')}${barra(x+26, d.gasto, 'gasto')}<text x="${x+25}" y="168" text-anchor="middle">${nombreMes(meses[i], false)}</text></g>`; }).join('')}
  </svg>
  <details><summary>Ver como tabla</summary><table><tr><th>Mes</th><th>Ingresos</th><th>Gastos</th></tr>${datos.map((d, i) => `<tr><td>${nombreMes(meses[i])}</td><td>${dinero(d.ingreso)}</td><td>${dinero(d.gasto)}</td></tr>`).join('')}</table></details></section>`;
}

function inicio() {
  const r = resumen(estado.movimientos, mes), movs = delMes();
  const cats = Object.entries(r.porCategoria).sort((a, b) => b[1] - a[1]);
  const viejo = estado.movimientos.length >= 10 && (!estado.respaldo || Date.now() - Date.parse(estado.respaldo) > 30 * 864e5);
  return `<div class="saldo"><span class="sub">${r.ingreso >= r.gasto ? 'Te queda este mes' : 'Gastaste de más este mes'}</span><strong>${dinero(Math.abs(r.ingreso - r.gasto))}</strong>
    <div class="dos"><div><span class="sub"><i class="punto ing"></i>Ingresos</span><b>${dinero(r.ingreso)}</b></div><div><span class="sub"><i class="punto gas"></i>Gastos</span><b>${dinero(r.gasto)}</b></div></div></div>
  ${tarjetaBanco()}
  ${viejo ? `<section><p>${estado.respaldo ? 'Hace más de un mes que no guardas una copia de tus datos.' : 'Aún no has guardado una copia de tus datos.'}</p><button class="boton" data-accion="exportar">Descargar respaldo</button></section>` : ''}
  ${cats.length ? `<section><h2>En qué se fue</h2>${cats.map(([id, v]) => `<div class="barra-fila"><div><span>${esc(cat(id).icono)} ${esc(cat(id).nombre)}</span><span class="monto">${dinero(v)}</span></div><div class="pista" data-globo="${esc(cat(id).nombre)}: ${Math.round(v / r.gasto * 100)}% de tus gastos"><i style="width:${v / cats[0][1] * 100}%"></i></div></div>`).join('')}</section>` : ''}
  ${grafica()}
  ${movs.length ? `<section><h2>Lo más reciente</h2>${lista(movs.slice(0, 5))}</section>` : `<section><p>No hay movimientos en ${nombreMes(mes)}.</p><button class="boton principal" data-accion="nuevo">Agregar movimiento</button></section>`}`;
}

function tarjetaBanco() {
  if (!correo.url) return '';
  const n = correo.pendientes.length;
  return n ? `<section><p><b>${n === 1 ? 'Hay 1 movimiento nuevo' : `Hay ${n} movimientos nuevos`} del banco.</b></p><button class="boton principal" data-accion="revisar">Revisar y agregar</button></section>`
    : `<p class="sub">${consultando ? 'Buscando correos del banco…' : `Banco al día${correo.ultima ? `, ${new Date(correo.ultima).toLocaleString('es', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'})}` : ''}.`}</p>`;
}
function ajustesBanco() {
  if (!correo.url) return `<section><h2>Banco de Chile</h2><p class="sub">Trae tus compras y transferencias desde los avisos que el banco manda a tu Gmail.</p><button class="boton principal" data-accion="conectar">Conectar mi correo</button> <button class="boton" data-accion="tengo-codigo">Ya lo conecté en otro dispositivo</button></section>`;
  const f = correo.sinLeer.length;
  return `<section><h2>Banco de Chile</h2><p class="sub">Conectado. Los pagos de tarjeta no se importan, porque esas compras ya cuentan como gasto.${f ? ` ${f === 1 ? 'Hay 1 aviso que no se pudo leer' : `Hay ${f} avisos que no se pudieron leer`}; revísalos en tu correo.` : ''}</p>
    <div class="botones"><button class="boton principal" data-accion="buscar-correo" ${consultando ? 'disabled' : ''}>${consultando ? 'Buscando…' : 'Buscar ahora'}</button><button class="boton" data-accion="pasar">Pasar al celular</button><button class="boton" data-accion="desconectar">Desconectar</button></div></section>`;
}

function resultados() {
  const q = busqueda.trim().toLowerCase();
  const movs = delMes().filter(m => !q || `${m.nota} ${cat(m.categoria).nombre}`.toLowerCase().includes(q));
  return movs.length ? lista(movs) : `<p class="sub">${q ? 'Nada coincide con tu búsqueda en este mes.' : 'No hay movimientos en este mes.'}</p>`;
}
const movimientos = () => `<section><input id="buscar" type="search" placeholder="Buscar en este mes" aria-label="Buscar en este mes" value="${esc(busqueda)}"><div id="resultados">${resultados()}</div></section>`;

function presupuesto() {
  const r = resumen(estado.movimientos, mes);
  return `<section><h2>Límite por categoría</h2><p class="sub">Toca una categoría para fijar cuánto quieres gastar al mes.</p>
  ${estado.categorias.filter(c => c.tipo === 'gasto').map(c => {
    const lim = estado.presupuestos[c.id], g = r.porCategoria[c.id] || 0;
    return `<button class="fila" data-accion="limite" data-id="${esc(c.id)}"><span class="emoji" aria-hidden="true">${esc(c.icono)}</span><span class="txt"><span>${esc(c.nombre)}</span>
    ${lim ? `<span class="medidor ${g > lim ? 'pasado' : ''}"><i style="display:block;width:${Math.min(100, g / lim * 100)}%"></i></span><span class="sub">${g > lim ? `⚠️ Te pasaste por ${dinero(g - lim)}` : `Te quedan ${dinero(lim - g)} de ${dinero(lim)}`}</span>` : `<span class="sub">Sin límite${g ? ` · llevas ${dinero(g)}` : ''}</span>`}</span><span class="sub">${lim ? 'Cambiar' : 'Fijar'}</span></button>`;
  }).join('')}</section>`;
}

function ajustes() {
  const propias = estado.categorias.filter(c => c.id.startsWith('p-'));
  return `<section><h2>Respaldo</h2><p class="sub">Tus datos viven solo en este dispositivo. Descarga una copia cada mes; también sirve para pasarlos a otro.${estado.respaldo ? ` Última copia: ${new Date(estado.respaldo).toLocaleDateString('es')}.` : ''}</p>
    <div class="botones"><button class="boton principal" data-accion="exportar">Descargar respaldo</button><button class="boton" data-accion="importar">Restaurar respaldo</button><button class="boton" data-accion="csv">Descargar para Excel</button></div><input type="file" id="archivo" accept=".json,application/json" hidden></section>
  ${ajustesBanco()}
  <section><h2>Moneda</h2><select id="moneda" aria-label="Moneda">${Object.entries({...(MONEDAS[estado.moneda] ? {} : {[estado.moneda]:estado.moneda}), ...MONEDAS}).map(([k, v]) => `<option value="${k}" ${k === estado.moneda ? 'selected' : ''}>${v} (${k})</option>`).join('')}</select><p class="sub" style="margin:8px 0 0">Cambia el símbolo, no convierte los montos.</p></section>
  <section><h2>Movimientos fijos</h2>${estado.fijos.length ? estado.fijos.map(f => `<div class="fila"><span class="emoji" aria-hidden="true">${esc(cat(f.categoria).icono)}</span><span class="txt"><span>${esc(f.nota || cat(f.categoria).nombre)}</span><span class="sub">${f.tipo === 'ingreso' ? '+' : '−'}${dinero(f.monto)}, día ${f.dia}</span></span><button class="boton" data-accion="quitar-fijo" data-id="${esc(f.id)}">Quitar</button></div>`).join('') : '<p class="sub">Al agregar un movimiento, marca “Se repite cada mes” y se registrará solo.</p>'}</section>
  <section><h2>Tus categorías</h2>${propias.map(c => `<div class="fila"><span class="emoji" aria-hidden="true">${esc(c.icono)}</span><span class="txt"><span>${esc(c.nombre)}</span><span class="sub">${c.tipo === 'gasto' ? 'Gasto' : 'Ingreso'}</span></span><button class="boton" data-accion="quitar-cat" data-id="${esc(c.id)}">Quitar</button></div>`).join('')}<button class="boton" data-accion="nueva-cat">Agregar categoría</button></section>
  <section><h2>Empezar de cero</h2><button class="boton peligro" data-accion="borrar-todo">Borrar todos los datos</button></section>`;
}

function pintar() {
  $('#mes').hidden = vista === 'ajustes';
  $('#nombre-mes').textContent = nombreMes(mes);
  $('#vista').innerHTML = {inicio, movimientos, presupuesto, ajustes}[vista]();
  $('#globo').hidden = true;
  document.querySelectorAll('nav [data-vista]').forEach(b => b.dataset.vista === vista ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
}

/* ---------- Formularios ---------- */
let alEnviar = null;
function abrir(titulo, cuerpo, boton, enviar, extra = '') {
  $('#formulario').innerHTML = `<h2 id="titulo-dialogo">${esc(titulo)}</h2>${cuerpo}<p class="error" role="alert" hidden></p><div class="botones"><button class="boton principal" type="submit">${esc(boton)}</button><button class="boton" type="button" data-accion="cerrar">Cancelar</button>${extra}</div>`;
  alEnviar = enviar; $('#dialogo').showModal();
}
const cerrar = () => $('#dialogo').close();
function error(t) { const e = $('#formulario .error'); e.textContent = t; e.hidden = false; }

const chipsCat = (tipo, sel) => estado.categorias.filter(c => c.tipo === tipo).map(c => `<label><input type="radio" name="categoria" value="${esc(c.id)}" ${c.id === sel ? 'checked' : ''}><span>${esc(c.icono)} ${esc(c.nombre)}</span></label>`).join('');
const chipsTipo = tipo => `<fieldset><legend>Tipo</legend><div class="chips tipo"><label><input type="radio" name="tipo" value="gasto" ${tipo === 'gasto' ? 'checked' : ''}><span>Gasto</span></label><label><input type="radio" name="tipo" value="ingreso" ${tipo === 'ingreso' ? 'checked' : ''}><span>Ingreso</span></label></div></fieldset>`;

function formMovimiento(m) {
  const hoy = fechaLocal(), fecha = m ? m.fecha : mes === hoy.slice(0, 7) ? hoy : mes + '-01';
  abrir(m ? 'Editar movimiento' : 'Nuevo movimiento', `${chipsTipo(m?.tipo || 'gasto')}
    <label class="campo">Monto<input class="grande" name="monto" inputmode="decimal" autocomplete="off" placeholder="0" value="${m ? editable(m.monto) : ''}" autofocus></label>
    <fieldset><legend>Categoría</legend><div class="chips" id="cats">${chipsCat(m?.tipo || 'gasto', m?.categoria)}</div></fieldset>
    <label class="campo">Nota (opcional)<input name="nota" maxlength="80" autocomplete="off" value="${esc(m?.nota || '')}"></label>
    <label class="campo">Fecha<input type="date" name="fecha" min="2000-01-01" max="2100-12-31" value="${fecha}"></label>
    ${m ? '' : '<label class="check"><input type="checkbox" name="fijo">Se repite cada mes</label>'}`, 'Guardar', d => {
    const monto = leerMonto(d.get('monto'));
    if (!monto) return error('Escribe un monto mayor que cero, por ejemplo 250 o 99.50.');
    if (!d.get('categoria')) return error('Elige una categoría.');
    const f = d.get('fecha');
    if (!/^2[01]\d\d-\d\d-\d\d$/.test(f)) return error('Elige una fecha.');
    const datos = {tipo:d.get('tipo'), monto, categoria:d.get('categoria'), nota:d.get('nota').trim(), fecha:f};
    if (m) { const actual = estado.movimientos.find(x => x.id === m.id); if (actual) Object.assign(actual, datos); }
    else {
      estado.movimientos.push({id:nuevoId(), ...datos});
      if (d.get('fijo')) { const {fecha:_, ...base} = datos; estado.fijos.push({id:nuevoId(), ...base, dia:+f.slice(8), ultimo:f.slice(0, 7)}); aplicarFijos(estado, fechaLocal(), nuevoId); }
    }
    mes = f.slice(0, 7); cerrar(); pintar(); if (guardar()) aviso('Guardado');
  }, m ? `<button class="boton peligro" type="button" data-accion="borrar" data-id="${esc(m.id)}">Borrar</button>` : '');
}

function descargar(nombre, texto, tipo) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], {type:tipo})); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function quitar(coleccion, id, texto) {
  const i = estado[coleccion].findIndex(x => x.id === id); if (i < 0) return;
  const [x] = estado[coleccion].splice(i, 1); pintar();
  if (guardar()) aviso(texto, () => { estado[coleccion].splice(i, 0, x); guardar(); pintar(); });
}

/* ---------- Correo del banco ---------- */
function descartar(ids) { estado.descartados = [...new Set([...estado.descartados, ...ids])].slice(-3000); }

async function consultar(vistos) {
  const r = await fetch(correo.url, {method:'POST', body:JSON.stringify({clave:correo.clave, desde:Math.floor((correo.ultima ? correo.ultima - 7 * 864e5 : Date.now() - 30 * 864e5) / 1000), vistos}), credentials:'omit', signal:AbortSignal.timeout(120000)});
  const d = await r.json();
  if (d.error) throw new Error(d.error === 'clave' ? 'La clave no coincide. Desconecta y vuelve a conectar tu correo.' : 'Google no pudo leer tus correos. Intenta más tarde.');
  return d;
}
async function buscarCorreo(manual) {
  if (!correo.url || consultando || (!manual && Date.now() - correo.ultima < 10 * 60e3)) return;
  consultando = true; if (!$('#dialogo').open) pintar();
  const inicio = Date.now(), url = correo.url; let nuevos = 0;
  try {
    for (let i = 0; i < 40; i++) {
      const vistos = [...new Set([...conocidos(estado), ...correo.pendientes.map(a => a.id), ...correo.sinLeer, ...correo.ignorados])];
      const d = await consultar(vistos);
      if (correo.url !== url) return;
      const ya = new Set(vistos), lista = limpiar(d.avisos).filter(a => !ya.has(a.id)), textos = x => (Array.isArray(x) ? x : []).filter(t => typeof t === 'string');
      const malos = textos((d.avisos || []).map(a => a?.id)).filter(id => !ya.has(id) && !lista.some(a => a.id === id));
      correo.pendientes = [...correo.pendientes, ...lista].sort((a, b) => b.fecha.localeCompare(a.fecha));
      correo.sinLeer = [...new Set([...correo.sinLeer, ...textos(d.sinLeer), ...malos])].slice(-500); correo.ignorados = [...new Set([...correo.ignorados, ...textos(d.ignorados)])].slice(-500);
      nuevos += lista.length; if (!guardarCorreo()) return;
      if (!d.faltan) { correo.ultima = inicio; guardarCorreo(); break; }
    }
    if (manual) aviso(nuevos ? `Movimientos encontrados: ${nuevos}` : 'No hay movimientos nuevos');
  } catch (x) {
    if (manual) aviso(x.name === 'TypeError' || x.name === 'SyntaxError' ? 'No se pudo conectar. Revisa tu internet y que la aplicación web permita acceso a “Cualquier usuario”.' : x.name === 'TimeoutError' ? 'Google tardó demasiado. Intenta de nuevo.' : x.message);
  } finally { consultando = false; if (!$('#dialogo').open) pintar(); }
}

function revisar() {
  const lista = [...correo.pendientes], dolares = lista.some(a => a.moneda === 'USD');
  if (!lista.length) return;
  const valor = a => a.moneda === 'USD' ? 'US$' + (a.monto / 100).toFixed(2).replace('.', ',') : dinero(a.monto);
  abrir('Movimientos del banco', `<p class="sub">Revisa la categoría. La app recordará lo que elijas para cada comercio. Los que desmarques se descartan.${estado.moneda === 'CLP' ? '' : ' Los montos están en pesos chilenos: cambia la moneda en Ajustes.'}</p>
    ${dolares ? `<label class="campo">Valor del dólar en pesos<input name="dolar" inputmode="decimal" autocomplete="off" placeholder="Ej.: 950" value="${correo.dolar ? editable(correo.dolar) : ''}"></label>` : ''}
    ${lista.map((a, i) => { const dup = repetido(estado, a, enPesos(a, correo.dolar)), s = sugerir(estado, a);
      const nota = dup ? 'Parece que ya lo anotaste' : a.propia ? 'Entre tus propias cuentas' : a.clase === 'transferencia' ? 'Transferencia enviada' : a.clase === 'recibida' ? 'Transferencia recibida' : a.medio ? `Tarjeta o cuenta ${a.medio}` : a.detalle;
      return `<div class="aviso-banco"><label class="sel"><input type="checkbox" name="usar" value="${i}" ${dup || a.propia ? '' : 'checked'}><span class="txt"><span>${esc(a.nombre)}</span><span class="sub">${aFecha(a.fecha).toLocaleDateString('es', {day:'numeric', month:'short'})}${nota ? ` · ${esc(nota)}` : ''}</span></span><span class="monto">${a.tipo === 'ingreso' ? '+' : '−'}${valor(a)}</span></label>
      <select name="cat${i}" aria-label="Categoría de ${esc(a.nombre)}">${estado.categorias.filter(c => c.tipo === a.tipo).map(c => `<option value="${esc(c.id)}" ${c.id === s ? 'selected' : ''}>${esc(c.icono)} ${esc(c.nombre)}</option>`).join('')}</select></div>`; }).join('')}`, 'Listo', d => {
    const usar = new Set(d.getAll('usar').map(Number)), dolar = leerMonto(d.get('dolar') || '') || 0;
    if (!dolar && lista.some((a, i) => usar.has(i) && a.moneda === 'USD')) { error('Escribe el valor del dólar para agregar las compras en US$.'); $('#formulario').dolar.focus(); return; }
    if (dolar) correo.dolar = dolar;
    const ya = conocidos(estado), fuera = [];
    lista.forEach((a, i) => {
      if (!usar.has(i)) return fuera.push(a.id);
      if (ya.has(a.id)) return;
      const nota = `${a.nombre}${a.detalle ? `: ${a.detalle}` : ''}${a.moneda === 'USD' ? ` (${valor(a)})` : ''}`.slice(0, 80);
      estado.movimientos.push({id:nuevoId(), tipo:a.tipo, monto:enPesos(a, dolar), categoria:d.get('cat' + i), nota, fecha:a.fecha, correo:a.id, comercio:clave(a.nombre)});
    });
    descartar(fuera);
    if (!guardar()) return;
    const hechos = new Set(lista.map(a => a.id)); correo.pendientes = correo.pendientes.filter(a => !hechos.has(a.id)); guardarCorreo();
    cerrar(); pintar(); aviso(`Agregados: ${usar.size}${fuera.length ? `. Descartados: ${fuera.length}` : ''}`);
  });
}

const huella = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
async function copiar(texto, b) {
  try { await navigator.clipboard.writeText(texto); b.textContent = 'Copiado ✓'; } catch { error('Tu navegador no permitió copiar. Prueba en Chrome.'); }
}
const traer = async f => { const r = await fetch(f); if (!r.ok) throw 0; return r.text(); };
function conectar() {
  if (!correo.clave) { correo.clave = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''); if (!guardarCorreo()) return; }
  abrir('Conectar mi correo', `<p class="sub">Se hace una vez, de preferencia en una computadora. Crea un lector gratuito dentro de tu cuenta de Google, con permiso de solo lectura.</p>
    <ol><li>Abre <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">un proyecto nuevo de Apps Script</a> con el Gmail donde te escribe el banco.</li>
    <li>En <b>Configuración del proyecto</b> (engranaje), marca <b>Mostrar el archivo de manifiesto “appsscript.json”</b>.</li>
    <li>Vuelve al <b>Editor</b>. Reemplaza todo el contenido de <b>appsscript.json</b> por los permisos.<br><button class="boton" type="button" data-accion="copiar-permisos">Copiar permisos</button></li>
    <li>Reemplaza todo el contenido de <b>Código.gs</b> por el código, y guarda ambos archivos.<br><button class="boton" type="button" data-accion="copiar-codigo">Copiar código</button></li>
    <li>Toca <b>Implementar &gt; Nueva implementación</b>, tipo <b>Aplicación web</b>. Ejecutar como: <b>Yo</b>. Acceso: <b>Cualquier usuario</b>. Luego <b>Implementar</b> y autoriza.<br><span class="sub">Google avisará que no verificó la app: es la tuya. Entra en Configuración avanzada para continuar.</span></li>
    <li>Copia la <b>URL de la aplicación web</b> y pégala aquí.</li></ol>
    <label class="campo">URL de la aplicación web<input name="url" inputmode="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec"></label>`, 'Conectar', d => {
    const url = d.get('url').trim();
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) return error('La URL debe empezar con https://script.google.com/macros/s/ y terminar en /exec.');
    correo.url = url; correo.ultima = 0; if (!guardarCorreo()) return; if (!estado.movimientos.length && estado.moneda !== 'CLP') { estado.moneda = 'CLP'; guardar(); } cerrar(); buscarCorreo(true);
  });
}

function usarConexion(c) {
  correo = {clave:c.clave, url:c.url, dolar:correo.dolar, ultima:0, pendientes:[], sinLeer:[], ignorados:[]};
  if (!guardarCorreo()) return;
  if (!estado.movimientos.length && estado.moneda !== 'CLP') { estado.moneda = 'CLP'; guardar(); }
  vista = 'inicio'; cerrar(); pintar(); buscarCorreo(true);
}
function pasar() {
  const enlace = `${location.origin}${location.pathname}#conectar=${codigoConexion(correo)}`, m = qr(enlace), n = m.length;
  const d = m.flatMap((f, y) => f.map((o, x) => o ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('');
  abrir('Pasar al celular', `<p>Escanea este código con la cámara del celular y confirma allí.</p>
    <svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="Código QR con la conexión" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#000" d="${d}"/></svg>
    <p class="sub">Contiene tu clave: no le tomes captura ni lo compartas. Pasa la conexión, no los movimientos ya agregados; para esos usa el respaldo.</p>`, 'Listo', cerrar);
}
// El celular llega aquí al escanear el QR. La clave se quita de la dirección de inmediato.
function recibirEnlace() {
  if (!location.hash.startsWith('#conectar=')) return;
  const c = leerConexion(location.hash.slice(10)); history.replaceState(null, '', location.pathname);
  if ($('#dialogo').open) cerrar();
  if (!c) return aviso('El código no es válido. Vuelve a escanearlo.');
  const codigo = codigoConexion(c);
  abrir('¿Conectar este dispositivo?', `<p>Traerá aquí los movimientos de tu banco. Continúa solo si acabas de escanear el código desde tu propia computadora.${correo.url ? ' Reemplaza la conexión actual.' : ''}</p>
    ${/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? `<p class="sub">¿Usas la app desde el ícono en tu iPhone? No conectes aquí: copia el código, abre la app desde el ícono y pégalo en Ajustes &gt; Ya lo conecté en otro dispositivo.</p><p><button class="boton" type="button" data-accion="copiar-conexion" data-codigo="${esc(codigo)}">Copiar código</button></p>` : ''}`, 'Conectar', () => usarConexion(c));
}

const acciones = {
  pasar,
  'copiar-conexion': b => copiar(b.dataset.codigo, b),
  'tengo-codigo': () => abrir('Usar una conexión existente', `<p>En el dispositivo ya conectado, abre <b>Ajustes &gt; Pasar al celular</b> y escanea el código con la cámara de este.</p><label class="campo">O pega aquí el código copiado<input name="codigo" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`, 'Conectar', d => {
    const c = leerConexion(d.get('codigo')); if (!c) return error('Ese código no es válido. Cópialo completo.'); usarConexion(c);
  }),
  conectar, revisar,
  'buscar-correo': () => buscarCorreo(true),
  'copiar-permisos': async b => { try { copiar(await traer('correo-permisos.json'), b); } catch { error('No se pudo cargar. Revisa tu internet.'); } },
  'copiar-codigo': async b => { try { copiar((await traer('correo.gs.txt')).replace('__HUELLA__', await huella(correo.clave)), b); } catch { error('No se pudo cargar. Revisa tu internet.'); } },
  desconectar: () => abrir('¿Desconectar tu correo?', '<p>Los movimientos ya agregados se conservan. Para quitar también el lector, borra el proyecto en script.google.com.</p>', 'Desconectar', () => {
    correo = {clave:'', url:'', dolar:correo.dolar, ultima:0, pendientes:[], sinLeer:[], ignorados:[]}; if (guardarCorreo()) aviso('Correo desconectado'); cerrar(); pintar(); }),
  mes: b => { mes = moverMes(mes, +b.dataset.paso); pintar(); },
  nuevo: () => formMovimiento(),
  editar: b => { const m = estado.movimientos.find(m => m.id === b.dataset.id); if (m) formMovimiento(m); },
  cerrar,
  borrar: b => { cerrar(); const m = estado.movimientos.find(x => x.id === b.dataset.id); if (m?.correo) descartar([m.correo]); quitar('movimientos', b.dataset.id, 'Movimiento borrado'); },
  'quitar-fijo': b => quitar('fijos', b.dataset.id, 'Ya no se repetirá'),
  'quitar-cat': b => {
    const id = b.dataset.id;
    if ([...estado.movimientos, ...estado.fijos].some(m => m.categoria === id)) return aviso('Esta categoría tiene movimientos. Cámbialos a otra antes de quitarla.');
    delete estado.presupuestos[id]; quitar('categorias', id, 'Categoría quitada');
  },
  'nueva-cat': () => abrir('Nueva categoría', `${chipsTipo('gasto')}<label class="campo">Nombre<input name="nombre" maxlength="24" autocomplete="off" autofocus></label><label class="campo">Emoji (opcional)<input name="icono" maxlength="8" autocomplete="off" placeholder="🏷️"></label>`, 'Agregar', d => {
    const nombre = d.get('nombre').trim(); if (!nombre) return error('Escribe un nombre.');
    estado.categorias.push({id:'p-' + nuevoId(), nombre, icono:d.get('icono').trim() || '🏷️', tipo:d.get('tipo')}); cerrar(); pintar(); if (guardar()) aviso('Categoría agregada');
  }),
  limite: b => { const c = cat(b.dataset.id), lim = estado.presupuestos[c.id];
    abrir(`Límite mensual: ${c.nombre}`, `<label class="campo">Monto<input class="grande" name="monto" inputmode="decimal" autocomplete="off" placeholder="0" value="${lim ? editable(lim) : ''}" autofocus></label><p class="sub">Déjalo vacío para quitar el límite.</p>`, 'Guardar', d => {
      const t = d.get('monto').trim(), v = leerMonto(t); if (t && t !== '0' && !v) return error('Escribe un monto, por ejemplo 3000.');
      if (v) estado.presupuestos[c.id] = v; else delete estado.presupuestos[c.id];
      cerrar(); pintar(); if (guardar()) aviso('Guardado');
    }); },
  exportar: () => { estado.respaldo = new Date().toISOString(); descargar(`mis-finanzas-${fechaLocal()}.json`, JSON.stringify(estado), 'application/json'); guardar(); pintar(); },
  csv: () => descargar(`mis-finanzas-${fechaLocal()}.csv`, aCSV(estado), 'text/csv'),
  importar: () => $('#archivo').click(),
  'borrar-todo': () => abrir('¿Borrar todos los datos?', '<p>Se borran movimientos, límites y categorías de este dispositivo. Solo podrás recuperarlos con un respaldo.</p>', 'Borrar todo', () => {
    estado = estadoNuevo(estado.moneda); cerrar(); pintar(); if (guardar()) aviso('Datos borrados'); }),
};

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.vista) { vista = b.dataset.vista; busqueda = ''; pintar(); scrollTo(0, 0); }
  else if (b.dataset.accion) acciones[b.dataset.accion](b);
});
$('#formulario').addEventListener('submit', e => { e.preventDefault(); alEnviar(new FormData(e.target)); });
$('#formulario').addEventListener('change', e => { if (e.target.name === 'tipo' && $('#cats')) $('#cats').innerHTML = chipsCat(e.target.value); });
document.addEventListener('input', e => { if (e.target.id === 'buscar') { busqueda = e.target.value; $('#resultados').innerHTML = resultados(); } });
document.addEventListener('change', async e => {
  if (e.target.id === 'moneda') { estado.moneda = e.target.value; pintar(); if (guardar()) aviso('Moneda cambiada'); }
  if (e.target.id === 'archivo' && e.target.files[0]) {
    const f = e.target.files[0]; let nuevo;
    try { nuevo = leerRespaldo(await f.text()); } catch (x) { e.target.value = ''; return aviso(x.message); }
    e.target.value = '';
    abrir('¿Restaurar este respaldo?', `<p>Contiene ${nuevo.movimientos.length} movimientos y reemplaza los ${estado.movimientos.length} que hay en este dispositivo.</p>`, 'Restaurar', () => {
      estado = nuevo; aplicarFijos(estado, fechaLocal(), nuevoId); cerrar(); pintar(); if (guardar()) aviso('Respaldo restaurado'); });
  }
});

/* Detalle al pasar el cursor, tocar o enfocar una gráfica */
function globo(e) {
  const g = $('#globo'), o = e.target.closest?.('[data-globo]'); if (!o) { g.hidden = true; return; }
  g.textContent = o.dataset.globo; g.hidden = false;
  const r = o.getBoundingClientRect(), x = e.clientX ?? r.left + r.width / 2;
  g.style.left = Math.max(8, Math.min(x - g.offsetWidth / 2, innerWidth - g.offsetWidth - 8)) + 'px';
  g.style.top = Math.max(8, r.top - g.offsetHeight - 6) + 'px';
}
['pointermove', 'pointerdown', 'focusin'].forEach(t => document.addEventListener(t, globo));
document.addEventListener('scroll', () => $('#globo').hidden = true, {passive:true});

function registrarFijos() { const n = aplicarFijos(estado, fechaLocal(), nuevoId); if (n) { if (!$('#dialogo').open) pintar(); if (guardar()) aviso(n === 1 ? 'Se registró 1 movimiento fijo' : `Se registraron ${n} movimientos fijos`); } }
addEventListener('hashchange', recibirEnlace);
addEventListener('storage', e => { if (e.key === CLAVE_CORREO) { correo = cargarCorreo(); if (!$('#dialogo').open) pintar(); } if (e.key === CLAVE) { estado = cargar(); if ($('#dialogo').open) cerrar(); pintar(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { registrarFijos(); buscarCorreo(); } });
pintar(); registrarFijos(); buscarCorreo(); recibirEnlace();
if (danado) aviso('Los datos guardados estaban dañados. Restaura tu último respaldo en Ajustes.');
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
