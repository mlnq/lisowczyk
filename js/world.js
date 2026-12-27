// Teren, rzeka, lasy, złoża, siatka kolizji, pola przepływu i mgła wojny.
import * as THREE from 'three';
import { MB } from './models.js';
import { MAT, pbrObject, pbrTerrain } from './tex.js';
import { leafMat, crown, shrub } from './foliage.js';
import { blades, growTree, blob, reed, prng } from './proc.js';
export const HALF = 120, CELL = 2, N = 120, EXT = 180, WATER = -.7;
export const BASES = [{ x: -78, z: 78 }, { x: 78, z: -78 }];
const LAY = { 2: [[-78, 78], [78, -78]], 3: [[-78, 78], [92, 7], [-7, -92]], 4: [[-92, -7], [92, 7], [7, 92], [-7, -92]] };
export const FORDS = [-66, 0, 66];
const G = EXT, GN = G + 1; // siatka wysokości co 2 jednostki, zakres ±180
let hs = 1, rA = 9, rB = 0;
export let rs = 1;
export const srand = s => { rs = s >>> 0 || 1; };
export const rnd = () => { rs = rs + 0x6D2B79F5 | 0; let t = Math.imul(rs ^ rs >>> 15, 1 | rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + hs | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const smooth = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const vn = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = smooth(0, 1, x - a), v = smooth(0, 1, y - b); return (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) + (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v; };
const fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1, y * 2.1) * .3 + vn(x * 4.3, y * 4.3) * .15;
export const riverMid = t => rA * Math.sin(t * .045) + rB * Math.sin(t * .098); export const riverDist = (x, z) => Math.abs((x - z) * .7071 - riverMid((x + z) * .7071));
const fordAt = (x, z) => { const t = (x + z) * .7071; let f = 0; for (const q of FORDS) f = Math.max(f, 1 - smooth(6, 11, Math.abs(t - q))); return f; };
// drogi: łamane wygładzone krzywą, lustrzane dla obu stron; roadD zwraca odległość ze znakiem od osi
let ORES = [], SEG = [];
const curve = p => { const q = []; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 5; k++) { const t = k / 5, g = j => p[Math.min(p.length - 1, Math.max(0, j))], f = c => { const [a, b, d, e] = [g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c]]; return .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }; q.push([f(0), f(1)]); } q.push(p[p.length - 1]); return q; }, neg = p => p.map(([x, z]) => [-x, -z]);
export function setBases(n, me = 0, fort = -1) { // układ baz, złóż i dróg dla 2, 3 albo 4 nacji
  BASES.length = 0; for (const [x, z] of LAY[n]) BASES.push({ x, z }); ORES = []; SEG = []; const L = [], main = to => { const m = []; for (let x = -80; x <= to; x += 4) m.push([x, -x - Math.sin(x * .06) * 9]); return m; }, far = [['gold', -48, 20], ['iron', -20, 48], ['stone', -58, 40]], add = (k, x, z) => ORES.push([k, Math.round(x / 2) * 2, Math.round(z / 2) * 2]);
  const old = [['gold', -55, 74], ['iron', -76, 52], ['stone', -101, 82], ['stone', -80, 103]], oldR = [[[-71, 72], [-64, 77], [-57, 74.5]], [[-77, 70], [-80, 62], [-76.5, 55]], [[-69, 67], [-66, 54], [-60, 45], [-53, 32], [-48.5, 23]], [[-45, 49], [-34, 52], [-23, 48.5]]];
  if (n < 4) { for (const [k, x, z] of old) add(k, x, z); for (const p of oldR) L.push(curve(p)); } if (n === 2) { for (const [k, x, z] of old) add(k, -x, -z); for (const p of oldR) L.push(neg(curve(p))); L.push(main(80)); }
  else { const E = [[92, 7], [70, -20], [48, -44], [21, -66], [-7, -92]]; L.push(curve(E)); if (n === 3) L.push(main(48)); else L.push(neg(curve(E)), main(48).filter(p => p[0] > -50), curve([[7, 92], [47, 54], [92, 7]]), curve([[-7, -92], [-47, -54], [-92, -7]]));
    BASES.forEach((b, i) => { if (n === 3 && !i) return; const l = Math.hypot(b.x, b.z), ux = -b.x / l, uz = -b.z / l, at = (p, r) => [b.x + ux * p - uz * r, b.z + uz * p + ux * r]; for (const [k, p, r] of [['gold', 17, 17], ['iron', 18, -18], ['stone', -9, 22], ['stone', -9, -22]]) { const o = at(p, r); add(k, ...o); if (k !== 'stone') L.push(curve([at(4, Math.sign(r) * 8), at(6, r * .75), at(p - 3, r * .97)])); } }); }
  if (fort >= 0) ORES = ORES.filter(([, x, z]) => Math.hypot(x - BASES[fort].x, z - BASES[fort].z) > 48);
  if (me) { const t = BASES[0]; BASES[0] = BASES[me]; BASES[me] = t; } // gracz zdalny widzi siebie jako stronę 0
  for (const [k, x, z] of far) { add(k, x, z); add(k, -x, -z); }
}
setBases(2);
const RG = new Uint8Array(14400), RN = new Uint8Array(14400); let nRoad = 0; export let roadV = 0; export const segs = () => SEG;
export const onRoad = (x, z) => nRoad && RG[ci(z) * N + ci(x)]; const nearRoad = (x, z) => RN[ci(z) * N + ci(x)]; export const roadWorth = (x, z, a, b) => nRoad && nearRoad(x, z) && nearRoad(a, b);
export function setRoads(s, cells) { SEG = s; roadV++; let ch = cells.length !== nRoad || cells.some(k => !RG[k]); if (!ch) return; RG.fill(0); RN.fill(0); nRoad = cells.length; for (const k of cells) { RG[k] = 1; const i = k % N, j = k / N | 0; for (let b = Math.max(0, j - 6); b <= Math.min(N - 1, j + 6); b++) for (let a = Math.max(0, i - 6); a <= Math.min(N - 1, i + 6); a++) RN[b * N + a] = 1; } fields.clear(); }
export function roadD(x, z) { let b = 81, r = 9; for (const [a, c, u, v] of SEG) { const px = x - a, pz = z - c, l = u * u + v * v, t = Math.min(1, Math.max(0, (px * u + pz * v) / l)), dx = px - u * t, dz = pz - v * t, d = dx * dx + dz * dz; if (d < b) { b = d; r = (px * v - pz * u < 0 ? -1 : 1) * Math.sqrt(d); } } return r; }
export const gw = {}; export const gver = () => ver;
function rawH(x, z) {
  const n = (fbm(x * .022, z * .022) + fbm(-x * .022, -z * .022)) / 2;
  const bd = Math.min(...BASES.map(b => Math.hypot(x - b.x, z - b.z))), rd = riverDist(x, z);
  let y = 1.1 + n * .8 + Math.max(0, n - .44) * 42 * smooth(28, 52, bd) * smooth(7, 28, rd);
  // skalne progi: na części zboczy wysokość rośnie stopniami, z dala od dróg, złóż i rzeki
  if (y > 2.6) { const c = smooth(.44, .54, (fbm(x * .031 + 70, z * .031 - 12) + fbm(-x * .031 + 70, -z * .031 - 12)) / 2) * smooth(26, 44, bd) * smooth(13, 24, rd) * smooth(4, 8.9, Math.abs(roadD(x, z))) * smooth(9, 16, Math.min(...ORES.map(o => Math.hypot(x - o[1], z - o[2])))); if (c > 0) { const q = (y - 2.6) / 5.4 + (vn(x * .11, z * .11) + vn(-x * .11, -z * .11) - 1) * .16, f = Math.floor(q); y += (2.6 + 5.4 * (f + smooth(.36, .6, q - f)) - y) * c; } }
  y += smooth(122, 175, Math.max(Math.abs(x), Math.abs(z))) * (10 + n * 26) * smooth(6, 30, rd);
  const k = 1 - smooth(4, 10.5, rd), fo = fordAt(x, z), bed = -3.2 + (3.2 - .98) * fo - 2.3 * (1 - fo) * smooth(.5, .7, (vn(x * .034 + 11, z * .034) + vn(-x * .034 + 11, -z * .034)) / 2); // w głębiach most drewniany nie sięgnie dna
  return y * (1 - k) + bed * k;
}
const hg = new Float32Array(GN * GN);
export function height(x, z) {
  let a = (x + EXT) / 2, b = (z + EXT) / 2; a = Math.min(G - .001, Math.max(0, a)); b = Math.min(G - .001, Math.max(0, b));
  const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * GN + i;
  return (hg[k] * (1 - u) + hg[k + 1] * u) * (1 - v) + (hg[k + GN] * (1 - u) + hg[k + GN + 1] * u) * v;
}
export const footY = (x, z) => height(x, z);

/* ---------- siatka i ścieżki ---------- */
export const grid = new Uint16Array(N * N); // 0 wolne, 65535 woda, inaczej id budynku
let ver = 0; const fields = new Map();
export const ci = v => Math.min(N - 1, Math.max(0, Math.floor((v + HALF) / CELL)));
export const raw = (x, z) => Math.abs(x) >= HALF || Math.abs(z) >= HALF ? 65535 : grid[ci(z) * N + ci(x)];
// bramy: przejezdne tylko dla swojej strony (side ustawiane przed ruchem jednostki)
const gates = new Map(); let side = 0; export const setSide = t => { side = t; }; export const setGate = (id, t) => { t < 0 ? gates.delete(id) : gates.set(id, t); fields.clear(); };
const shut = k => { const g = grid[k]; return g && !(gates.size && gates.get(g) === side) ? g : 0; };
export const at = (x, z) => Math.abs(x) >= HALF || Math.abs(z) >= HALF ? 65535 : shut(ci(z) * N + ci(x));
export function stamp(b, id) { if (b.br) return; const r = b.size >> 1, a = ci(b.x + .1) - r, c = ci(b.z + .1) - r; for (let j = 0; j < b.size; j++) for (let i = 0; i < b.size; i++) { const k = (c + j) * N + a + i; if (grid[k] !== 65535) grid[k] = id; } ver++; fields.clear(); }
export function setCell(k, v) { grid[k] = v; ver++; fields.clear(); }
export function los(x0, z0, x1, z1, ign) {
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 1.1);
  for (let i = 1; i <= n; i++) { const g = at(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); if (g && g !== ign) return false; }
  return true;
}
const Q = new Int32Array(N * N * 8), D8 = [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 3], [1, -1, 3], [-1, 1, 3], [-1, -1, 3]];
export function field(x, z, bid) {
  const key = (bid ? 'b' + bid : ci(z) * N + ci(x)) + (side ? 'e' : ''); let f = fields.get(key); if (f) return f;
  if (fields.size > 60) fields.delete(fields.keys().next().value);
  f = new Uint16Array(N * N).fill(65535); let h = 0, t = 0; const M = Q.length;
  if (bid) { for (let k = 0; k < N * N; k++) if (grid[k] === bid) { f[k] = 0; Q[t++] = k; } } else { const k = ci(z) * N + ci(x); f[k] = 0; Q[t++] = k; }
  while (h !== t) {
    const k = Q[h]; h = (h + 1) % M; const i = k % N, j = k / N | 0, d = f[k];
    for (const [a, b, c0] of D8) {
      const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= N || q >= N) continue; const m = q * N + p, c = RG[m] ? c0 * 2 : c0 * 3;
      if (shut(m) || d + c >= f[m]) continue; if (a && b && (shut(j * N + p) || shut(q * N + i))) continue;
      f[m] = d + c; Q[t] = m; t = (t + 1) % M;
    }
  }
  fields.set(key, f); return f;
}
export function flowDir(f, x, z, out) {
  const i = ci(x), j = ci(z); let best = f[j * N + i], bi = -1, bj = -1;
  if (shut(j * N + i)) best = 65535;
  for (const [a, b] of D8) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= N || q >= N) continue; if (a && b && (shut(j * N + p) || shut(q * N + i))) continue; const v = f[q * N + p]; if (v < best) { best = v; bi = p; bj = q; } }
  if (bi < 0) return false;
  const dx = -HALF + (bi + .5) * CELL - x, dz = -HALF + (bj + .5) * CELL - z, l = Math.hypot(dx, dz) || 1; out.x = dx / l; out.z = dz / l; return true;
}
export function freeNear(x, z) {
  x = Math.min(116, Math.max(-116, x)); z = Math.min(116, Math.max(-116, z)); if (!at(x, z)) return { x, z };
  for (let r = 2; r < 40; r += 2) for (let a = 0; a < 12; a++) { const p = x + Math.cos(a * .5236) * r, q = z + Math.sin(a * .5236) * r; if (!at(p, q)) return { x: p, z: q }; }
  return { x, z };
}

/* ---------- mgła wojny ---------- */
export const seen = new Uint8Array(N * N), vis = new Uint8Array(N * N), fowData = new Uint8Array(N * N);
export const fowTex = new THREE.DataTexture(fowData, N, N, THREE.RedFormat); fowTex.magFilter = fowTex.minFilter = THREE.LinearFilter;
export const hTex = new THREE.DataTexture(hg, GN, GN, THREE.RedFormat, THREE.FloatType); hTex.minFilter = hTex.magFilter = THREE.NearestFilter;
// wysokość terenu w shaderze: elementy z aDrop siadają na gruncie
export const DROP = 'attribute float aDrop;uniform highp sampler2D uHgt;float hgt(vec2 p){vec2 q=clamp((p+180.)*.5,0.,179.99);ivec2 i=ivec2(q);vec2 f=fract(q);return mix(mix(texelFetch(uHgt,i,0).r,texelFetch(uHgt,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uHgt,i+ivec2(0,1),0).r,texelFetch(uHgt,i+ivec2(1,1),0).r,f.x),f.y);}\n', DROPV = '\nif(aDrop>.5){vec4 gw=modelMatrix*vec4(transformed,1.);transformed.y+=hgt(gw.xz)-modelMatrix[3].y;}';
export const U = { uSky: { value: null }, uN3: { value: null }, uClear: { value: 1 }, uFlash: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uFog: { value: new THREE.Vector2(.004, 40) }, uShade: { value: .2 }, uWet: { value: 0 }, uWind: { value: 1 }, uHgt: { value: hTex }, uFow: { value: fowTex }, uFowAmt: { value: 1 }, uTime: { value: 0 }, uNt: { value: 0 }, uLm: { value: null } };
export function reveal(x, z, r) {
  const i = ci(x), j = ci(z), R = Math.ceil(r / CELL), R2 = R * R;
  for (let b = -R; b <= R; b++) { const q = j + b; if (q < 0 || q >= N) continue; const w = Math.sqrt(R2 - b * b) | 0; for (let p = Math.max(0, i - w), e = Math.min(N - 1, i + w); p <= e; p++) vis[q * N + p] = 1; }
}
export function flushFow() { for (let k = 0; k < N * N; k++) { if (vis[k]) seen[k] = 1; const t = vis[k] ? 255 : seen[k] ? 135 : 45; fowData[k] += (t - fowData[k]) * .6; } fowTex.needsUpdate = true; }
export const isVis = (x, z) => vis[ci(z) * N + ci(x)] === 1;
export const isSeen = (x, z) => seen[ci(z) * N + ci(x)] === 1;

const sway = v => v.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sw=max(0.,position.y-.6)*.022*uWind;transformed.x+=sin(uTime*1.3+instanceMatrix[3].x*.4+position.y)*sw;transformed.z+=cos(uTime*1.1+instanceMatrix[3].z*.4)*sw;');
const swayS = v => v.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sw=position.y*.13*(.5+uWind*.5);transformed.x+=sin(uTime*1.8+instanceMatrix[3].x*.5+instanceMatrix[3].z*.3)*sw;');
// perspektywa powietrzna: daleki plan przejmuje kolor nieba z tego samego kierunku, z poświatą w stronę słońca; do tego cienie chmur
export const ATM = 'varying vec3 vW;uniform sampler2D uFow,uSky,uLm;uniform float uNt;uniform highp sampler3D uN3;uniform float uFowAmt,uShade,uWet,uClear,uTime;uniform vec3 uSun;uniform vec2 uFog;\n', ATMF = `{float cs=smoothstep(.5,.72,texture(uN3,vec3(vW.x*.0062+uTime*.0052,.31,vW.z*.0062+uTime*.003)).r);gl_FragColor.rgb*=(1.-cs*uShade)*mix(1.,texture2D(uFow,(vW.xz+120.)/240.).r,uFowAmt);
vec3 vd=vW-cameraPosition;float ds=length(vd);vd/=ds;float hf=mix(1.,.45,smoothstep(2.,34.,max(vW.y,cameraPosition.y*.25))),f=1.-exp(-pow(max(0.,ds-uFog.y)*uFog.x*hf,1.25));float fa=atan(vd.x,vd.z)/6.2831853;vec3 fc=(texture2D(uSky,vec2(fa,.1)).rgb+texture2D(uSky,vec2(fa+.021,.17)).rgb+texture2D(uSky,vec2(fa-.023,.13)).rgb+texture2D(uSky,vec2(fa+.047,.12)).rgb)*.25;fc+=vec3(.34,.22,.1)*pow(max(0.,dot(vd,uSun)),7.)*uClear*(1.-.94*uNt);gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,min(.97,f));float eg=max(abs(vW.x),abs(vW.z));if(eg>112.){float en=texture(uN3,vec3(vW.x*.016+uTime*.006,.62,vW.z*.016)).r*.6+texture(uN3,vec3(vW.x*.05-uTime*.01,.2,vW.z*.05)).r*.4,et=smoothstep(.25,1.,uFowAmt);float ek=smoothstep(119.,131.,eg+(en-.5)*16.)*smoothstep(0.,.2,uFowAmt);gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fc,vec3(.026,.03,.044)*(.6+en*.9),et),ek*mix(.92,.985,et));}}`;
const BED = `{float wd=WATER_-vW.y,lp=sin(uTime*.9+dot(vW.xz,vec2(.31,-.23)))*.05,we=smoothstep(-.42,-.1,wd+lp);diffuseColor.rgb*=1.-.42*we;roughnessFactor=mix(roughnessFactor,.32,we*(1.-smoothstep(0.,.1,wd)));if(wd>0.){vec2 cq=vW.xz*.21;float ca=min(texture2D(uW,cq+vec2(uTime*.031,uTime*.017)).a,texture2D(uW,cq*1.23-vec2(uTime*.024,-uTime*.028)+.5).a);ca=smoothstep(.02,.75,ca)*.75;diffuseColor.rgb*=exp(-wd*vec3(.62,.28,.36))*(1.+ca*1.7*uClear*smoothstep(0.,.25,wd)*exp(-wd*.7));}}\n`.replace('WATER_', WATER.toFixed(2));
// światło pochodni z mapy: kierunek z jej nachylenia, gaśnie z wysokością nad płomieniem
const LM = `if(uNt>.01){vec2 lu=(vW.xz+120.)/240.;vec4 l0=texture2D(uLm,lu);float lm=dot(l0.rgb,vec3(.6));if(lm>.002){vec2 e=vec2(.006,0.);vec2 g=vec2(dot(texture2D(uLm,lu+e.xy).rgb,vec3(.6)),dot(texture2D(uLm,lu+e.yx).rgb,vec3(.6)))-lm;float yl=l0.a/max(.001,l0.r)-10.,dh=yl-vW.y,gl=length(g)/lm;vec3 ld=normalize(vec3(g/max(1e-5,length(g))*min(1.,gl*4.)*1.6,clamp(dh*.45,-.6,1.4)+.15)).xzy,wn=normalize((vec4(normal,0.)*viewMatrix).xyz);float lw=mix(.3,1.,smoothstep(-.25,.8,dot(wn,ld)))/(1.+pow(max(0.,-dh-.6)*.42,2.));reflectedLight.indirectDiffuse+=diffuseColor.rgb*min(l0.rgb,vec3(3.2,2.,1.))*lw*.95;}}\n`;
export function patch(m, vert, pbr) { // mgła wojny + opcjonalna animacja wierzchołków
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vW;uniform float uTime,uWind;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvW=(modelMatrix*wq).xyz;');
    if (pbr) pbr(s);
    if (vert) s.vertexShader = vert(s.vertexShader);
    s.fragmentShader = ATM + (pbr === pbrTerrain ? 'uniform sampler2D uW;' : '') + s.fragmentShader.replace('#include <fog_fragment>', ATMF + (pbr === pbrTerrain ? '{float q=max(abs(vW.x),abs(vW.z)),p=abs(vW.x)>abs(vW.z)?vW.z:vW.x,l=smoothstep(.42,.24,abs(q-117.6))*smoothstep(.5,.4,abs(fract(p*.25)-.5));gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.72,.26)*(.75+.25*sin(uTime*1.6+p*.2)),l*smoothstep(.25,1.,uFowAmt)*.8);}' : '') + (vert === sway || vert === swayS ? '\nfloat cd=distance(vW,cameraPosition);if(cd<2.7&&fract(sin(dot(floor(gl_FragCoord.xy*.5),vec2(12.98,78.23)))*43758.5)>smoothstep(.7,2.7,cd))discard;' : '')).replace('float roughnessFactor=tx.a;', 'float wt=uWet*(.35+.65*smoothstep(.62,.3,tx.r));float roughnessFactor=tx.a*(1.-.62*wt);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LM).replace('#include <lights_physical_fragment>', (pbr === pbrTerrain ? BED : '') + 'diffuseColor.rgb*=1.-.34*uWet;\n#include <lights_physical_fragment>');
  };
  m.customProgramCacheKey = () => (vert ? vert.toString().length + (vert === sway || vert === swayS ? 'v' : '') : 0) + 'p' + m.type + (pbr ? pbr.name : ''); return m;
}

/* ---------- scena ---------- */
export let trees = [], ores = [], group = null; let treeMeshes = [], wheat;
const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export const put = (m, i, x, y, z, ry, sx, sy = sx) => { M4.compose(V.set(x, y, z), QQ.setFromAxisAngle(UP, ry), SC.set(sx, sy, sx)); m.setMatrixAt(i, M4); };
// źdźbła i trawa oświetlone tak samo z obu stron
const leafy = m => { const o = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = s => { o(s); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; m.customProgramCacheKey = () => k + 'leafy'; return m; };

// strome ściany i odcięte półki są nie do przejścia; jeśli przez to bazy straciłyby połączenie, zostają same zbocza
function cliffs() {
  const st = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = -HALF + i * 2, z = -HALF + j * 2, a = height(x, z), b = height(x + 2, z), c = height(x, z + 2), d = height(x + 2, z + 2); if (!grid[k] && Math.max(a, b, c, d) - Math.min(a, b, c, d) > 2.9) st.push(k); } for (const k of st) grid[k] = 65535;
  const s0 = ci(BASES[0].z) * N + ci(BASES[0].x), see = new Uint8Array(N * N), Q = [s0]; see[s0] = 1; for (let h = 0; h < Q.length; h++) { const k = Q[h], i = k % N; for (const [d, o] of [[1, i < N - 1], [-1, i > 0], [N, k < N * N - N], [-N, k >= N]]) if (o && !see[k + d] && !grid[k + d]) { see[k + d] = 1; Q.push(k + d); } }
  if (BASES.some(b => !see[ci(b.z) * N + ci(b.x)])) { for (const k of st) grid[k] = 0; return; } for (let k = 0; k < N * N; k++) if (!see[k] && !grid[k]) grid[k] = 65535;
}
function treeGeo(k, seed, low) { const b = new MB(), sp = k / 3 | 0, q = growTree(b, sp, seed % 9999 + k * 11, low, 1); return [b.done(), crown(sp, seed % 9999 + k * 11, q.tips, q.H, low)]; }
export function buildWorld(scene, seed, lowq) {
  if (group) { scene.remove(group); group.traverse(o => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); }
  group = new THREE.Group(); scene.add(group); hs = seed | 0; gates.clear(); side = 0; srand(seed); rA = (rnd() < .5 ? -1 : 1) * (6 + rnd() * 9); rB = (rnd() - .5) * 9; fields.clear(); decks = []; opened = []; deckKey = '';
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) hg[j * GN + i] = rawH(i * 2 - EXT, j * 2 - EXT);
  hTex.needsUpdate = true; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) grid[j * N + i] = height(-HALF + i * 2 + 1, -HALF + j * 2 + 1) < -1.45 ? 65535 : 0;
  cliffs();
  seen.fill(0); vis.fill(0); fowData.fill(45);
  const g = new THREE.PlaneGeometry(EXT * 2, EXT * 2, G, G); g.rotateX(-Math.PI / 2); const p = g.attributes.position, col = new Float32Array(p.count * 3), wt = new Float32Array(p.count * 4), c = new THREE.Color(), c2 = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = hg[i]; p.setY(i, y); const n = fbm(x * .05 + 40, z * .05), m = vn(x * .012 + 9, z * .012 - 5);
    c.setHex(0x6b7a3e).lerp(c2.setHex(0x978a50), smooth(.35, .75, n)).lerp(c2.setHex(0x556534), smooth(.55, .85, m) * .7).lerp(c2.setHex(0x86805a), smooth(5, 13, y) * .7);
    for (const b of BASES) c.lerp(c2.setHex(0x9b8254), (1 - smooth(8, 17, Math.hypot(x - b.x, z - b.z) + n * 6)) * .75);
    c.lerp(c2.setHex(0xb79e6b), 1 - smooth(-.6, .9, y)); if (y < -1) c.lerp(c2.setHex(0x4c5a3f), smooth(-1, -2.6, y) * .8);
    const r = Math.abs(roadD(x, z)) * 1.15; c.lerp(c2.setHex(0xa98f5e), (1 - smooth(1.5, 4, r)) * .55);
    c.toArray(col, i * 3); const gi = i % GN, sl = Math.abs(hg[Math.min(hg.length - 1, i + 1)] - hg[Math.max(0, i - 1)]) + Math.abs(hg[Math.min(hg.length - 1, i + GN)] - hg[Math.max(0, i - GN)]), edge = gi && gi < G ? 1 : 0; let bs = 0; for (const b of BASES) bs = Math.max(bs, 1 - smooth(8, 18, Math.hypot(x - b.x, z - b.z) + n * 6)); const sa = 1 - smooth(-.5, .8, y), ro = smooth(2.1, 3.6, sl * edge) * smooth(1, 3, y), di = Math.max(bs, (1 - smooth(1.5, 4.5, r)) * .8, smooth(.6, .85, fbm(x * .09 - 20, z * .09)) * .7); wt.set([Math.max(.02, 1 - Math.max(sa, ro, di)), di * (1 - sa), sa, ro], i * 4); if (ro > .1) c.lerp(c2.setHex(0x8d8674), ro * .85).toArray(col, i * 3);
  }
  gw.wt = wt; gw.col = col; g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aW', new THREE.BufferAttribute(wt, 4)); g.computeVertexNormals();
  const tm = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: .5 }), null, pbrTerrain)); tm.receiveShadow = true; group.add(tm);
  // złoża (lustrzane dla obu stron)
  ores = [];
  for (const [k, x, z] of ORES) ores.push({ kind: k, x, z, amount: k === 'stone' ? 2500 : 1e9, id: ores.length, ore: 1 });
  for (const o of ores) {
    const b = new MB(), vein = { gold: 0xe3b23a, iron: 0x9c4a2c, stone: 0xc9c5ba }[o.kind];
    // każda skała siada na gruncie pod sobą, a grudki rudy wtapiają się w powierzchnię skał, więc na zboczu nic nie wisi
    const h0 = height(o.x, o.z), gy = (x, z) => height(o.x + x, o.z + z) - h0, low = (x, z, q) => Math.min(gy(x, z), (gy(x + q, z) + gy(x - q, z)) / 2, (gy(x, z + q) + gy(x, z - q)) / 2, (Math.min(gy(x + q, z), gy(x - q, z), gy(x, z + q), gy(x, z - q)) + gy(x, z)) / 2);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .4 + i * .28, s = 1.25 - i * .08, x = Math.cos(a) * r, z = Math.sin(a) * r; b.add(blob(s, o.id * 20 + i, { d: lowq ? 1 : 2, amp: .36, f: 1.5, flat: .14, sy: 1 }), x, low(x, z, s * .7) + s * .08, z, i % 3 === 1 ? vein : [0x77736a, 0x8b867b][i % 2], { j: .14, ao: [-.3 + gy(x, z), 1.4 + gy(x, z)] }); }
    if (o.kind !== 'stone') { const R = b.L.map(l => l.g.attributes.position.array), top = (x, z) => { let y = gy(x, z); for (const p of R) for (let k = 0; k < p.length; k += 9) { const ax = p[k], az = p[k + 2], bx = p[k + 3] - ax, bz = p[k + 5] - az, cx = p[k + 6] - ax, cz = p[k + 8] - az, d = bx * cz - bz * cx; if (Math.abs(d) < 1e-6) continue; const u = ((x - ax) * cz - (z - az) * cx) / d, v = (bx * (z - az) - bz * (x - ax)) / d; if (u >= 0 && v >= 0 && u + v <= 1) y = Math.max(y, p[k + 1] + u * (p[k + 4] - p[k + 1]) + v * (p[k + 7] - p[k + 1])); } return y; };
      for (let i = 0; i < 14; i++) { const a = i * 2.4 + .6, r = .35 + i * .19, x = Math.cos(a) * r, z = Math.sin(a) * r, q = .17 + (i * 7 % 5) * .035; b.add(blob(q, o.id * 31 + i, { d: 1, amp: .4, f: 2, flat: .2, sy: .8 }), x, Math.min(top(x, z), top(x + q * .6, z), top(x - q * .6, z), top(x, z + q * .6), top(x, z - q * .6)) + q * .12, z, vein, { j: .12 }); } }
    const m = new THREE.Mesh(b.done(), patch(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: .6 }), null, pbrObject)); m.position.set(o.x, height(o.x, o.z), o.z); m.castShadow = m.receiveShadow = true; group.add(m); o.mesh = m;
  }
  // lasy
  trees = []; const F = [[-50, 98, 12], [-104, 56, 11], [-36, 64, 10], [-100, 106, 9], [-84, 22, 13], [-20, 92, 12], [-66, 0, 10], [-2, 106, 9]].map(([x, z, r], i) => { const q = i < 3 ? 5 : 26; return [Math.max(-108, x + (rnd() - .5) * q), Math.min(108, z + (rnd() - .5) * q), r * (.8 + rnd() * .5)]; }); const sp = () => (rnd() < .45 ? 0 : rnd() < .7 ? 1 : 2) * 3 + (rnd() * 3 | 0);
  const add = (x, z, deco) => { for (const s of deco ? [1] : [1, -1]) trees.push({ x: x * s, z: z * s, k: sp(), s: .8 + rnd() * .5, r: rnd() * 6, amount: 110, id: trees.length, tree: 1, deco }); };
  const ok = (x, z) => Math.abs(x) < 117 && Math.abs(z) < 117 && height(x, z) > .4 && BASES.every(b => Math.hypot(x - b.x, z - b.z) > 19) && ores.every(o => Math.hypot(x - o.x, z - o.z) > 8) && riverDist(x, z) > 9 && Math.abs(roadD(x, z)) > 3.4 && !raw(x, z);
  for (const [cx, cz, R] of F) for (let i = 0; i < R * 4.2; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * R, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (ok(x, z)) add(x, z); }
  for (let i = 0; i < 60; i++) { const x = rnd() * 230 - 115, z = rnd() * 230 - 115; if (ok(x, z)) add(x, z); }
  for (let i = 0; i < (lowq ? 260 : 520); i++) { const x = rnd() * 350 - 175, z = rnd() * 350 - 175; if (Math.max(Math.abs(x), Math.abs(z)) > 122 && riverDist(x, z) > 11) add(x, z, 1); }
  const LM0 = leafMat(patch, sway); treeMeshes = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => { const L = trees.filter(t => t.k === k), G = treeGeo(k, seed, lowq), cc = new THREE.Color(), P = [new THREE.InstancedMesh(G[0], patch(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: .55 }), sway, pbrObject), L.length), new THREE.InstancedMesh(G[1], LM0, L.length)]; for (const m of P) { m.castShadow = true; m.receiveShadow = m === P[0]; m.frustumCulled = false; } L.forEach((t, i) => { t.i = i; for (const m of P) put(m, i, t.x, height(t.x, t.z) - .1, t.z, t.r, t.s); const q = vn(t.x * .05 + 3, t.z * .05); P[1].setColorAt(i, cc.setRGB(.86 + q * .42 + (t.r % 1) * .1, .9 + q * .16, .82 + (t.r % 1) * .2)); }); group.add(...P); return P; });
  // krzewy, trzciny i głazy rozsiane według szumu
  const scat = (n, geo, ok2, smin, smax, shadow, own) => { const m = new THREE.InstancedMesh(geo, own || patch(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: .55 }), sway, pbrObject), n); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; let i = 0; for (let t = 0; t < n * 60 && i < n; t++) { const x = rnd() * 270 - 135, z = rnd() * 270 - 135; if (ok2(x, z)) put(m, i++, x, height(x, z) - .08, z, rnd() * 6, smin + rnd() * (smax - smin)); } m.count = i; group.add(m); };
  const free = (x, z) => height(x, z) > .5 && BASES.every(b => Math.hypot(x - b.x, z - b.z) > 14) && ores.every(o => Math.hypot(x - o.x, z - o.z) > 6) && Math.abs(roadD(x, z)) > 2.6, K = lowq ? .5 : 1;
  for (let v = 0; v < 3; v++) { scat(90 * K, shrub(seed % 1000 * 3 + v, lowq), (x, z) => free(x, z) && fbm(x * .06, z * .06 + 30) > .5, .7, 1.6, true, LM0); const rb = new MB(); rb.add(blob(.7, seed % 999 + v, { d: 2, amp: .42, f: 1.4, flat: .15, sy: .7 }), 0, .2, 0, [0x8b867b, 0x7b766b, 0x989184][v], { j: .14, ao: [-.2, .7] }); scat(26 * K, rb.done(), free, .4, 1.5, true); const re = new MB(); reed(re, prng(v + 4)); scat(150 * K, re.done(), (x, z) => { const h = height(x, z); return h > -1.15 && h < -.25 && fordAt(x, z) < .3; }, .8, 1.5, false); }
  // bloki skalne na urwiskach, odwrócone ścianą w dół stoku
  { const L = []; for (let j = -89; j < 89; j++) for (let i = -89; i < 89; i++) { const x = i * 2, z = j * 2, gx = (height(x + 1.4, z) - height(x - 1.4, z)) / 2.8, gz = (height(x, z + 1.4) - height(x, z - 1.4)) / 2.8, sl = Math.hypot(gx, gz); if (sl > 1.02 && height(x, z) > 2) L.push([x, z, Math.atan2(-gx, -gz), sl]); } const mx = lowq ? 260 : 900, ps = Math.min(1, mx / (L.length || 1)); for (let v = 0; v < 3; v++) { const rb = new MB(); rb.add(blob(1, seed % 777 + v * 5, { d: lowq ? 2 : 3, amp: .5, f: 1.25, sx: 1.25, sy: 1.15, sz: .72, flat: 0 }), 0, 0, 0, [0x857d6f, 0x7a7367, 0x928a7a][v], { j: .1, ao: [-1.1, .6], m: MAT.rock }); const M = L.filter((_, q) => q % 3 === v && rnd() < ps), m = new THREE.InstancedMesh(rb.done(), patch(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: .5 }), null, pbrObject), Math.max(1, M.length)); m.count = M.length; M.forEach(([x, z, a, sl], q) => { const s = 1.1 + rnd() ** 2 * 1.9; put(m, q, x + rnd() - .5, height(x, z) - .25 * s, z + rnd() - .5, a + (rnd() - .5) * .5, s, s * (.8 + rnd() * .5)); }); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; group.add(m); } }
  // trawa i kwiaty
  const bl = blades(lowq ? 7 : 11, .62, .2, .017), gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(bl.P, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(bl.P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(bl.B.flatMap((t, i) => i % 2 ? [] : (Math.floor(i / 14) % 4 === 3 ? [.38, .31, .14] : [.13, .165, .055]).map(c => c * (.5 + t * .95))), 3)); gg.setIndex(bl.I);
  const gn = lowq ? 3500 : 9000, gm = new THREE.InstancedMesh(gg, leafy(patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), swayS)), gn); gm.frustumCulled = false; let q = 0;
  while (q < gn) { const x = rnd() * 250 - 125, z = rnd() * 250 - 125; if (height(x, z) < .3 || Math.abs(roadD(x, z)) < 2.4 || Math.abs(height(x + 1, z) - height(x - 1, z)) + Math.abs(height(x, z + 1) - height(x, z - 1)) > 1.7) { continue; } put(gm, q++, x, height(x, z) - .03, z, rnd() * 6, .8 + rnd() * .9); } group.add(gm);
  // łan zboża: źdźbła z kłosami i wąsami, kępa gęsto przy kępie
  const wb = new MB(), WR = prng(12), NS = lowq ? 10 : 22; for (let i = 0; i < NS; i++) { const x = (WR() - .5) * .78, z = (WR() - .5) * .78, h = .92 + WR() * .3, a = WR() * 6.28, lx = Math.cos(a) * .1, lz = Math.sin(a) * .1, c = [0xcfa945, 0xd9b650, 0xc09a3c][i % 3], T = [[-.013, 0, 0], [.013, 0, 0], [lx, h, lz]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(6, 2)); wb.add(g, x, 0, z, c, { ry: 0 }); for (const q of [0, 1]) { const e = new THREE.BufferGeometry(), w = .019, y = h - .02, p = (u, v) => q ? [lx + u, v, lz] : [lx, v, lz + u]; e.setAttribute('position', new THREE.Float32BufferAttribute([...p(-w, y + .06), ...p(0, y - .04), ...p(w, y + .06), ...p(-w, y + .06), ...p(w, y + .06), ...p(lx * .25, y + .2)], 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(12, 2)); wb.add(e, x, 0, z, i % 2 ? 0xe6c566 : 0xdcb54f); } }
  const wg2 = wb.done(), nn = wg2.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); wheat = new THREE.InstancedMesh(wg2, leafy(patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), swayS)), lowq ? 5000 : 10000); WS = lowq ? .92 : .64; corn = []; wheat.count = 0; wheat.frustumCulled = false; wheat.receiveShadow = true; group.add(wheat);
}
export function treeHit(t) { for (const m of treeMeshes[t.k]) { put(m, t.i, t.x, height(t.x, t.z) - .1, t.z, t.r, t.amount > 0 ? t.s * (.75 + .25 * t.amount / 110) : 0.0001); m.instanceMatrix.needsUpdate = true; } }
let WS = .64, corn = [], growT = 0; const setCorn = (c, i) => put(wheat, i, c.x, height(c.x, c.z) - .05, c.z, c.r, c.s, c.s * (.13 + .87 * c.g));
export function sowWheat(b) { const M = wheat.instanceMatrix.count; for (let a = -10.2; a <= 10.2; a += WS) for (let c = -10.2; c <= 10.2; c += WS) { if (Math.max(Math.abs(a), Math.abs(c)) < 5 || Math.abs(a) < .8 || Math.abs(c) < .8 || corn.length >= M) continue; const x = b.x + a + (rnd() - .5) * .25, z = b.z + c + (rnd() - .5) * .25; if (raw(x, z) || height(x, z) < .3) continue; const o = { x, z, r: rnd() * 6, s: .88 + rnd() * .26, g: 1 }; corn.push(o); setCorn(o, corn.length - 1); } wheat.count = corn.length; wheat.instanceMatrix.needsUpdate = true; }
// koszenie: wycinek koła przed kosiarzem; zwraca pole ściętego zboża w m²
export function mow(x, z, dir, R, half) { let n = 0; const s = Math.sin(dir), c = Math.cos(dir); corn.forEach((o, i) => { if (o.g < .55) return; const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (d > R || (d > .4 && (dx * s + dz * c) / d < half)) return; o.g = 0; n++; setCorn(o, i); }); if (n) wheat.instanceMatrix.needsUpdate = true; return n * WS * WS; }
export function ripe(x, z, dir, R) { const s = Math.sin(dir), c = Math.cos(dir); for (const o of corn) { if (o.g < .55) continue; const dx = o.x - x, dz = o.z - z; if (Math.abs(dx) > R || Math.abs(dz) > R) continue; const d = Math.hypot(dx, dz); if (d < R && (dx * s + dz * c) / (d || 1) > .5) return true; } return false; }
export function growCorn(dt) { growT += dt; if (growT < .5) return; let ch = false; corn.forEach((o, i) => { if (o.g < 1) { o.g = Math.min(1, o.g + growT / 55); setCorn(o, i); ch = true; } }); growT = 0; if (ch) wheat.instanceMatrix.needsUpdate = true; }

export let yardly = () => false; export const setYardly = f => { yardly = f; };

/* ---------- pomosty ---------- */
// gotowe mosty otwierają komórki nad wodą; po zburzeniu znów są nie do przejścia
let decks = [], opened = [], deckKey = ''; export const span = (p, u) => { const t = u / p.len; return p.y0 + (p.y1 - p.y0) * t + p.arch * 4 * t * (1 - t); };
export function setDecks(L) { const k = L.map(p => p.id).join(); if (k === deckKey) return false; deckKey = k; for (const c of opened) if (!grid[c]) grid[c] = 65535; opened = []; decks = L; for (const p of L) { const r = p.len / 2 + 3; for (let j = ci(p.cz - r); j <= ci(p.cz + r); j++) for (let i = ci(p.cx - r); i <= ci(p.cx + r); i++) { const c = j * N + i; if (grid[c] !== 65535) continue; const dx = -HALF + (i + .5) * CELL - p.x0, dz = -HALF + (j + .5) * CELL - p.z0, u = dx * p.c + dz * p.s, v = Math.abs(dz * p.c - dx * p.s); if (u > -1.5 && u < p.len + 1.5 && v < p.hw + .95) { grid[c] = 0; opened.push(c); } } } ver++; fields.clear(); return true; }
export function deckAt(x, z) { for (const p of decks) { const dx = x - p.x0, dz = z - p.z0, u = dx * p.c + dz * p.s; if (u < -.2 || u > p.len + .2 || Math.abs(dz * p.c - dx * p.s) > p.hw + .1) continue; return span(p, Math.min(p.len, Math.max(0, u))); } return -99; }
export const top = (x, z) => decks.length ? Math.max(height(x, z), deckAt(x, z)) : height(x, z);
// poręcz: nad wodą nikt nie schodzi z mostu bokiem
export function railing(u) { for (const p of decks) { const dx = u.x - p.x0, dz = u.z - p.z0, t = dx * p.c + dz * p.s; if (t < 0 || t > p.len) continue; const v = dz * p.c - dx * p.s, m = p.hw - .2 - Math.min(.8, u.r || .4); if (Math.abs(v) <= m || Math.abs(v) > p.hw + 2.4 || height(u.x, u.z) > -1.35) continue; const k = Math.sign(v) * m - v; u.x -= p.s * k; u.z += p.c * k; } }
