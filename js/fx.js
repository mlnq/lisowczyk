// Cząsteczki liczone na GPU i syntetyczny dźwięk.
// CPU zapisuje cząstkę tylko raz, przy narodzinach. Tor lotu, opór, grawitację, odbicie i kolor liczy shader wierzchołków.
import * as THREE from 'three';

export const listener = { x: 0, y: 30, z: 0, yaw: 0, near: 60 }; export let points, streaks, light; let T = 0; const uFl = { value: new THREE.Vector4(0, 0, 0, 0) }, trail = []; const C = new THREE.Color(), R = (a = 1) => (Math.random() - .5) * a, uT = { value: 0 }; export const uNt = { value: 0 };
export class Ring { // bufor cykliczny: na GPU trafia tylko nowo zapisany fragment
  constructor(n, names, Attr) { this.n = n; this.h = 0; this.lo = 1e9; this.hi = -1; this.a = names.map(() => new Attr(new Float32Array(n * 4), 4)); this.a.forEach(b => b.setUsage(THREE.DynamicDrawUsage)); this.names = names; }
  bind(g) { this.names.forEach((k, i) => g.setAttribute(k, this.a[i])); }
  next() { const i = this.h; this.h = (i + 1) % this.n; this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); return i * 4; }
  flush() { if (this.hi < 0) return; for (const b of this.a) { b.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); b.needsUpdate = true; } this.lo = 1e9; this.hi = -1; }
}
let smoke, sp;
export function initFx(scene, low) {
  smoke = new Ring(low ? 3000 : 7000, ['aP', 'aV', 'aS', 'aC'], THREE.BufferAttribute); sp = new Ring(low ? 5000 : 14000, ['aP', 'aV', 'aS'], THREE.InstancedBufferAttribute);
  const g = new THREE.BufferGeometry(); smoke.bind(g); g.setAttribute('position', smoke.a[0]);
  points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 800 }, uT, uFl, uNt },
    vertexShader: `attribute vec4 aP,aV,aS,aC;varying float a;varying vec3 c;varying float sd;uniform float h,uT,uNt;uniform vec4 uFl;
void main(){float t=uT-aP.w,q=t/aV.w;gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;a=0.;if(q<0.||q>=1.||aV.w<=0.)return;float g=aC.w;vec3 d=g>0.?aV.xyz*t-vec3(0.,.5*g*t*t,0.):aV.xyz*(1.-exp(-1.7*t))/1.7;c=aC.rgb*(aC.r>aC.b*2.4&&aC.r>.7?1.:1.-.76*uNt);sd=fract(aP.w*7.3+aP.x);a=aS.z*(1.-q)*(g>0.?1.:smoothstep(0.,.04,q));vec3 wp=aP.xyz+d;if(g<=0.){float A=min(1.4,t*.42);vec3 s=wp*.55+vec3(sd*6.,uT*.25,sd*9.);wp+=vec3(sin(s.y*1.7+s.z),.55*sin(s.x*1.3+s.y),cos(s.x*1.5-s.y*1.2))*A*.5+vec3(.28,.05,.1)*t;}float fl=uFl.w/(1.+dot(wp-uFl.xyz,wp-uFl.xyz)*.35);c+=vec3(1.,.55,.2)*fl;vec4 m=modelViewMatrix*vec4(wp,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(420.,mix(aS.x,aS.y,sqrt(q))*h/max(.4,-m.z));}`,
    fragmentShader: `varying float a;varying vec3 c;varying float sd;void main(){vec2 p=gl_PointCoord-.5;float an=sd*6.28,cs=cos(an),sn=sin(an);vec2 r=mat2(cs,-sn,sn,cs)*p;float d=length(p)*2.;float n=(sin(r.x*13.+a*9.)*sin(r.y*11.-a*7.)+sin(r.x*27.-r.y*19.+a*5.)*.4)*.17;float k=smoothstep(1.,.1,d+n);if(k<.01)discard;gl_FragColor=vec4(c*(1.06-p.y*.4+n*.3),k*a);}` })); points.frustumCulled = false; points.renderOrder = 5; scene.add(points);
  // iskry: instancjonowane czworokąty rozciągnięte wzdłuż prędkości; aS = rozmiar, rodzaj, wysokość gruntu, grawitacja
  const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); sp.bind(q); q.instanceCount = sp.n;
  streaks = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT },
    vertexShader: `attribute vec4 aP,aV,aS;varying vec2 u;varying float q,k,sd;uniform float uT;
void main(){float t=uT-aP.w;q=t/aV.w;k=aS.y;u=position.xy;sd=fract(aP.w*13.7+aV.x*3.1);gl_Position=vec4(2.,2.,2.,1.);if(q<0.||q>=1.||aV.w<=0.)return;float dr=k<.5?1.5:k>3.5?6.:k>2.5?0.:2.4,e=dr>0.?exp(-dr*t):1.;vec3 v=aV.xyz*e-vec3(0.,aS.w*t,0.),p=aP.xyz+(dr>0.?aV.xyz*(1.-e)/dr:aV.xyz*t)-vec3(0.,.5*aS.w*t*t,0.);
if(k<.5&&p.y<aS.z){p.y=aS.z+(aS.z-p.y)*.28*(1.-q);v.y=abs(v.y)*.3;}if(k>1.5&&k<2.5){p.x+=sin(t*5.+sd*40.)*.18*t;p.z+=cos(t*4.+sd*30.)*.18*t;}
vec4 m=viewMatrix*vec4(p,1.);float s=aS.x;vec2 ax=vec2(1.,0.);float L=s;if(k<.5||(k>2.5&&k<3.5)){vec3 w=(viewMatrix*vec4(v,0.)).xyz;float l=length(w.xy);if(l>.01)ax=w.xy/l;L=s+min(k>2.5?9.:1.1,l*(k>2.5?.045:.022));s*=1.-q*.6;}else if(k>3.5){vec3 w=(viewMatrix*vec4(aV.xyz,0.)).xyz;float l=length(w.xy);ax=l>.01?w.xy/l:vec2(1.,0.);float pr=l/max(.01,length(w));L=s*(.6+2.2*pr)*(.6+q*.7);float vis=smoothstep(.12,.5,pr);s*=(.75-q*.2)*vis;L*=vis;m.xy+=ax*L*.8;}else if(k<1.5){float a=sd*6.28;ax=vec2(cos(a),sin(a));s*=.55+q*.9;L=s;}else s=L=s*(1.-q*.5);
s=max(s,-m.z*.0011);m.xy+=ax*u.x*L+vec2(-ax.y,ax.x)*u.y*s;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec2 u;varying float q,k,sd;void main(){float r=length(u),a;vec3 c;if(k>3.5){float x=u.x*.5+.5,n=sin(x*17.-q*30.+sd*20.)*.12+sin(x*31.+sd*50.)*.07,wd=(.25+.75*sqrt(x))*(1.-x*x)*1.15;a=smoothstep(wd,wd*.15,abs(u.y)+n*x)*(1.-q)*1.8;c=mix(vec3(1.,.97,.85),vec3(1.,.42,.08),clamp(x*.9+abs(u.y)*.8+q*.5,0.,1.));}else if(k>.5&&k<1.5){float th=atan(u.y,u.x),st=.45+.3*sin(th*5.+sd*9.)+.2*sin(th*9.-sd*20.);a=(smoothstep(st,0.,r)*1.6+exp(-r*r*7.)*.8)*(1.-q)*(1.-smoothstep(.8,1.,r));c=mix(vec3(1.,.93,.7),vec3(1.,.45,.1),clamp(r*1.7+q*.4,0.,1.));}else{float w=1.-abs(u.y),h=1.-abs(u.x);a=pow(max(0.,w),1.5)*smoothstep(0.,.5,h);float tw=k>1.5&&k<2.5?.65+.35*sin(q*60.+sd*50.):1.;a*=(1.-q*q)*tw*(k>2.5?.7:1.7);c=q<.35?mix(vec3(1.,.96,.8),vec3(1.,.72,.25),q/.35):mix(vec3(1.,.72,.25),vec3(.85,.16,.03),(q-.35)/.65);}if(a<.004)discard;gl_FragColor=vec4(c*a,a);}` })); streaks.frustumCulled = false; streaks.renderOrder = 7; scene.add(streaks);
  if (!low) { light = new THREE.PointLight(0xffa850, 0, 22, 1.6); scene.add(light); }
}
export function puff(x, y, z, vx, vy, vz, ttl, s0, s1, a, c, g = 0) { const i = smoke.next(), [P, V, S, K] = smoke.a.map(q => q.array); P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = T; V[i] = vx; V[i + 1] = vy; V[i + 2] = vz; V[i + 3] = ttl; S[i] = s0; S[i + 1] = s1; S[i + 2] = a; C.setHex(c).toArray(K, i); K[i + 3] = g; }
function spark(x, y, z, vx, vy, vz, ttl, s, k = 0, gy = -99, g = 13) { const i = sp.next(), [P, V, S] = sp.a.map(q => q.array); P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = T; V[i] = vx; V[i + 1] = vy; V[i + 2] = vz; V[i + 3] = ttl; S[i] = s; S[i + 1] = k; S[i + 2] = gy; S[i + 3] = g; }
function flash(x, y, z, p) { if (!light) { uFl.value.set(x, y, z, p > 100 ? 2.6 : 1.3); return; } const d = Math.hypot(x - listener.x, z - listener.z); if (d > 70) return; light.position.set(x, y + .3, z); uFl.value.set(x, y, z, Math.max(uFl.value.w, p > 100 ? 2.6 : 1.3)); light.intensity = Math.max(light.intensity, p); }
// snop iskier: n sztuk, v prędkość, (dx,dy,dz) kierunek główny
export function sparks(x, y, z, n = 10, v = 5, dx = 0, dy = .4, dz = 0) { const gy = y - 1.25; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = Math.random() * 2 - 1, r = Math.sqrt(1 - q * q), s = v * (.35 + Math.random() * .9); spark(x, y, z, (Math.cos(a) * r * .8 + dx) * s, (q * .7 + dy) * s, (Math.sin(a) * r * .8 + dz) * s, .22 + Math.random() * .5, .012 + Math.random() * .014, 0, gy); } spark(x, y, z, 0, 0, 0, .08, .16 + v * .02, 1, -99, 0); }
export function embers(x, y, z, n, s = 1.5) { for (let i = 0; i < n; i++) spark(x + R(s), y + Math.random() * .5, z + R(s), R(1.4) + .5, 1.2 + Math.random() * 2, R(1.4), 1.2 + Math.random() * 1.8, .025 + Math.random() * .03, 2, -99, -.5); }
export function tracer(x, y, z, tx, ty, tz) { const dx = tx - x, dy = ty - y, dz = tz - z, l = Math.hypot(dx, dy, dz) || 1, v = 130; spark(x, y, z, dx / l * v, dy / l * v, dz / l * v, l / v, .016, 3, -99, 0); }
export function muzzle(x, y, z, dx, dz, big = 1, dy = 0) {
  for (let i = 0; i < 3; i++) spark(x + dx * i * .22 * big, y + dy * i * .2, z + dz * i * .22 * big, dx * 2, 0, dz * 2, .07 + Math.random() * .05, (.62 - i * .13) * big, 1, -99, 0);
  const m = big > 1.5 ? 46 : 11; for (let i = 0; i < m; i++) { const v = (7 + Math.random() * 17) * Math.sqrt(big), o = .2 + Math.random() * .12; spark(x, y, z, dx * v + R(v * o * 2), dy * v + R(v * o * 1.6) + .6, dz * v + R(v * o * 2), .16 + Math.random() * .5, .012 + Math.random() * .016 * big, 0, y - 1.4); } embers(x + dx * .5, y, z + dz * .5, big > 1.5 ? 10 : 2, .4);
  if (big < 1.5) for (let i = 0; i < 4; i++) spark(x - dx * 1.4, y + .12, z - dz * 1.4, R(2), 2 + Math.random() * 2.4, R(2), .15 + Math.random() * .2, .012, 0, -99); // błysk panewki
  const n = big > 1.5 ? 16 : 5; for (let i = 0; i < n; i++) { const v = (1 + Math.random() * 5) * big; puff(x + dx * i * .18, y, z + dz * i * .18, dx * v + R(1.2) + .4, .25 + Math.random() * .5, dz * v + R(1.2), 3.5 + Math.random() * 3.5, .5 * big, (2 + Math.random() * 1.8) * Math.sqrt(big), .4, 0xe4e0d6); } flash(x + dx, y, z + dz, big > 1.5 ? 150 : 34);
}
export function dust(x, y, z, n = 2, c = 0xb09a70, s = 1) { for (let i = 0; i < n; i++) puff(x + R(s), y + .2, z + R(s), R(1.5) * s, .5 + Math.random() * s, R(1.5) * s, .8 + Math.random() * .8, .4 * s, 1.3 * s, .32, c); }
export function hit(x, y, z) { for (let i = 0; i < 3; i++) puff(x, y, z, R(2.5), 1 + Math.random(), R(2.5), .4, .14, .24, .8, 0x7e1c1c, 7); }
export function blast(x, y, z) { for (let i = 0; i < 20; i++) puff(x + R(), y, z + R(), R(8), 3 + Math.random() * 7, R(8), .9 + Math.random() * .7, .25, .5, .95, i % 2 ? 0x54432e : 0x6d5a3c, 13); dust(x, y, z, 6, 0xa08a62, 2.4); sparks(x, y + .3, z, 22, 9, 0, .7, 0); }
export function fire(x, y, z) { puff(x + R(1.5), y, z + R(1.5), R(.5), 2.2, R(.5), .7, 1.3, .3, .85, Math.random() < .5 ? 0xff9a2e : 0xffc84a); if (Math.random() < .6) puff(x + R(), y + 1.4, z + R(), .7, 2, R(.4), 3.5, .9, 3.6, .4, 0x3a3532); embers(x, y, z, 2, 2); }
// pełny wystrzał w POV: język ognia, ziarna prochu, płonąca przybitka, panewka, kłęby i dym sączący się z lufy
export function gunfire(x, y, z, d, big = 1, tip) {
  muzzle(x, y, z, d.x, d.z, big, d.y); const cn = big > 1.5, n = cn ? 5 : 3; for (let i = 0; i < n; i++) spark(x, y, z, d.x * 3, d.y * 3, d.z * 3, .09 + i * .025, (.42 - i * .07) * (cn ? 2.6 : 1), 4, -99, 0);
  for (let i = 0; i < (cn ? 160 : 60); i++) { const v = (10 + Math.random() * 34) * (cn ? 1.2 : 1), o = .05 + Math.random() * .13; spark(x, y, z, (d.x + R(o * 2)) * v, (d.y + R(o * 2)) * v, (d.z + R(o * 2)) * v, .12 + Math.random() * .5, .006 + Math.random() * .012, 0, y - 1.5, 9); }
  for (let i = 0; i < (cn ? 9 : 3); i++) spark(x, y, z, (d.x + R(.3)) * (5 + Math.random() * 7), (d.y + .12) * 7, (d.z + R(.3)) * (5 + Math.random() * 7), 1.1 + Math.random() * .9, .02 + Math.random() * .025, 0, y - 1.45, 7);
  const m = cn ? 44 : 20; for (let i = 0; i < m; i++) { const v = (1.5 + Math.random() * 11) * (cn ? 1.5 : 1), g = 200 + Math.random() * 40 | 0; puff(x, y, z, d.x * v + R(1.6), d.y * v + R(1.1) + .3, d.z * v + R(1.6), 3 + Math.random() * 4.5, .22 * big, (1.3 + Math.random() * 1.7) * Math.sqrt(big), .3, g << 16 | (g - 4) << 8 | g - 16); }
  if (cn) for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, v = 5 + Math.random() * 4; puff(x, y - .85, z, Math.cos(a) * v, .5 + Math.random(), Math.sin(a) * v, 1.6 + Math.random(), .4, 2, .3, 0xb29c72); } // podmuch przy ziemi
  if (tip) trail.push({ f: tip, t: 0, n: 0 });
}
export function pan(x, y, z) { for (let i = 0; i < 16; i++) spark(x, y, z, R(3), 1.5 + Math.random() * 4, R(3), .12 + Math.random() * .3, .006 + Math.random() * .007, 0, -99, 8); spark(x, y, z, 0, 1, 0, .07, .13, 1, -99, 0); for (let i = 0; i < 5; i++) puff(x, y, z, R(.7), .9 + Math.random(), R(.7), 1.2 + Math.random(), .05, .45, .35, 0xe6e2d6); }
export function dirt(x, y, z) { for (let i = 0; i < 14; i++) puff(x, y, z, R(3), 2 + Math.random() * 4, R(3), .5 + Math.random() * .5, .05 + Math.random() * .06, .04, 1, i % 2 ? 0x5b4a30 : 0x776343, 13); dust(x, y, z, 5, 0xa8936a, .7); }
export function tickFx(dt, h) { T += dt; uFl.value.w *= Math.exp(-dt * 20); for (let i = trail.length; i--;) { const o = trail[i]; o.t += dt; const p = o.t < 2.4 && o.f(); if (!p) { trail.splice(i, 1); continue; } while (o.n < o.t * 24) { o.n++; puff(p.x, p.y, p.z, R(.15), .35 + Math.random() * .3, R(.15), 1.3 + Math.random() * .8, .03, .34, .3 * (1 - o.t / 2.6), 0xdedad0); } } uT.value = T; points.material.uniforms.h.value = h; if (light) light.intensity = light.intensity < .5 ? 0 : light.intensity * Math.exp(-dt * 22); smoke.flush(); sp.flush(); }

/* ---------- dźwięk ---------- */
let ac, master, noise; export const snd = { on: true }; const last = {};
export function unlock() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .55; master.connect(g); g.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state === 'suspended') ac.resume(); } catch (e) { } }
function burst(t, dur, f0, f1, vol, pan, type = 'lowpass', q = .7) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); p.pan.value = pan; s.connect(f); f.connect(g); g.connect(p); p.connect(master); s.start(t, Math.random()); s.stop(t + dur); }
function tone(t, dur, f0, f1, vol, pan, type = 'sine') { const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); p.pan.value = pan; o.connect(g); g.connect(p); p.connect(master); o.start(t); o.stop(t + dur); }
const GAP = { musket: .035, cannon: .06, clash: .07, chop: .12, hit: .06, boom: .08, hoof: .1, splash: .07 };
export function play(n, x, z, v = 1) {
  if (!ac || !snd.on || ac.state !== 'running') return; const t = ac.currentTime; if (t - (last[n] || 0) < (GAP[n] || 0)) return; last[n] = t; let pan = 0;
  if (x !== undefined) { const dx = x - listener.x, dz = z - listener.z, d = Math.hypot(dx, dz, listener.y * .6); v *= Math.min(1, 1 / (1 + (d / listener.near) ** 2)); if (v < .02) return; pan = Math.max(-.8, Math.min(.8, (dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw)) / 40)); }
  const r = .9 + Math.random() * .2;
  if (n === 'musket') { burst(t, .32, 5200 * r, 260, .75 * v, pan); tone(t, .12, 190 * r, 55, .5 * v, pan); burst(t + .05, .8, 900, 120, .16 * v, pan); }
  if (n === 'cannon') { burst(t, .9, 2200 * r, 70, 1 * v, pan); tone(t, .55, 110 * r, 28, 1 * v, pan); burst(t + .1, 1.8, 500, 60, .4 * v, pan); }
  if (n === 'thunder') { burst(t, 3.6, 900, 45, .95, R2(.6)); burst(t + .25, 2.6, 260, 40, .8, 0); tone(t, 1.6, 60, 26, .5, 0); }
  if (n === 'boom') { burst(t, .6, 900, 60, .7 * v, pan); tone(t, .3, 80, 30, .5 * v, pan); }
  if (n === 'clash') { tone(t, .16, 2300 * r, 1700 * r, .11 * v, pan, 'triangle'); tone(t, .1, 3700 * r, 3100, .07 * v, pan, 'square'); burst(t, .07, 6000, 2500, .22 * v, pan, 'highpass'); }
  if (n === 'swing') burst(t, .2, 700, 2600, .28 * v, pan, 'bandpass', 2);
  if (n === 'chop') { burst(t, .09, 1700 * r, 300, .3 * v, pan); tone(t, .07, 240 * r, 110, .2 * v, pan); }
  if (n === 'hit') { burst(t, .1, 900, 200, .4 * v, pan); }
  if (n === 'hoof') { tone(t, .07, 130 * r, 60, .3 * v, pan); tone(t + .09, .06, 110 * r, 55, .22 * v, pan); }
  if (n === 'splash') { burst(t, .16, 1500 * r, 3400, .2 * v, pan, 'bandpass', .8); burst(t + .05, .3, 2600 * r, 700, .26 * v, pan, 'bandpass', .6); }
  if (n === 'click') tone(t, .05, 620, 420, .12 * v, 0, 'triangle');
  if (n === 'order') [0, .1, .17, .24].forEach((d, i) => burst(t + d, .08, i ? 2600 : 1500, 900, .2 * v, 0, 'bandpass', 1.5));
  if (n === 'horn') [[0, 294], [.2, 392], [.4, 440], [.62, 587]].forEach(([d, f]) => { tone(t + d, .5, f, f * .995, .12 * v, 0, 'sawtooth'); });
  if (n === 'done') { tone(t, .5, 523, 520, .14 * v, 0, 'triangle'); tone(t + .13, .6, 784, 780, .14 * v, 0, 'triangle'); }
  if (n === 'ram') { burst(t, .12, 3500, 2200, .1 * v, 0, 'bandpass', 3); }
}
const R2 = a => (Math.random() - .5) * a; let rn;
export function rainHum(r, w) { // szum deszczu i wiatru
  if (!ac || ac.state !== 'running') return; if (!rn) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .35; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(master); s.start(); rn = { f, g }; } rn.g.gain.value = snd.on ? r * .13 + Math.max(0, w - 1) * .012 : 0; rn.f.frequency.value = 900 + r * 2100;
}
