// Movimientos que llegan del correo del banco: sugerencias y revisión. Sin pantalla ni red.
import {fechaLocal} from './logica.js';

const REGLAS = [
  ['deudas', /cr[eé]dito de consumo/], ['servicios', /seguro|autopista|entel|movistar|claro|wom\b|vtr|enel|cge|aguas|metrogas|lipigas|abastible|gasco/],
  ['salud', /farmacia|cruz verde|salcobrand|ahumada|clinica|hospital|medic|dental|procedimiento/],
  ['ocio', /netflix|spotify|hbo|disney|crunchyroll|youtube|prime video|steam|roblox|playstation|xbox|microsoft|cine|airbnb|booking|hotel/],
  ['transporte', /uber(?! ?eats)|cabify|didi(?! ?food)|copec|shell|aramco|petrobras|metro|bip|movired|estacionamiento|parking/],
  ['comida', /pedidosya|uber ?eats|rappi|mcdonald|burger|pizza|sushi|restaur|cafe|coffee|starbucks|sbx|panaderia|sodexo|delicias/],
  ['super', /lider|^exp \d|jumbo|santa isabel|unimarc|tottus|acuenta|almacen|minimarket|supermercado/],
  ['ropa', /falabella|ripley|paris|hites|zara|h&m|puma|adidas|nike/],
];
export const clave = n => n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();

// Primero lo que la persona eligió antes para ese comercio; si no hay, una regla general.
export function sugerir(estado, a) {
  const k = clave(a.nombre), existe = id => estado.categorias.some(c => c.id === id && c.tipo === a.tipo);
  for (let i = estado.movimientos.length - 1; i >= 0; i--) {
    const m = estado.movimientos[i];
    if (m.comercio === k && m.tipo === a.tipo && existe(m.categoria)) return m.categoria;
  }
  if (a.tipo === 'ingreso') return 'otros-ing';
  const t = k + ' ' + clave(a.detalle || '');
  return a.clase === 'transferencia' ? 'otros' : REGLAS.find(([, r]) => r.test(t))?.[0] || 'otros';
}

// ¿Ya hay uno anotado a mano (o fijo) con el mismo monto y fecha cercana?
export function repetido(estado, a, monto) {
  const dia = f => Date.parse(f + 'T00:00:00Z') / 864e5;
  return estado.movimientos.some(m => !m.correo && m.tipo === a.tipo && m.monto === monto && Math.abs(dia(m.fecha) - dia(a.fecha)) <= 2);
}

// Código para pasar la conexión a otro dispositivo: ID del lector + clave.
export function codigoConexion(c) { const m = /\/macros\/s\/([\w-]+)\/exec$/.exec(c.url); return m ? `${m[1]}.${c.clave}` : null; }
// Acepta el código solo o el enlace completo del QR; null si no es válido.
export function leerConexion(t) {
  const m = /^(?:https?:\/\/\S+#conectar=)?([\w-]{10,200})\.([0-9a-f]{64})$/.exec(String(t).trim());
  return m ? {url:`https://script.google.com/macros/s/${m[1]}/exec`, clave:m[2]} : null;
}

export const enPesos = (a, dolar) => a.moneda === 'USD' ? (dolar ? Math.round(a.monto * dolar / 1e4) * 100 : null) : a.monto;

export const conocidos = estado => new Set([...estado.movimientos.map(m => m.correo).filter(Boolean), ...estado.descartados]);

// Acepta solo avisos con la forma esperada.
export function limpiar(lista) {
  return (Array.isArray(lista) ? lista : []).filter(a => a && typeof a.id === 'string' && /^[\w-]{1,64}$/.test(a.id) && typeof a.nombre === 'string' && Number.isSafeInteger(a.monto) && a.monto > 0
    && ['gasto', 'ingreso'].includes(a.tipo) && ['CLP', 'USD'].includes(a.moneda) && /^2\d{3}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(a.fecha)
    && fechaLocal(new Date(a.fecha + 'T12:00:00')) === a.fecha)
    .map(a => ({id:a.id, tipo:a.tipo, moneda:a.moneda, monto:a.monto, fecha:a.fecha, nombre:a.nombre.slice(0, 80), detalle:String(a.detalle || '').slice(0, 80), clase:String(a.clase || ''), medio:/^\d{4}$/.test(a.medio) ? a.medio : '', propia:a.propia === true}));
}
