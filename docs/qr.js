// Genera un código QR (modo bytes, corrección L, versiones 1 a 15) sin depender de otros servicios.
const ECC = [7,10,15,20,26,18,20,24,30,18,20,24,26,30,22], BLOQUES = [1,1,1,1,1,2,2,2,2,4,4,4,4,4,6];
const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) z = (z << 1) ^ ((z >>> 7) * 0x11d) ^ (((y >>> i) & 1) * x); return z; };

function modulosCrudos(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
}
function divisor(g) {
  const r = Array(g).fill(0); r[g - 1] = 1; let raiz = 1;
  for (let i = 0; i < g; i++) { for (let j = 0; j < g; j++) { r[j] = mul(r[j], raiz); if (j + 1 < g) r[j] ^= r[j + 1]; } raiz = mul(raiz, 2); }
  return r;
}
function resto(datos, div) {
  const r = div.map(() => 0);
  for (const b of datos) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => r[i] ^= mul(c, f)); }
  return r;
}
const MASCARAS = [(x,y)=>(x+y)%2, (x,y)=>y%2, (x,y)=>x%3, (x,y)=>(x+y)%3, (x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2, (x,y)=>x*y%2+x*y%3, (x,y)=>(x*y%2+x*y%3)%2, (x,y)=>((x+y)%2+x*y%3)%2];

// Devuelve una matriz de booleanos (true = oscuro). `forzada` fija la máscara, para las pruebas.
export function qr(texto, forzada) {
  const bytes = [...new TextEncoder().encode(texto)];
  let v = 1, cap;
  for (;; v++) {
    if (v > 15) throw new Error('Texto demasiado largo');
    cap = Math.floor(modulosCrudos(v) / 8) - ECC[v - 1] * BLOQUES[v - 1];
    if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= cap * 8) break;
  }
  const bits = [], poner = (n, l) => { for (let i = l - 1; i >= 0; i--) bits.push((n >>> i) & 1); };
  poner(4, 4); poner(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => poner(b, 8));
  poner(0, Math.min(4, cap * 8 - bits.length)); poner(0, (8 - bits.length % 8) % 8);
  for (let p = 0xec; bits.length < cap * 8; p ^= 0xec ^ 0x11) poner(p, 8);
  const datos = []; for (let i = 0; i < bits.length; i += 8) datos.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  const nb = BLOQUES[v - 1], ec = ECC[v - 1], crudos = Math.floor(modulosCrudos(v) / 8), cortos = nb - crudos % nb, largo = Math.floor(crudos / nb) - ec, div = divisor(ec);
  const bd = [], be = []; for (let i = 0, k = 0; i < nb; i++) { const d = datos.slice(k, k += largo + (i < cortos ? 0 : 1)); bd.push(d); be.push(resto(d, div)); }
  const final = [];
  for (let i = 0; i <= largo; i++) bd.forEach(d => { if (i < d.length) final.push(d[i]); });
  for (let i = 0; i < ec; i++) be.forEach(e => final.push(e[i]));

  const n = v * 4 + 17, m = Array.from({length:n}, () => Array(n).fill(false)), fijo = Array.from({length:n}, () => Array(n).fill(false));
  const f = (x, y, o) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = !!o; fijo[y][x] = true; } };
  for (let i = 0; i < n; i++) { f(6, i, i % 2 === 0); f(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); f(cx + dx, cy + dy, d !== 2 && d !== 4); }
  if (v > 1) {
    const c = Math.floor(v / 7) + 2, paso = Math.ceil((v * 4 + 4) / (c * 2 - 2)) * 2, pos = [6];
    for (let p = n - 7; pos.length < c; p -= paso) pos.splice(1, 0, p);
    pos.forEach((x, i) => pos.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === c - 1) || (i === c - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) f(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  }
  const formato = k => {
    let r = 8 | k; const d = r; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = (d << 10 | r) ^ 0x5412, bit = i => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) f(8, i, bit(i)); f(8, 7, bit(6)); f(8, 8, bit(7)); f(7, 8, bit(8));
    for (let i = 9; i < 15; i++) f(14 - i, 8, bit(i)); for (let i = 0; i < 8; i++) f(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) f(8, n - 15 + i, bit(i)); f(8, n - 8, 1);
  };
  formato(0);
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = v << 12 | r;
    for (let i = 0; i < 18; i++) { const o = (b >>> i) & 1, a = n - 11 + i % 3, c = Math.floor(i / 3); f(a, c, o); f(c, a, o); } }
  let i = 0;
  for (let der = n - 1; der >= 1; der -= 2) { if (der === 6) der = 5;
    for (let t = 0; t < n; t++) for (let j = 0; j < 2; j++) { const x = der - j, y = ((der + 1) & 2) === 0 ? n - 1 - t : t;
      if (!fijo[y][x] && i < final.length * 8) { m[y][x] = !!((final[i >>> 3] >>> (7 - (i & 7))) & 1); i++; } } }

  const aplicar = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fijo[y][x] && MASCARAS[k](x, y) === 0) m[y][x] = !m[y][x]; };
  const castigo = () => {
    let p = 0, osc = 0;
    for (let a = 0; a < n; a++) for (const g of [b => m[a][b], b => m[b][a]]) {
      let s = '', run = 1; for (let b = 0; b < n; b++) { s += g(b) ? 1 : 0; if (b && g(b) === g(b - 1)) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
      for (const t of ['10111010000', '00001011101']) for (let q = s.indexOf(t); q >= 0; q = s.indexOf(t, q + 1)) p += 40;
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { osc += m[y][x]; if (x && y && m[y][x] === m[y-1][x] && m[y][x] === m[y][x-1] && m[y][x] === m[y-1][x-1]) p += 3; }
    return p + Math.floor(Math.abs(osc * 20 / n / n - 10)) * 10;
  };
  let mejor = forzada ?? 0;
  if (forzada === undefined) { let min = Infinity; for (let k = 0; k < 8; k++) { aplicar(k); formato(k); const p = castigo(); if (p < min) { min = p; mejor = k; } aplicar(k); } }
  aplicar(mejor); formato(mejor);
  return m;
}
