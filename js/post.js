// Postprocessing: SSAO, bloom, promienie słońca, rozmycie ruchu i filmowa korekcja kolorów. Zakres zależy od jakości.
import * as THREE from 'three';
import { weaponLine } from './pov.js';
export const M = { on: true, str: 1 };
export const QUAL = {
  low: { name: 'Niska', post: false, dpr: [.85, 1], shadow: 1024 },
  mid: { name: 'Średnia', post: true, ao: 7, aoDiv: 3, rays: 22, blur: 7, msaa: 2, lv: 3, dpr: [1.25, 1.5], shadow: 1536 },
  high: { name: 'Wysoka', post: true, ao: 16, aoDiv: 2, rays: 52, blur: 13, msaa: 4, lv: 4, dpr: [1.75, 2], shadow: 3072 } };
let Q = QUAL.mid, rt, aoA, aoB, chain = [], ray, quad, cam2, sc, mats = {}, ready = false; const prev = new THREE.Matrix4(), inv = new THREE.Matrix4(), vp = new THREE.Matrix4(), pa = new THREE.Vector4(), sz = new THREE.Vector2(), sv = new THREE.Vector3();
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', LIN = 'uniform vec2 uNF;float lin(float z){return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));}\n';
const G = { t: { value: null }, d: { value: null }, uNF: { value: new THREE.Vector2(.06, 600) }, uT: { value: new THREE.Vector2(1, 1) }, uPx: { value: new THREE.Vector2() }, uTime: { value: 0 } };
const mk = (u, fs, defines = {}) => new THREE.ShaderMaterial({ uniforms: { ...G, ...u }, defines, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, vertexShader: VS, fragmentShader: 'varying vec2 v;' + fs });
export function initPost() {
  sc = new THREE.Scene(); cam2 = new THREE.Camera(); quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc.add(quad);
}
function build() {
  Object.values(mats).forEach(m => m.dispose()); mats = {
    // okluzja z głębi: normalna z sąsiadów, spirala próbek obracana wzorem 4×4
    ao: mk({ uR: { value: 1 } }, LIN + `uniform sampler2D d;uniform vec2 uT,uPx;uniform float uR;vec3 P(vec2 u){float z=lin(texture2D(d,u).r);return vec3((u*2.-1.)*uT*z,z);}
void main(){vec3 p=P(v);if(p.z>140.){gl_FragColor=vec4(1.);return;}vec2 e=uPx;vec3 r=P(v+vec2(e.x,0.))-p,l=p-P(v-vec2(e.x,0.)),t=P(v+vec2(0.,e.y))-p,b=p-P(v-vec2(0.,e.y));vec3 dx=abs(r.z)<abs(l.z)?r:l,dy=abs(t.z)<abs(b.z)?t:b,n=normalize(cross(dx,dy));if(n.z>0.)n=-n;
vec2 g=mod(floor(gl_FragCoord.xy),4.);float a0=(g.x*4.+g.y)*.3927+g.x*1.7,s=0.;float R=min(uR,p.z*.45);vec2 k=R/(p.z*uT*2.);for(int i=0;i<N;i++){float q=(float(i)+.5)/float(N),a=a0+float(i)*2.39996;vec3 w=P(v+vec2(cos(a),sin(a))*k*sqrt(q))-p;float dd=dot(w,w),x=dot(w,n)-.012*p.z-.015;s+=max(0.,x)*max(0.,1.-dd/(R*R*1.6))/(dd+.02*R);}
float ao=max(0.,1.-s*1.75*R/float(N)*1.15);gl_FragColor=vec4(mix(ao,1.,smoothstep(70.,140.,p.z)));}`, { N: Q.ao || 1 }),
    aoBlur: mk({ a: { value: null } }, LIN + `uniform sampler2D a,d;uniform vec2 uPx;void main(){float z=lin(texture2D(d,v).r),s=0.,w=0.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 u=v+(vec2(float(i),float(j))+.5)*uPx;float k=max(.001,1.-abs(lin(texture2D(d,u).r)-z)/(.06*z+.15));s+=texture2D(a,u).r*k;w+=k;}gl_FragColor=vec4(s/w);}`),
    // jasne źródła: ciepłe (ogień, słońce, iskry) świecą mocno, białe tylko lekko; w alfie widoczne niebo dla promieni
    bright: mk({ uSun: { value: new THREE.Vector4() }, uAsp: { value: 1 } }, `uniform sampler2D t,d;uniform vec4 uSun;uniform vec2 uPx;uniform float uAsp;void main(){vec3 c=vec3(0.);float sky=0.;for(int i=0;i<4;i++){vec2 u=v+(vec2(float(i&1),float(i>>1))-.5)*uPx;vec3 q=texture2D(t,u).rgb;float m=max(q.r,max(q.g,q.b));c+=q*smoothstep(.8,1.,m)*(.16+1.25*smoothstep(.12,.5,q.r-q.b));sky+=step(.99995,texture2D(d,u).r);}c*=.25;sky*=.25;vec2 s=(v-uSun.xy)*vec2(uAsp,1.);float r=dot(s,s);c+=vec3(1.,.86,.6)*sky*uSun.z*smoothstep(.0022,.0,r)*1.2;gl_FragColor=vec4(c,sky*(exp(-r*7.)*.8+exp(-r*60.)*.7));}`),
    down: mk({ a: { value: null } }, `uniform sampler2D a;uniform vec2 uPx;void main(){vec4 c=texture2D(a,v)*4.;c+=texture2D(a,v+uPx)+texture2D(a,v-uPx)+texture2D(a,v+vec2(uPx.x,-uPx.y))+texture2D(a,v-vec2(uPx.x,-uPx.y));gl_FragColor=c*.125;}`),
    up: mk({ a: { value: null }, b: { value: null } }, `uniform sampler2D a,b;uniform vec2 uPx;void main(){vec2 p=uPx;vec3 c=texture2D(a,v+vec2(-p.x*2.,0.)).rgb+texture2D(a,v+vec2(p.x*2.,0.)).rgb+texture2D(a,v+vec2(0.,p.y*2.)).rgb+texture2D(a,v+vec2(0.,-p.y*2.)).rgb+(texture2D(a,v+p).rgb+texture2D(a,v-p).rgb+texture2D(a,v+vec2(p.x,-p.y)).rgb+texture2D(a,v-vec2(p.x,-p.y)).rgb)*2.;gl_FragColor=vec4(texture2D(b,v).rgb*.62+c/12.*.95,1.);}`),
    rays: mk({ a: { value: null }, uSun: { value: new THREE.Vector4() } }, `uniform sampler2D a;uniform vec4 uSun;void main(){vec2 s=(uSun.xy-v)*.92/float(N);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),w=1.,o=0.,W=0.;vec2 u=v+s*j;for(int i=0;i<N;i++){o+=texture2D(a,clamp(u,.002,.998)).a*w;W+=w;w*=${(Q.rays > 30 ? .972 : .94).toFixed(3)};u+=s;}gl_FragColor=vec4(o/W);}`, { N: Q.rays || 1 }),
    out: mk({ uInv: { value: inv }, uPrev: { value: prev }, uS: { value: 0 }, uL: { value: new THREE.Vector4() }, uH: { value: new THREE.Vector2() }, uA: { value: 1 }, ao: { value: null }, bl: { value: null }, ry: { value: null }, uRay: { value: new THREE.Vector4() }, uDk: { value: 0 }, uWm: { value: 0 }, uUn: { value: 0 } }, LIN + `uniform sampler2D t,d,ao,bl,ry;uniform mat4 uInv,uPrev;uniform float uS,uA,uDk,uWm,uUn,uTime;uniform vec4 uL,uRay;uniform vec2 uH;
vec3 col(){if(uS<=0.)return texture2D(t,v).rgb;float z=texture2D(d,v).r,l=lin(z);vec4 w=uInv*vec4(v*2.-1.,z*2.-1.,1.);w/=w.w;vec4 p=uPrev*w;vec2 vel=p.w>0.?(v-(p.xy/p.w*.5+.5)):vec2(0.);float near=1.-smoothstep(1.9,2.7,l);vel*=uS*(1.-near);vec2 a=uL.xy,b=uL.zw,q=vec2(uA,1.),ba=(b-a)*q,pa2=(v-a)*q;float h=clamp(dot(pa2,ba)/max(1e-5,dot(ba,ba)),0.,1.),ds=length(pa2-ba*h);vel+=uH*uS*h*(1.-smoothstep(.05,.2,ds));float L=length(vel*q);if(L<.0007)return texture2D(t,v).rgb;vel*=min(1.,.055/L);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;vec3 c=vec3(0.);float W=0.;for(int i=0;i<N;i++){vec2 s=clamp(v+vel*((float(i)+j)/float(N-1)-.5),.001,.999);float sl=lin(texture2D(d,s).r),k=near<.5&&sl<1.9?.04:1.;c+=texture2D(t,s).rgb*k;W+=k;}return c/W;}
void main(){vec3 c=col();float l0=dot(c,vec3(.3,.59,.11));c*=mix(1.,mix(texture2D(ao,v).r,1.,.12),1.-smoothstep(.72,1.,l0));
vec3 b=texture2D(bl,v).rgb;c=1.-(1.-min(c,1.))*(1.-min(b*.62,1.));float r=texture2D(ry,v).r*uRay.w;c+=uRay.rgb*r*(1.-c*.55);
float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.99-.16*uDk);c=mix(c,c*vec3(1.035,1.,.945)+vec3(.006,.004,.0),1.-uDk);vec3 s=clamp(c,0.,1.);c=mix(c,s*s*(3.-2.*s),.3);float sh=(1.-l)*(1.-l),hi=smoothstep(.35,1.,l);c+=mix(vec3(-.006,.006,.022),vec3(.012,.004,-.004),uUn)*sh;c*=mix(vec3(1.),vec3(1.045,1.005,.93),hi*(.45+.55*uWm)*(1.-uDk));c*=mix(vec3(1.),vec3(.94,.985,1.05),uDk);
vec2 q=v-.5;c*=1.-dot(q,q)*.42;c+=(fract(sin(dot(gl_FragCoord.xy+uTime*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022*(1.-l*.6);gl_FragColor=vec4(c,1.);}`, { N: Q.blur || 7 }) };
}
const mkT = (w, h) => { const r = new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { depthBuffer: false }); r.texture.generateMipmaps = false; return r; };
function free() { if (rt) { rt.depthTexture.dispose(); [rt, aoA, aoB, ray, ...chain].forEach(r => r.dispose()); rt = null; chain = []; } ready = false; }
export function setQuality(k) { Q = QUAL[k]; free(); if (Q.post) build(); }
function targets(ren) {
  ren.getDrawingBufferSize(sz); if (rt && rt.width === sz.x && rt.height === sz.y) return; free(); const w = sz.x, h = sz.y, dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); rt = new THREE.WebGLRenderTarget(w, h, { samples: Q.msaa, depthTexture: dt }); rt.texture.generateMipmaps = false; rt.texture.internalFormat = 'RGBA8'; rt.texture.colorSpace = THREE.SRGBColorSpace; rt.isXRRenderTarget = true; // ta flaga daje w teksturze to samo mapowanie tonów co na ekranie
  aoA = mkT(w / Q.aoDiv, h / Q.aoDiv); aoB = mkT(w / Q.aoDiv, h / Q.aoDiv); ray = mkT(w / 4, h / 4); for (let i = 0; i < Q.lv; i++) chain.push(mkT(w / (4 << i), h / (4 << i))); chain.up = []; for (let i = 0; i < Q.lv - 1; i++) { const r = mkT(w / (4 << i), h / (4 << i)); chain.up.push(r); } chain.push(...chain.up);
}
const pass = (ren, m, to, px) => { quad.material = m; if (px) G.uPx.value.set(1 / px.width, 1 / px.height); ren.setRenderTarget(to); ren.render(sc, cam2); };
export function render(ren, scene, cam, dt, o) {
  if (!Q.post) { ready = false; ren.render(scene, cam); return; }
  targets(ren); const U = mats.out.uniforms, blur = o.pov && M.on; cam.updateMatrixWorld(); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()); inv.copy(vp).invert(); const l = blur ? weaponLine(cam) : null; if (!ready) { prev.copy(vp); l ? pa.copy(l) : pa.set(0, 0, 0, 0); }
  G.uNF.value.set(cam.near, cam.far); const th = Math.tan(cam.fov * Math.PI / 360); G.uT.value.set(th * cam.aspect, th); G.uTime.value = (G.uTime.value + dt) % 10; U.uA.value = cam.aspect; U.uS.value = blur ? M.str * Math.min(1.1, .021 / Math.max(.004, dt)) : 0; if (l) { U.uL.value.copy(l); U.uH.value.set(l.z - pa.z, l.w - pa.w); pa.copy(l); } else U.uH.value.set(0, 0);
  ren.setRenderTarget(rt); ren.render(scene, cam); G.t.value = rt.texture; G.d.value = rt.depthTexture; const ac = ren.autoClear; ren.autoClear = false;
  mats.ao.uniforms.uR.value = o.under ? .8 : o.pov ? .95 : 1.7; pass(ren, mats.ao, aoA, aoA); mats.aoBlur.uniforms.a.value = aoA.texture; pass(ren, mats.aoBlur, aoB, aoA);
  // położenie słońca na ekranie; promienie gasną, gdy ucieka z kadru albo zakrywają je chmury
  sv.copy(o.sun).multiplyScalar(400).add(cam.position).project(cam); let k = 0; if (!o.under && sv.z < 1) { const ox = Math.max(0, Math.abs(sv.x) - 1), oy = Math.max(0, Math.abs(sv.y) - 1); k = Math.max(0, 1 - Math.hypot(ox, oy) / .75) * o.clear; } const S = mats.bright.uniforms.uSun.value.set(sv.x * .5 + .5, sv.y * .5 + .5, k, 0); mats.bright.uniforms.uAsp.value = cam.aspect; pass(ren, mats.bright, chain[0], rt);
  if (k > .01) { mats.rays.uniforms.a.value = chain[0].texture; mats.rays.uniforms.uSun.value.copy(S); pass(ren, mats.rays, ray); }
  const n = Q.lv; for (let i = 1; i < n; i++) { mats.down.uniforms.a.value = chain[i - 1].texture; pass(ren, mats.down, chain[i], chain[i - 1]); } let src = chain[n - 1]; for (let i = n - 2; i >= 0; i--) { mats.up.uniforms.a.value = src.texture; mats.up.uniforms.b.value = chain[i].texture; pass(ren, mats.up, chain.up[i], src); src = chain.up[i]; }
  U.ao.value = aoB.texture; U.bl.value = src.texture; U.ry.value = ray.texture; U.uRay.value.set(1, .8 + .1 * (1 - o.warm), .52 + .25 * (1 - o.warm), k > .01 ? k * (.42 + .5 * o.warm) * (1 + o.mist * 1.1) : 0); U.uDk.value = o.under ? 0 : o.dark; U.uWm.value = o.under ? .3 : o.warm; U.uUn.value = o.under ? 1 : 0; pass(ren, mats.out, null); ren.autoClear = ac; prev.copy(vp); ready = blur;
}
