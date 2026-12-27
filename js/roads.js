// Drogi budowane przez gracza: kafle łączone w gładką linię, malowane w podłożu, przyspieszają marsz.
import * as W from './world.js';
let sig = '';
export const resetRoads = () => { sig = ''; W.setRoads([], []); };
export function syncRoads(builds, all) {
  const L = builds.filter(b => b.type === 'road' && !b.dead), k = L.map(b => b.id + ':' + (b.prog * 5 | 0) + (all || b.team === 0 || b.known ? 'k' : '')).join(); if (k === sig) return; sig = k;
  const by = new Map(L.map(b => [b.x + ',' + b.z, b])), D = [[2, 0], [0, 2], [-2, 0], [0, -2]], nb = b => D.map(([x, z]) => by.get(b.x + x + ',' + (b.z + z))).filter(Boolean);
  const N = new Map(L.map(b => [b, nb(b)])); let P = new Map(L.map(b => [b, [b.x, b.z]]));
  for (let i = 0; i < 4; i++) { const Q = new Map(); for (const b of L) { const n = N.get(b), p = P.get(b); if (n.length !== 2) { Q.set(b, p); continue; } const u = P.get(n[0]), v = P.get(n[1]); Q.set(b, [p[0] * .4 + (u[0] + v[0]) * .3, p[1] * .4 + (u[1] + v[1]) * .3]); } P = Q; }
  const S = []; for (const b of L) { if (!(all || b.team === 0 || b.known)) continue; const p = P.get(b), n = N.get(b), w = (1 - (b.prog * 5 | 0) / 5) * 1.3; if (!n.length) S.push([p[0] - .7, p[1], 1.4, 0, w]); for (const e of n) { if (e.x + e.z < b.x + b.z && (all || e.team === 0 || e.known)) continue; const q = P.get(e); S.push([p[0], p[1], q[0] - p[0], q[1] - p[1], Math.max(w, (1 - (e.prog * 5 | 0) / 5) * 1.3)]); } }
  W.setRoads(S, L.filter(b => b.prog >= 1).map(b => W.ci(b.z) * 120 + W.ci(b.x)));
}
