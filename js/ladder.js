// Drabiny: jedyna droga na mur. Droga po szczycie murów (przez baszty i nad bramami) i kształt drabiny.
import * as W from './world.js';
import { S } from './sim.js';
const TOP = { wall: 1, tower: 1, gate: 1 }, D4 = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // rot 0..3: w którą stronę stoi mur
const wallAt = (x, z, team) => { const id = W.raw(x, z); return id && id !== 65535 ? S.builds.find(b => b.id === id && b.type === 'wall' && b.team === team && !b.dead && b.prog >= 1) : null; };
export const ladderRot = (x, z, team) => { let r = -1, bd = 9; const c = W.BASES[team]; D4.forEach(([a, b], i) => { if (!wallAt(x + a * 2, z + b * 2, team)) return; const d = i * .01 + (c && (a * (c.x - x) + b * (c.z - z)) > 0 ? 1 : 0); if (d < bd) { bd = d; r = i; } }); return r; };
export const ladderWall = b => wallAt(b.x + D4[b.rot][0] * 2, b.z + D4[b.rot][1] * 2, b.team);
export function ladderSnap(x, z, team = 0) { // najbliższy wolny kafel przy własnym murze, najchętniej po stronie wskazania
  let q = null, bd = 6; for (const b of S.builds) if (b.type === 'wall' && b.team === team && !b.dead && b.prog >= 1 && Math.hypot(b.x - x, b.z - z) < 7) for (const [a, c] of D4) { const X = b.x + a * 2, Z = b.z + c * 2; if (W.raw(X, Z)) continue; const d = Math.hypot(X - x, Z - z); if (d < bd) { bd = d; q = { x: X, z: Z }; } } return q; }
// wszystkie kafle połączone górą z podanym miejscem oraz drabiny, które tam prowadzą
function topo(team, x, z) {
  const id = new Map(), lad = new Map(); for (const b of S.builds) { if (b.dead || b.team !== team || b.prog < 1) continue; if (TOP[b.type]) id.set(b.id, b); else if (b.type === 'ladder') { const w = ladderWall(b); if (w) lad.set(w.id, b); } }
  const key = (i, j) => j * 120 + i, s = key(W.ci(x), W.ci(z)), prev = new Map([[s, -1]]), dist = new Map([[s, 0]]), Q = [s], L = []; for (let h = 0; h < Q.length; h++) { const k = Q[h], i = k % 120, j = k / 120 | 0, b = id.get(W.raw(-119 + i * 2, -119 + j * 2)); if (b && lad.has(b.id)) L.push({ l: lad.get(b.id), k, d: dist.get(k) * 2 }); for (const [a, c] of D4) { const n = key(i + a, j + c); if (prev.has(n) || !id.has(W.raw(-119 + (i + a) * 2, -119 + (j + c) * 2))) continue; prev.set(n, k); dist.set(n, dist.get(k) + 1); Q.push(n); } }
  return { L, path: k => { const P = []; for (; k !== -1 && k !== undefined; k = prev.get(k)) { const X = -119 + k % 120 * 2, Z = -119 + (k / 120 | 0) * 2; P.push({ x: X, z: Z, b: id.get(W.raw(X, Z)) }); } return P.reverse(); }, has: (X, Z) => prev.has(key(W.ci(X), W.ci(Z))), key: (X, Z) => key(W.ci(X), W.ci(Z)) };
}
export function wayUp(u, T) { const g = topo(T.team, T.x, T.z); let q = null, bd = 1e9; for (const e of g.L) { const d = Math.hypot(u.x - e.l.x, u.z - e.l.z) + e.d * 1.4; if (d < bd) { bd = d; q = e; } } return q && { l: q.l, way: g.path(q.k).reverse() }; }
export function wayDown(u) { const g = topo(u.team, u.x, u.z), e = g.L[0]; return e ? { l: e.l, way: g.path(e.k) } : null; }
export function wayAlong(u, T) { const g = topo(u.team, u.x, u.z); return g.has(T.x, T.z) ? g.path(g.key(T.x, T.z)) : null; }
export const anyLadder = team => S.builds.some(b => b.type === 'ladder' && b.team === team && !b.dead && b.prog >= 1);
