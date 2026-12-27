// Mosty: przeprawa sama szuka najkrótszej drogi między brzegami. Drewniany jest tani i płonie, kamienny sięga dalej, stoi w głębszej wodzie i kruszą go tylko armaty.
import * as THREE from 'three';
import * as W from './world.js';
import { MB } from './models.js';
import { MAT } from './tex.js';
import { prng, blob } from './proc.js';
export const KIND = { bridge: { len: 26, deep: 3.2, hw: 2, arch: .55, hp: 950, m: { wood: 8 }, t: .9 }, bridgeS: { len: 40, deep: 5.6, hw: 2.5, arch: 1.7, hp: 3400, m: { stone: 14, wood: 3 }, t: 1.9 } };
export const isBridge = t => !!KIND[t];
const LV = W.WATER, dry = (x, z) => W.height(x, z) > LV + .42;
// plan zależy tylko od terenu, punktu i obrotu, więc każda strona gry sieciowej liczy go tak samo
export function plan(type, x, z, rot = 0) {
  const K = KIND[type]; if (dry(x, z)) { let f = null; for (let r = 1; r < 12 && !f; r += 1) for (let a = 0; a < 24 && !f; a++) { const p = x + Math.cos(a * .2618) * r, q = z + Math.sin(a * .2618) * r; if (!dry(p, q)) f = [x + Math.cos(a * .2618) * (r + 4), z + Math.sin(a * .2618) * (r + 4)]; } if (!f) return null; [x, z] = f; if (dry(x, z)) return null; }
  const reach = (c, s) => { let l = 0; while (l < 46 && !dry(x + c * l, z + s * l)) l += .5; return l; }, span = a => { const c = Math.cos(a), s = Math.sin(a); return [reach(c, s), reach(-c, -s)]; };
  let ba = 0, bl = 1e9; for (let i = 0; i < 36; i++) { const a = i * Math.PI / 36, [p, q] = span(a); if (p + q < bl) { bl = p + q; ba = a; } } const ang = ba + [0, .42, -.42, .8][rot & 3], [p, q] = span(ang), c = Math.cos(ang), s = Math.sin(ang), L0 = -q - 1, L1 = p + 1;
  const x0 = x + c * L0, z0 = z + s * L0, x1 = x + c * L1, z1 = z + s * L1, len = L1 - L0; let lo = 9; for (let i = 0; i <= len; i += .5) lo = Math.min(lo, W.height(x0 + c * i, z0 + s * i));
  return { type, x0, z0, x1, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, c, s, ang, len, deep: LV - lo, open: p >= 45 || q >= 45, y0: W.height(x0, z0) + .14, y1: W.height(x1, z1) + .14, hw: K.hw, arch: K.arch * Math.min(1, len / 18) };
}
export const spot = (type, x, z, rot) => { const p = plan(type, x, z, rot); return p ? { x: Math.round(p.cx), z: Math.round(p.cz) } : { x: Math.round(x), z: Math.round(z) }; };
export const cost = p => { const K = KIND[p.type], o = {}; for (const k in K.m) o[k] = Math.round(K.m[k] * p.len); return o; };
const nice = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
export function why(type, p, builds, seen) { // pusty tekst: można budować
  const K = KIND[type]; if (!p) return 'Wskaż miejsce na rzece'; if (p.open) return 'Nie widać drugiego brzegu'; if (p.len > K.len) return `Za szeroko: ${Math.round(p.len)} m, limit ${K.len} m`; if (p.deep > K.deep) return `Za głęboko: ${nice(p.deep)} m, limit ${nice(K.deep)} m` + (type === 'bridge' ? '. Tu stanie kamienny' : '');
  for (const [x, z] of [[p.x0 - p.c, p.z0 - p.s], [p.x1 + p.c, p.z1 + p.s]]) { if (W.raw(x, z)) return 'Brzeg jest zajęty albo zbyt stromy'; if (seen && !W.isSeen(x, z)) return 'Najpierw odkryj oba brzegi'; }
  for (const b of builds) if (b.br && !b.dead) { const q = b.br; if ([[p.x0, p.z0], [p.cx, p.cz], [p.x1, p.z1]].some(([x, z]) => dist(q, x, z) < p.hw + 2)) return 'Za blisko innego mostu'; } return '';
}
export function dist(p, x, z) { const dx = x - p.x0, dz = z - p.z0, t = Math.min(p.len, Math.max(0, dx * p.c + dz * p.s)), ex = dx - p.c * t, ez = dz - p.s * t; return Math.max(0, Math.hypot(ex, ez) - p.hw); }
export const end = (p, x, z) => { const a = Math.hypot(x - p.x0, z - p.z0) < Math.hypot(x - p.x1, z - p.z1); return a ? { x: p.x0 - p.c * .7, z: p.z0 - p.s * .7 } : { x: p.x1 + p.c * .7, z: p.z1 + p.s * .7 }; };
export const along = (p, t, o = 0) => [p.x0 + p.c * p.len * t - p.s * o, W.span(p, t * p.len), p.z0 + p.s * p.len * t + p.c * o];

/* ---------- siatki: elementy ułożone od brzegu do brzegu, więc w budowie most rośnie przęsło po przęśle ---------- */
const WD = [0x8a6238, 0x775230, 0x7d5b3b, 0x6b4a2f], ST = [0x9b958a, 0x8b867b, 0xa39c8d, 0x7d776c];
export function geo(p, flip) {
  const b = new MB(), R = prng(Math.round(p.len * 31) + 7), h = p.len / 2, bed = u => W.height(p.x0 + p.c * u, p.z0 + p.s * u), bedAt = (u, v) => W.height(p.x0 + p.c * u - p.s * v, p.z0 + p.s * u + p.c * v), Y = u => W.span(p, u), X = u => u - h, wd = { m: MAT.wood }, bk = { m: MAT.bark };
  if (p.type === 'bridge') {
    const n = Math.max(2, Math.round(p.len / 3.3)), sp = p.len / n, hw = p.hw; for (let i = 1; i < n; i++) { const u = i * sp, y = Y(u) - .3; for (const v of [-hw + .2, 0, hw - .2]) { const k = v ? Math.sign(v) * .35 : 0; b.tube([[X(u), bedAt(u, v + k) - 1, v + k, .17], [X(u), (y + bed(u)) / 2, v + k * .5, .155], [X(u), y, v, .14]], WD[(i + 1) % 4], bk, 7); } b.tube([[X(u), y + .02, -hw - .35, .15], [X(u), y + .02, hw + .35, .15]], WD[1], bk, 7); const yb = Math.max(bed(u) + .4, LV - .2); if (y - yb > .7) for (const s of [-1, 1]) b.tube([[X(u) + .17 * s, yb, -s * (hw - .1), .07], [X(u) + .17 * s, y - .15, s * (hw - .25), .065]], WD[2], bk, 5); }
    for (const v of [-hw + .3, 0, hw - .3]) for (let i = 0; i < n; i++) { const a = i * sp, c = a + sp; b.tube([[X(a) - .15, Y(a) - .17, v, .13], [X((a + c) / 2), Y((a + c) / 2) - .17, v, .13], [X(c) + .15, Y(c) - .17, v, .13]], WD[(i + 2) % 4], bk, 6); }
    const m = Math.round(p.len / .3); for (let i = 0; i < m; i++) { const u = (i + .5) * p.len / m, a = Math.atan2(Y(u + .15) - Y(u - .15), .3); b.box(p.len / m - .025, .075, hw * 2 + .1 + R() * .22, X(u), Y(u) - .03 + R() * .015, (R() - .5) * .08, WD[R() * 4 | 0], { ...wd, rz: a, ry: (R() - .5) * .02, j: .12 }); }
    const q = Math.round(p.len / 1.7); for (const s of [-1, 1]) for (let i = 0; i <= q; i++) { const u = i * p.len / q, z = s * (hw + .02); b.tube([[X(u), Y(u) - .35, z, .07], [X(u) + (R() - .5) * .05, Y(u) + 1.02 + R() * .06, z, .055]], WD[1], bk, 6); if (i < q) { const w = (i + 1) * p.len / q; for (const e of [.52, .96]) b.tube([[X(u) - .1, Y(u) + e, z, .045], [X((u + w) / 2), Y((u + w) / 2) + e - .015, z, .043], [X(w) + .1, Y(w) + e, z, .045]], WD[(i + (e > .6 ? 0 : 2)) % 4], bk, 5); } }
    for (const u of [0, p.len]) { b.box(.9, .5, hw * 2 + .8, X(u), Y(u) - .3, 0, 0x8b867b, { m: MAT.rock }); for (const s of [-1, 1]) b.tube([[X(u), Y(u) - .6, s * (hw + .3), .13], [X(u), Y(u) + 1.45, s * (hw + .3), .11]], WD[3], bk, 7); }
  } else {
    const hw = p.hw, n = Math.max(2, Math.round(p.len / 6.6)), sp = p.len / n, pw = 1.25, sy = LV + .1; // filary, łuki i pełne lica
    for (let i = 0; i < n; i++) { const a = i * sp, c = a + sp, l = a + (i ? pw / 2 : 1.6), r = c - (i < n - 1 ? pw / 2 : 1.6), mid = (l + r) / 2, rx = (r - l) / 2, ry = Math.max(.5, Math.min(rx * 1.05, Y(mid) - .62 - sy)), S = new THREE.Shape(), lo = Math.min(bed(a), bed(c), bed(mid)) - 1.2; S.moveTo(X(a), lo); S.lineTo(X(l), lo); S.lineTo(X(l), sy); for (let k = 1; k <= 14; k++) { const t = Math.PI * (1 - k / 14); S.lineTo(X(mid + Math.cos(t) * rx), sy + Math.sin(t) * ry); } S.lineTo(X(r), lo); S.lineTo(X(c), lo); for (let k = 0; k <= 6; k++) { const u = c - (c - a) * k / 6; S.lineTo(X(u), Y(u) - .1); } const g = new THREE.ExtrudeGeometry(S, { depth: hw * 2, bevelEnabled: false }); b.add(g, 0, 0, -hw, 0x9b958a, { m: MAT.stone });
      const vs = 11; for (const s of [-1, 1]) for (let k = 0; k < vs; k++) { const t = Math.PI * (k + .5) / vs, w = Math.PI * (rx + ry) / 2 / vs; b.box(w * .95, .5, .16, X(mid + Math.cos(t) * (rx + .22)), sy + Math.sin(t) * (ry + .22), s * (hw + .04), ST[(k + i) % 3], { m: MAT.rock, rz: t - Math.PI / 2, j: .08 }); }
      if (i) for (const s of [-1, 1]) { const g2 = new THREE.CylinderGeometry(.95, 1.05, 1, 3, 1), y0 = lo + .2, y1 = Math.min(Y(a) - .9, LV + 1.5); g2.scale(.75, y1 - y0, 1); g2.rotateY(s > 0 ? 0 : Math.PI); b.add(g2, X(a), (y0 + y1) / 2, s * (hw + .25), 0x8b867b, { m: MAT.stone }); b.add(new THREE.ConeGeometry(.98, .7, 3).rotateY(s > 0 ? 0 : Math.PI).scale(.75, 1, 1), X(a), y1 + .33, s * (hw + .25), 0x857f74, { m: MAT.rock }); for (let k = 0; k < 4; k++) b.add(blob(.3 + R() * .25, i * 9 + k, { d: 1, amp: .3 }), X(a) + (R() - .5) * 2, Math.max(bed(a), LV - .5) - .05, s * (hw + 1 + R() * .7), ST[k % 4], { m: MAT.rock }); } }
    const m = Math.round(p.len / .55); for (let i = 0; i < m; i++) { const u = (i + .5) * p.len / m, a = Math.atan2(Y(u + .2) - Y(u - .2), .4), k = 7; for (let j = 0; j < k; j++) { const w = (hw * 2 - .7) / k; b.box(p.len / m * .93, .14, w * .93, X(u), Y(u) - .07 + R() * .025, -hw + .35 + (j + .5) * w, ST[R() * 4 | 0], { m: MAT.rock, rz: a, j: .1 }); } for (const s of [-1, 1]) { b.box(p.len / m * 1.03, .82, .3, X(u), Y(u) + .33, s * (hw - .13), ST[(i + (s > 0 ? 1 : 0)) % 3], { m: MAT.stone, rz: a, j: .05 }); b.box(p.len / m * 1.05, .13, .44, X(u), Y(u) + .8, s * (hw - .13), 0xa39c8d, { m: MAT.rock, rz: a, j: .06 }); } }
    for (const u of [0, p.len]) for (const s of [-1, 1]) { b.box(.72, 2.2, .72, X(u), Y(u) + .35, s * (hw + .02), 0x9b958a, { m: MAT.stone }); b.box(.9, .16, .9, X(u), Y(u) + 1.5, s * (hw + .02), 0xa39c8d, { m: MAT.rock }); b.sph(.27, X(u), Y(u) + 1.8, s * (hw + .02), 0x9b958a, { m: MAT.rock }); }
  }
  for (const l of b.L) { l.g.computeBoundingBox(); l.k = (l.g.boundingBox.min.x + l.g.boundingBox.max.x) / 2; } b.L.sort((a, c) => flip ? c.k - a.k : a.k - c.k); return b.done();
}
// miniatura do przycisku: wymyślona rzeka szeroka na 13 m
export function icon(type) { const p = { type, x0: 0, z0: 0, c: 1, s: 0, len: 13, y0: .2, y1: .2, hw: KIND[type].hw, arch: KIND[type].arch }; return geo({ ...p, x0: 9e3 }); }
