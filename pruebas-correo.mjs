// Ejecutar con: node pruebas-correo.mjs   (todos los datos son inventados)
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const ctx = vm.createContext({});
vm.runInContext(readFileSync('docs/correo.gs.txt', 'utf8') + ';globalThis.x={aTexto,leerAviso,clasificar,doPost}', ctx);
const {aTexto, clasificar} = ctx.x, plano = o => JSON.parse(JSON.stringify(o));
const td = (...f) => '<style>p{x:1}</style><table>' + f.map(r => '<tr>' + r.map(c => `<td>${c}</td>`).join('') + '</tr>').join('') + '</table>';
const compra = t => td(['Banco de Chile'], ['Ana P&eacute;rez Soto:'], [`Te informamos que se ha realizado una compra por ${t}. Revisa Saldos`]);
const terceros = n => td(['Comprobante de Transferencia a terceros'], ['Estimado(a): <b>Ana P&eacute;rez</b>'], ['Te informamos que has realizado una Transferencia a terceros en forma exitosa'], ['Origen'], ['N&ordm; de Cuenta', '00-111'], ['Destino'], ['Nombre y Apellido', n], ['Rut', '1-9'], ['Monto', '$30.000'], ['Mensaje', ''], ['Fecha y Hora: mi&eacute;rcoles 23 de diciembre de 2026 21:23']);
const aviso = (de, a) => td([`Estimado(a): <b>${a}</b>`], [`Te informamos que nuestro(a) cliente <b>${de}</b> ha efectuado una transferencia de fondos a tu cuenta con el siguiente detalle:`], ['Fecha', '14/12/2026'], ['Monto', '$112.000'], ['Número de comprobante', 'T1'], ['Fecha y Hora: lunes 14 de diciembre de 2026 21:56']);
const correos = {
  cuenta: compra('$5.600 con cargo a Cuenta ****1111 en CAFE EL PUERTO el 24/12/2026 13:52'),
  credito: compra('$1.436.202 con Tarjeta de Cr&eacute;dito ****2222 en HOTEL * AB12 el 01/12/2026 00:10'),
  dolar: compra('US$20,50 con Tarjeta de Cr&eacute;dito ****2222 en SOFTWARE* SUB el 28/11/2026 23:57'),
  tercero: terceros('Pedro Rojas'), propia: terceros('Ana Pérez Soto'),
  fondos: td(['Estimado(a) Ana Pérez Soto Le informamos que usted ha efectuado una transferencia de fondos a Pagos Sur, el día 3 de diciembre de 2026, desde su <b>Cuenta Corriente 1.</b>'], ['Fecha', '03/12/2026'], ['Monto', '$3.000'], ['ID', 'T']),
  comercio: td(['Comprobante de pago electrónico'], ['Rut', '1-9'], ['Comercio', 'PORTAL PAGO'], ['Detalle del pago'], ['Descripción', 'Precio', 'Cantidad', 'Monto'], ['Autopista Uno', '$23.500', '1', '$23.500'], ['Autopista Dos', '$22.593', '1', '$22.593'], ['Monto total', '$46.093'], ['Fecha y Hora'], ['miércoles 16 de diciembre 2026 17:38 Hrs.']),
  cuota: td(['Estimado(a) Ana Pérez Soto Te informamos que has realizado un <b>Pago de Cuota de tu Crédito de Consumo N° 1</b>, el día 29/11/2026.'], ['Fecha de Vencimiento', '28/12/2026'], ['Interés', '$147.608'], ['Fecha', '29/11/2026'], ['Monto Pagado', '$ 299.228'], ['fin']),
  recibida: aviso('Luis Mora', 'Ana Pérez'), copia: aviso('Ana Perez', 'Carla Díaz'),
  raro: td(['Se ha anulado la compra por $5.600']), vacio: '',
};
const r = plano(clasificar(Object.entries(correos).map(([id, h]) => ({id, texto: aTexto(h)}))));
const a = Object.fromEntries(r.avisos.map(x => [x.id, x]));
const v = (id, monto, fecha, nombre) => assert.deepEqual([a[id]?.monto, a[id]?.fecha, a[id]?.nombre], [monto, fecha, nombre], id);
v('cuenta', 560000, '2026-12-24', 'CAFE EL PUERTO');
v('credito', 143620200, '2026-12-01', 'HOTEL * AB12');
v('dolar', 2050, '2026-11-28', 'SOFTWARE* SUB'); assert.equal(a.dolar.moneda, 'USD'); assert.equal(a.cuenta.moneda, 'CLP');
v('tercero', 3000000, '2026-12-23', 'Pedro Rojas'); assert.ok(!a.tercero.propia); assert.ok(a.propia.propia);
v('fondos', 300000, '2026-12-03', 'Pagos Sur');
v('comercio', 4609300, '2026-12-16', 'PORTAL PAGO'); assert.equal(a.comercio.detalle, 'Autopista Uno, Autopista Dos');
v('cuota', 29922800, '2026-11-29', 'Cuota crédito de consumo');
v('recibida', 11200000, '2026-12-14', 'Luis Mora'); assert.equal(a.recibida.tipo, 'ingreso');
assert.deepEqual(r.ignorados, ['copia']); assert.deepEqual(r.sinLeer.sort(), ['raro', 'vacio']);

// La puerta de entrada: sin clave correcta no se toca Gmail.
let lecturas = 0;
const b64 = s => Buffer.from(s, 'utf8').toString('base64url');
const g = vm.createContext({
  ContentService: {MimeType: {JSON: 1}, createTextOutput: t => ({setMimeType: () => t})},
  Utilities: {DigestAlgorithm: {SHA_256: 1}, computeDigest: (_, t) => [...new Int8Array(createHash('sha256').update(t).digest())], base64DecodeWebSafe: s => Buffer.from(s, 'base64url'), newBlob: b => ({getDataAsString: c => Buffer.from(b).toString(c === 'UTF-8' ? 'utf8' : 'latin1')})},
  Gmail: {Users: {Messages: {
    list: () => { lecturas++; return {messages: ['ok', 'falso', 'visto'].map(id => ({id}))}; },
    get: (_, id) => ({payload: {headers: [{name: 'From', value: id === 'falso' ? '"enviodigital@bancochile.cl" <x@malo.example>' : 'Banco <enviodigital@bancochile.cl>'}], parts: [{mimeType: 'text/html', body: {data: b64(correos.cuenta)}}]}}),
  }}},
});
const K = 'k'.repeat(64);
vm.runInContext(readFileSync('docs/correo.gs.txt', 'utf8').replace('__HUELLA__', createHash('sha256').update(K).digest('hex')), g);
const pedir = o => JSON.parse(g.doPost({postData: {contents: JSON.stringify(o)}}));
assert.deepEqual(pedir({clave: 'mala', desde: 1}), {error: 'clave'}); assert.deepEqual(pedir({desde: 1}), {error: 'clave'}); assert.deepEqual(pedir({clave: createHash('sha256').update(K).digest('hex'), desde: 1}), {error: 'clave'}); assert.equal(lecturas, 0);
const ok = pedir({clave: K, desde: 1, vistos: ['visto']});
assert.deepEqual([ok.avisos.map(x => x.id), ok.sinLeer, ok.faltan], [['ok'], ['falso'], 0]);
console.log('Correo: todo bien');
