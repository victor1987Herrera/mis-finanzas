// Ejecutar con: node pruebas.mjs
import assert from 'node:assert/strict';
import {leerMonto, moverMes, fechaEnMes, aplicarFijos, resumen, estadoNuevo, leerRespaldo, aCSV} from './docs/logica.js';
for (const [t, v] of [['1500',150000],['1,500',150000],['1.500,50',150050],['1,234,567.8',123456780],['99.5',9950],['0,99',99],['$ 20',2000],['0',null],['',null],['abc',null],['-5',null],['1.2345',null],['.',null]])
  assert.equal(leerMonto(t), v, t);
assert.equal(moverMes('2026-12', 1), '2027-01'); assert.equal(moverMes('2026-01', -1), '2025-12');
assert.equal(fechaEnMes('2027-02', 31), '2027-02-28');
const e = estadoNuevo('MXN'); let n = 0; const id = () => String(n++);
e.fijos.push({id:'f', tipo:'gasto', monto:100, categoria:'casa', nota:'=renta "x"', dia:31, ultimo:'2026-12'});
assert.equal(aplicarFijos(e, '2027-03-30', id), 2);
assert.equal(aplicarFijos(e, '2027-03-30', id), 0);
assert.equal(aplicarFijos(e, '2027-03-31', id), 1);
assert.deepEqual(e.movimientos.map(m => m.fecha), ['2027-01-31','2027-02-28','2027-03-31']);
assert.equal(resumen(e.movimientos, '2027-02').gasto, 100);
assert.deepEqual(leerRespaldo(JSON.stringify(e)), e);
for (const malo of ['x', 'null', '{}', JSON.stringify({...e, movimientos:[{...e.movimientos[0], monto:-1}]}), JSON.stringify({...e, movimientos:[{...e.movimientos[0], fecha:'2027-02-31'}]})]) assert.throws(() => leerRespaldo(malo), /respaldo válido/);
assert.match(aCSV(e), /"'=renta ""x""",1\.00/);
console.log('Todo bien');
