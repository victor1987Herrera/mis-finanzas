// Lógica pura (sin pantalla). Los montos se guardan en centavos enteros.
export const CATEGORIAS = [
  ['comida','Comida','🍽️','gasto'],['super','Súper','🛒','gasto'],['transporte','Transporte','🚌','gasto'],
  ['casa','Casa','🏠','gasto'],['servicios','Servicios','💡','gasto'],['salud','Salud','💊','gasto'],
  ['ocio','Ocio','🎬','gasto'],['ropa','Ropa','👕','gasto'],['deudas','Deudas','💳','gasto'],
  ['ahorro','Ahorro','🐷','gasto'],['otros','Otros','📦','gasto'],
  ['sueldo','Sueldo','💼','ingreso'],['extra','Extra','✨','ingreso'],['otros-ing','Otros','💰','ingreso'],
].map(([id,nombre,icono,tipo]) => ({id,nombre,icono,tipo}));

export const estadoNuevo = moneda => ({version:1, moneda, movimientos:[], fijos:[], presupuestos:{}, categorias:structuredClone(CATEGORIAS), respaldo:null, descartados:[]});

// Devuelve centavos, o null si no es un monto claro. Acepta 1500, 1,500.50 y 1.500,50
export function leerMonto(texto) {
  let t = String(texto).replace(/[\s$€]/g, '');
  if (!/\d/.test(t)) return null;
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) t = t.replace(/,/g, '');
  else if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d*[.,]?\d{0,2}$/.test(t)) t = t.replace(',', '.');
  else return null;
  const c = Math.round(Number(t) * 100);
  return c > 0 && c <= 1e13 ? c : null;
}

const dos = n => String(n).padStart(2, '0');
export const fechaLocal = (d = new Date()) => `${d.getFullYear()}-${dos(d.getMonth()+1)}-${dos(d.getDate())}`;
export function moverMes(mes, paso) {
  const [a, m] = mes.split('-').map(Number), n = a * 12 + m - 1 + paso;
  return `${String(Math.floor(n / 12)).padStart(4, '0')}-${dos(n % 12 + 1)}`;
}
export function fechaEnMes(mes, dia) {
  const [a, m] = mes.split('-').map(Number);
  return `${mes}-${dos(Math.min(dia, new Date(a, m, 0).getDate()))}`;
}

// Crea los movimientos fijos pendientes hasta hoy. Devuelve cuántos agregó.
export function aplicarFijos(estado, hoy, nuevoId) {
  let n = 0;
  for (const f of estado.fijos) {
    for (let mes = moverMes(f.ultimo, 1); fechaEnMes(mes, f.dia) <= hoy; mes = moverMes(mes, 1)) {
      estado.movimientos.push({id:nuevoId(), tipo:f.tipo, monto:f.monto, categoria:f.categoria, nota:f.nota, fecha:fechaEnMes(mes, f.dia)});
      f.ultimo = mes; n++;
    }
  }
  return n;
}

export function resumen(movs, mes) {
  const r = {ingreso:0, gasto:0, porCategoria:{}};
  for (const m of movs) if (m.fecha.startsWith(mes)) {
    r[m.tipo] += m.monto;
    if (m.tipo === 'gasto') r.porCategoria[m.categoria] = (r.porCategoria[m.categoria] || 0) + m.monto;
  }
  return r;
}

// Valida un respaldo; lanza un error si el archivo no sirve.
export function leerRespaldo(texto) {
  const malo = () => { throw new Error('El archivo no es un respaldo válido de Mis Finanzas.'); };
  let d; try { d = JSON.parse(texto); } catch { malo(); }
  const str = x => typeof x === 'string', tipo = x => x === 'gasto' || x === 'ingreso';
  const cent = x => Number.isSafeInteger(x) && x > 0;
  const mesOk = x => str(x) && /^[12]\d{3}-(0[1-9]|1[0-2])$/.test(x);
  const fecha = x => str(x) && x.length === 10 && mesOk(x.slice(0,7)) && /^\d\d$/.test(x.slice(8)) && +x.slice(8) >= 1 && x === fechaEnMes(x.slice(0,7), +x.slice(8));
  if (!d || d.version !== 1 || ![d.movimientos, d.fijos, d.categorias].every(Array.isArray) || !d.presupuestos || typeof d.presupuestos !== 'object') malo();
  if (!str(d.moneda) || !/^[A-Z]{3}$/.test(d.moneda)) malo();
  if (!d.categorias.every(c => c && str(c.id) && str(c.nombre) && str(c.icono) && tipo(c.tipo))) malo();
  const ids = new Set(d.categorias.map(c => c.id));
  const comun = m => m && str(m.id) && tipo(m.tipo) && cent(m.monto) && ids.has(m.categoria) && str(m.nota);
  if (!d.movimientos.every(m => comun(m) && fecha(m.fecha))) malo();
  if (!d.fijos.every(f => comun(f) && mesOk(f.ultimo) && Number.isInteger(f.dia) && f.dia >= 1 && f.dia <= 31)) malo();
  if (!Object.entries(d.presupuestos).every(([k, v]) => ids.has(k) && cent(v))) malo();
  const textos = x => Array.isArray(x) ? x.filter(str) : [];
  if (!d.movimientos.every(m => [m.correo, m.comercio].every(x => x === undefined || str(x)))) malo();
  return {version:1, descartados:textos(d.descartados), moneda:d.moneda, movimientos:d.movimientos, fijos:d.fijos, presupuestos:d.presupuestos, categorias:d.categorias, respaldo:str(d.respaldo) ? d.respaldo : null};
}

export function aCSV(estado) {
  const nombre = Object.fromEntries(estado.categorias.map(c => [c.id, c.nombre]));
  // El apóstrofo evita que Excel ejecute como fórmula un texto que empiece con = + - @
  const celda = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const filas = [...estado.movimientos].sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map(m => [celda(m.fecha), celda(m.tipo), celda(nombre[m.categoria]), celda(m.nota), (m.monto / 100).toFixed(2)].join(','));
  return '\ufeff' + ['Fecha,Tipo,Categoría,Nota,Monto', ...filas].join('\r\n');
}
