'use strict';
// AURAE — "Think in light". Deterministic renderer: renderAt(t) draws frame at time t (seconds).
const W = 1920, H = 1080, FOCAL = 2200;

// ---------------------------------------------------------------- cue sheet (shared with audio)
const CUE = {
  cardA: 0.0, bubbleUser: 0.9, cardB: 1.4, wave: 2.2, cardC: 2.6, typing: 2.9,
  toggle1: 3.6, reply: 4.3, toggle2: 4.9, lensIn: 5.3, hero: 6.6, recede: 7.3,
  lensLand: 8.3, title: 8.35, tagline: 8.7, end: 10.0,
};
window.CUE = CUE;

// ---------------------------------------------------------------- easing / helpers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sinInOut = t => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
const sinOut = t => Math.sin(Math.PI / 2 * clamp(t));
const sinIn = t => 1 - Math.cos(Math.PI / 2 * clamp(t));
// gentle expo-ish out that still starts softly (for "float in" — no snap)
const floatOut = t => 1 - Math.pow(1 - sinInOut(t), 2.2);
const prog = (t, start, dur) => clamp((t - start) / dur);
const rad = d => d * Math.PI / 180;
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function rotMat(rx, ry, rz) { // returns column-major mat3 = Rz*Ry*Rx
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const Rx = [1, 0, 0, 0, cx, -sx, 0, sx, cx], Ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy], Rz = [cz, -sz, 0, sz, cz, 0, 0, 0, 1];
  const mul = (A, B) => { const C = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += A[i * 3 + k] * B[k * 3 + j]; C[i * 3 + j] = s; } return C; };
  const M = mul(Rz, mul(Ry, Rx)); // row-major
  return [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]]; // column-major
}
function bez(p0, p1, p2, p3, u) { const v = 1 - u; return [v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0], v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1]]; }

// ---------------------------------------------------------------- GL setup
const cv = document.getElementById('gl');
const gl = cv.getContext('webgl2', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');

const VS = `#version 300 es
in vec2 p; out vec2 vUv; void main(){ vUv=p*0.5+0.5; gl_Position=vec4(p,0.,1.); }`;
function prog_(fs) {
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n')); return s; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace('[0]', '')] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}
const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

function rt(w, h) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return { t, f, w, h };
}
function texFromCanvas() {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function upload(t, canvas) {
  gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D);
}

// ---------------------------------------------------------------- shaders
const COMMON = `#version 300 es
precision highp float;
uniform vec2 uRes;
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x), u.y); }
`;

// Aurora: 5 large blurred colour fields on closed bezier loops, domain-warped into a mesh gradient,
// plus faint silk filaments and dust motes that give the glass something to blur and the lens something to bend.
const AURORA = COMMON + `
in vec2 vUv; out vec4 o;
uniform float uT;
uniform vec2 uBlob[6]; uniform vec3 uBlobCol[6]; uniform float uBlobR[6]; uniform vec2 uCam; uniform float uBloom;
uniform vec2 uCore; uniform float uCoreI;
uniform vec3 uMote[48];
void main(){
  vec2 px = vUv*uRes; px.y = uRes.y - px.y;              // top-left origin, y down
  vec2 q = px + uCam*0.35;                               // far layer: least parallax
  vec2 w = vec2(vnoise(q*0.0016+vec2(uT*0.045,0.)), vnoise(q*0.0016+vec2(7.3,uT*0.04)))-0.5;
  vec2 qw = q + w*260.;
  vec3 base = vec3(0.006,0.005,0.022);
  // vertical depth gradient in the base
  base += vec3(0.010,0.006,0.030)*(1.0-vUv.y);
  vec3 acc = vec3(0.);
  for(int i=0;i<6;i++){
    vec2 d = qw - uBlob[i];
    float r = uBlobR[i]*0.88;
    float g = exp(-dot(d,d)/(r*r));
    acc += uBlobCol[i]*g*0.62;
  }
  // gathered light under the lens at the end
  { vec2 d = px - uCore; acc += vec3(0.42,0.55,1.25)*uCoreI*exp(-dot(d,d)/(230.*230.)); acc += vec3(0.9,0.85,1.2)*uCoreI*0.6*exp(-dot(d,d)/(70.*70.)); }
  acc *= uBloom;
  // silk filaments
  float silk = 0.;
  for(int k=0;k<3;k++){
    float fk=float(k);
    float y0 = 300. + fk*210. + 40.*sin(uT*0.21+fk*2.1);
    float x = q.x;
    float f = y0 + 120.*sin(x*0.0021 + uT*0.16 + fk*1.7) + 45.*sin(x*0.0047 - uT*0.11 + fk*4.0);
    float df = 120.*0.0021*cos(x*0.0021 + uT*0.16 + fk*1.7) + 45.*0.0047*cos(x*0.0047 - uT*0.11 + fk*4.0);
    float dist = abs(q.y - f)/sqrt(1.+df*df);
    silk += exp(-dist*dist/(1.3*1.3))*0.55 + exp(-dist*dist/(14.*14.))*0.25;
  }
  float lum = dot(acc, vec3(0.3,0.5,0.2));
  vec3 silkCol = vec3(0.75,0.82,1.0);
  acc += silkCol*silk*0.16*smoothstep(0.02,0.5,lum);
  // dust motes (soft bokeh)
  for(int i=0;i<48;i++){
    vec3 m = uMote[i];
    vec2 d = q*0.85 + uCam*0.0 - m.xy;
    float r = m.z;
    float b = exp(-dot(d,d)/(r*r));
    acc += vec3(0.65,0.75,1.0)*b*0.10*(0.4+smoothstep(0.0,0.4,lum));
  }
  vec3 col = base + acc;
  col = 1.0 - exp(-col*1.05);                             // soft filmic shoulder
  o = vec4(col,1.);
}`;

const BLUR = COMMON + `
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
void main(){
  vec3 s = vec3(0.); float wsum=0.;
  for(int i=-12;i<=12;i++){ float fi=float(i); float w=exp(-fi*fi/(2.*5.5*5.5)); s+=texture(uTex, vUv+uDir*fi).rgb*w; wsum+=w; }
  o = vec4(s/wsum,1.);
}`;

// Compose: perspective glass cards (ray-plane) over aurora, with frosted backdrop, liquid edge refraction,
// 5–10% white fill, 1px 30% inner highlight, soft shadow, and the card's UI texture. Then screen-space title overlay.
const COMPOSE = COMMON + `
in vec2 vUv; out vec4 o;
uniform sampler2D uAur, uBlur, uCardTex[3], uOverlay;
uniform vec3 uCardC[3]; uniform mat3 uCardR[3]; uniform vec2 uCardS[3]; uniform float uCardA[3]; uniform float uCardRad[3];
uniform vec3 uCamPos; uniform float uFocal;
float sdRound(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec2 cardLocal(int i, vec2 sp, out float ok){
  vec3 ro = uCamPos; vec3 rd = vec3(sp, uFocal);
  vec3 n = uCardR[i]*vec3(0,0,1);
  float den = dot(rd,n); ok = step(1e-4, abs(den));
  float th = dot(uCardC[i]-ro, n)/den;
  vec3 P = ro + rd*th;
  vec3 l = transpose(uCardR[i])*(P-uCardC[i]);
  return l.xy;
}
void main(){
  vec2 px = vUv*uRes; px.y = uRes.y-px.y;
  vec2 sp = px - uRes*0.5;
  vec3 col = texture(uAur, vUv).rgb;
  // draw back-to-front: order given by index (0 = farthest)
  for(int i=0;i<3;i++){
    float a = uCardA[i]; if(a<=0.001) continue;
    float ok; vec2 l = cardLocal(i, sp, ok);
    vec2 hs = uCardS[i]*0.5; float R = uCardRad[i];
    // screen-space pixel footprint in card units for AA
    vec2 lx = cardLocal(i, sp+vec2(1.,0.), ok); vec2 ly = cardLocal(i, sp+vec2(0.,1.), ok);
    float fw = max(length(lx-l), length(ly-l));
    float d = sdRound(l, hs, R);
    // soft shadow (drop toward bottom, very diffuse)
    float ok2; vec2 ls = cardLocal(i, sp-vec2(0.,26.), ok2);
    float ds = sdRound(ls, hs*0.97, R);
    float sh = 1.-smoothstep(-30.,70.,ds);
    col *= 1. - 0.22*a*sh*(1.-smoothstep(-2.,2.,-d));
    float cov = clamp(0.5 - d/fw, 0., 1.)*a;
    if(cov<=0.) continue;
    // liquid bevel: refraction toward card interior near the rim
    float e = 1.-smoothstep(0., 22., -d);
    vec2 g = vec2(sdRound(l+vec2(1,0),hs,R)-sdRound(l-vec2(1,0),hs,R), sdRound(l+vec2(0,1),hs,R)-sdRound(l-vec2(0,1),hs,R));
    vec2 nrm = normalize(g+1e-5);
    vec2 bUv = (px + nrm*e*e*18.)/uRes; bUv.y = 1.-bUv.y;
    vec3 back = texture(uBlur, bUv).rgb;
    // frosted fill
    vec3 glass = back*1.02 + vec3(0.06);
    glass = mix(glass, vec3(1.), 0.035);
    // top sheen
    float yy = (l.y+hs.y)/(2.*hs.y);
    glass += vec3(0.05,0.05,0.06)*(1.-yy)*(1.-yy);
    // rim light: bevel brightening, stronger toward the light (top-left)
    float lightDir = dot(nrm, normalize(vec2(-0.6,-0.8)))*0.5+0.5;
    glass += vec3(0.9,0.92,1.)*e*e*0.10*(0.35+lightDir);
    // 1px 30% white inner stroke (in screen pixels)
    float ds_px = -d/fw;
    float stroke = smoothstep(0.,0.8,ds_px)*(1.-smoothstep(1.2,2.0,ds_px));
    glass = mix(glass, vec3(1.), stroke*0.30*(0.55+0.9*lightDir));
    // UI content
    vec2 cuv = (l+hs)/(2.*hs);
    vec4 c = i==0 ? texture(uCardTex[0], cuv) : (i==1 ? texture(uCardTex[1], cuv) : texture(uCardTex[2], cuv));
    glass = glass*(1.-c.a) + c.rgb;
    col = mix(col, glass, cov);
  }
  vec4 ov = texture(uOverlay, vec2(vUv.x, 1.-vUv.y));
  col = col*(1.-ov.a) + ov.rgb;
  o = vec4(col,1.);
}`;

// Liquid-glass lens + finishing (grain, dither, vignette). Lens: SDF circle (with velocity squash/stretch),
// magnifying centre, compressed rim, 6-tap spectral dispersion at the rim, Fresnel specular, caustic, contact shadow.
const LENS = COMMON + `
in vec2 vUv; out vec4 o;
uniform sampler2D uScene;
uniform vec2 uLensC; uniform float uLensR; uniform float uLensA; uniform vec2 uLensV; uniform float uMag; uniform float uDisp;
vec3 spec(float w){ // wavelength-ish 0..1 -> rgb weights
  return clamp(vec3(1.5-abs(w-0.15)*4.,1.5-abs(w-0.5)*4.,1.5-abs(w-0.85)*4.),0.,1.);
}
vec3 samp(vec2 px){ vec2 u = px/uRes; u.y = 1.-u.y; return texture(uScene, u).rgb; }
void main(){
  vec2 px = vUv*uRes; px.y = uRes.y-px.y;
  vec3 col = samp(px);
  {
  if(uLensA>0.001){
    vec2 d = px-uLensC;
    // squash & stretch along velocity
    float sp = length(uLensV); vec2 vd = sp>1e-3 ? uLensV/sp : vec2(1,0);
    float s = 1.+min(sp*0.00006, 0.07);
    vec2 dl = vec2(dot(d,vd)/s, dot(d,vec2(-vd.y,vd.x))*s);
    float r = length(dl)/uLensR;
    // contact shadow + caustic below lens
    vec2 ds = px-(uLensC+vec2(0.,uLensR*0.22)); float rs = length(ds)/(uLensR*1.04);
    col *= 1. - 0.30*uLensA*(1.-smoothstep(0.75,1.35,rs))*smoothstep(0.92,1.02,r);
    float caust = exp(-pow((length(px-(uLensC+vec2(0.,uLensR*0.55)))/(uLensR*0.9)),2.)*3.);
    col += vec3(0.55,0.6,1.0)*0.10*uLensA*caust*smoothstep(0.98,1.06,r);
    float aa = 1.5/uLensR;
    float inside = 1.-smoothstep(1.-aa, 1.+aa, r);
    if(inside>0.){
      float rim = smoothstep(0.62, 1.0, r);
      vec2 dir = d/max(length(d),1e-3);
      // radial remap: magnify centre, compress the rim and pull the outside in (true lens edge)
      float rr = r/uMag + (1.-1./uMag)*pow(rim,2.0)*r + 0.09*pow(rim,3.5);
      vec3 acc=vec3(0.), wsum=vec3(0.);
      for(int k=0;k<6;k++){
        float w = (float(k)+0.5)/6.;
        float disp = 1. + (w-0.5)*uDisp*(0.15+rim*rim*1.6);
        vec2 sp2 = uLensC + dir*rr*uLensR*disp;
        vec3 wt = spec(w);
        acc += samp(sp2)*wt; wsum += wt;
      }
      vec3 lc = acc/wsum;
      // glass body: slight lift + cool tint
      lc = lc*1.03 + vec3(0.012,0.014,0.03);
      // surface normal of a soft dome with flat-ish centre
      float h = sqrt(max(1.-pow(r,4.),0.));
      vec3 n = normalize(vec3(-dir*pow(r,3.)*2.2, max(h,0.05)));
      vec3 L = normalize(vec3(-0.55,-0.75,0.9));
      float fres = pow(1.-max(n.z,0.),2.6);
      float spc = pow(max(dot(reflect(-L,n),vec3(0,0,1)),0.),48.);
      lc += vec3(1.)*spc*0.55;
      lc += vec3(0.85,0.9,1.)*fres*0.35;
      // thin specular edge, bright top-left, bounce bottom-right
      float edge = smoothstep(0.955,0.992,r)*(1.-smoothstep(0.992,1.0,r));
      float ang = dot(dir, normalize(vec2(-0.6,-0.8)));
      lc += vec3(1.)*edge*(0.22+0.45*smoothstep(0.2,1.,ang)+0.30*smoothstep(0.5,1.,-ang));
      // inner caustic crescent at the bottom
      lc += vec3(0.7,0.8,1.)*0.07*smoothstep(0.7,0.95,r)*smoothstep(0.3,1.,-ang)*(1.-edge);
      col = mix(col, lc, inside*uLensA);
    }
  }
  }
  o = vec4(col,1.);
}`;
const FINAL = COMMON + `
in vec2 vUv; out vec4 o; uniform sampler2D uAcc; uniform float uFrame; uniform float uGrain;
void main(){
  vec2 px = vUv*uRes; px.y = uRes.y-px.y;
  vec3 col = texture(uAcc, vUv).rgb;
  // vignette
  vec2 vv = (vUv-0.5)*vec2(1.0,0.9);
  col *= 1. - 0.32*smoothstep(0.25,0.85,length(vv));
  // grain (3-4% luminance, triangular) + dither
  vec2 g = px + vec2(uFrame*37.1, uFrame*17.3);
  float n1 = hash12(g), n2 = hash12(g+71.7);
  float gr = (n1+n2-1.);
  col = pow(max(col,0.), vec3(1./1.0));
  col += gr*uGrain*(0.35+0.65*sqrt(max(dot(col,vec3(0.33)),0.)));
  col += (hash12(g*1.7+3.)-0.5)/255.;
  o = vec4(col,1.);
}`;

const P = { aur: prog_(AURORA), blur: prog_(BLUR), comp: prog_(COMPOSE), lens: prog_(LENS), fin: prog_(FINAL) };
const RT = { aur: rt(W, H), b0: rt(W / 4, H / 4), b1: rt(W / 4, H / 4), comp: rt(W, H), acc: rt(W, H) };

// ---------------------------------------------------------------- 2D UI canvases
const S = 2; // card content supersampling
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w * S; c.height = h * S; const x = c.getContext('2d'); return { c, x, w, h, tex: texFromCanvas() }; }
const CARD = [
  { name: 'B', w: 430, h: 196, r: 40 },   // voice (far)
  { name: 'A', w: 640, h: 452, r: 48 },   // chat (mid)
  { name: 'C', w: 440, h: 268, r: 42 },   // toggles (near)
];
CARD.forEach(c => c.cv = mkCanvas(c.w, c.h));
const OV = mkCanvas(W / S, H / S); OV.c.width = W; OV.c.height = H; // overlay at 1x

const F_L = '300 %spx InterL', F_R = '400 %spx InterR', F_M = '500 %spx InterM';
const font = (f, px) => f.replace('%s', px);

function rr(x, c, X, Y, w, h, r) { x.beginPath(); x.roundRect(X, Y, w, h, r); }
function riseAlpha(t, start, dur = 0.7) { const p = prog(t, start, dur); return { a: sinInOut(p), dy: 8 * (1 - sinOut(p)) }; }
function orb(x, cx, cy, r, t, alpha = 1) {
  const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
  g.addColorStop(0, `rgba(235,240,255,${alpha})`); g.addColorStop(0.35, `rgba(150,170,255,${alpha})`);
  g.addColorStop(0.75, `rgba(120,80,255,${alpha})`); g.addColorStop(1, `rgba(70,60,220,${alpha * 0.9})`);
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  x.strokeStyle = `rgba(255,255,255,${0.5 * alpha})`; x.lineWidth = 1; x.stroke();
}
function text(x, s, X, Y, f, col, ls = 0, align = 'left') { x.font = f; x.fillStyle = col; x.letterSpacing = ls + 'px'; x.textAlign = align; x.fillText(s, X, Y); }

function drawChat(cv, t) {
  const x = cv.x; x.setTransform(S, 0, 0, S, 0, 0); x.clearRect(0, 0, cv.w, cv.h);
  const P0 = 36;
  // header
  orb(x, P0 + 13, 46, 13, t);
  text(x, 'Aurae', P0 + 36, 53, font(F_M, 19), 'rgba(255,255,255,0.92)', 0.1);
  text(x, 'now', cv.w - P0, 53, font(F_R, 14), 'rgba(255,255,255,0.45)', 0.4, 'right');
  x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(P0, 84, cv.w - 2 * P0, 1);
  // user bubble
  { const { a, dy } = riseAlpha(t, CUE.bubbleUser);
    if (a > 0) { x.globalAlpha = a; const s = 'Plan a slow Sunday by the sea.'; x.font = font(F_R, 19); x.letterSpacing = '0px';
      const tw = x.measureText(s).width, bw = tw + 44, bx = cv.w - P0 - bw, by = 112 + dy;
      rr(x, 0, bx, by, bw, 50, 25); x.fillStyle = 'rgba(255,255,255,0.15)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,0.18)'; x.lineWidth = 1; x.stroke();
      text(x, s, bx + 22, by + 32, font(F_R, 19), 'rgba(255,255,255,0.94)'); x.globalAlpha = 1; } }
  // typing dots → reply
  const ty = riseAlpha(t, CUE.typing, 0.6), off = 1 - sinInOut(prog(t, CUE.reply - 0.35, 0.35));
  if (ty.a * off > 0.001) {
    x.globalAlpha = ty.a * off; orb(x, P0 + 12, 206 + ty.dy, 12, t);
    for (let i = 0; i < 3; i++) { const ph = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 0.9 - i * 0.9);
      x.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * ph})`; x.beginPath(); x.arc(P0 + 44 + i * 16, 206 + ty.dy - 3 * ph, 4, 0, 7); x.fill(); }
    x.globalAlpha = 1;
  }
  { const lines = ['Low tide is at 7:40. I’ve cleared your', 'morning and saved a table for two', 'by the water at noon.'];
    const base = 206;
    lines.forEach((s, i) => { const { a, dy } = riseAlpha(t, CUE.reply + i * 0.14, 0.8);
      if (a > 0) { x.globalAlpha = a; if (i === 0) orb(x, P0 + 12, base, 12, t);
        text(x, s, P0 + 40, base + 7 + i * 31 + dy, font(F_L, 21), 'rgba(255,255,255,0.95)', -0.1); x.globalAlpha = 1; } });
    // small chip under reply
    const { a, dy } = riseAlpha(t, CUE.reply + 0.55, 0.8);
    if (a > 0) { x.globalAlpha = a; const cx = P0 + 40, cy = base + 86 + dy;
      rr(x, 0, cx, cy, 186, 36, 18); x.fillStyle = 'rgba(255,255,255,0.08)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,0.16)'; x.stroke();
      x.fillStyle = 'rgba(140,220,255,0.95)'; x.beginPath(); x.arc(cx + 18, cy + 18, 4, 0, 7); x.fill();
      text(x, 'Sun · 12:00 · 2 guests', cx + 32, cy + 23, font(F_R, 13.5), 'rgba(255,255,255,0.78)', 0.2); x.globalAlpha = 1; }
  }
  // input pill
  { const by = cv.h - P0 - 52; rr(x, 0, P0, by, cv.w - 2 * P0, 52, 26); x.fillStyle = 'rgba(255,255,255,0.06)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,0.14)'; x.lineWidth = 1; x.stroke();
    text(x, 'Ask anything', P0 + 24, by + 32, font(F_L, 17), 'rgba(255,255,255,0.42)', 0.1);
    // mic glyph
    const mx = cv.w - P0 - 30, my = by + 26; x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 1.6; x.lineCap = 'round';
    rr(x, 0, mx - 5, my - 11, 10, 16, 5); x.stroke(); x.beginPath(); x.arc(mx, my - 2, 9, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); x.beginPath(); x.moveTo(mx, my + 7); x.lineTo(mx, my + 11); x.stroke(); }
}

const WAVE_SEED = (() => { const r = mulberry(7); return Array.from({ length: 44 }, () => [r() * 6.28, 0.6 + r() * 1.6, r()]); })();
function drawVoice(cv, t) {
  const x = cv.x; x.setTransform(S, 0, 0, S, 0, 0); x.clearRect(0, 0, cv.w, cv.h);
  const P0 = 32;
  const live = sinInOut(prog(t, CUE.wave, 0.9));
  const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 1.6);
  x.fillStyle = `rgba(120,230,255,${0.55 + 0.4 * pulse * live})`; x.beginPath(); x.arc(P0 + 5, 46, 5, 0, 7); x.fill();
  if (live > 0) { x.fillStyle = `rgba(120,230,255,${0.25 * (1 - pulse) * live})`; x.beginPath(); x.arc(P0 + 5, 46, 5 + 7 * pulse, 0, 7); x.fill(); }
  text(x, 'Listening', P0 + 20, 51, font(F_R, 15), 'rgba(255,255,255,0.72)', 0.6);
  const secs = Math.max(0, t - CUE.wave); const tc = `0:${String(Math.floor(secs)).padStart(2, '0')}`;
  text(x, tc, cv.w - P0, 51, font(F_R, 15), 'rgba(255,255,255,0.5)', 0.6, 'right');
  x.font = font(F_R, 15);
  // waveform
  const n = WAVE_SEED.length, x0 = P0, x1 = cv.w - P0, cy = 126, bw = 3.2, gap = (x1 - x0 - bw) / (n - 1);
  const grd = x.createLinearGradient(x0, 0, x1, 0); grd.addColorStop(0, 'rgba(170,140,255,0.95)'); grd.addColorStop(0.5, 'rgba(140,190,255,0.95)'); grd.addColorStop(1, 'rgba(120,235,255,0.95)');
  x.fillStyle = grd;
  for (let i = 0; i < n; i++) {
    const [ph, fr, k] = WAVE_SEED[i];
    const env = Math.sin(Math.PI * (i + 0.5) / n) ** 0.8;
    const v = 0.5 + 0.5 * Math.sin(t * fr * 2.2 + ph) * Math.sin(t * 0.9 + i * 0.35 + k * 3);
    const hgt = 4 + live * env * (6 + 44 * v);
    rr(x, 0, x0 + i * gap, cy - hgt / 2, bw, hgt, bw / 2); x.fill();
  }
}

function toggle(x, X, Y, on, t) {
  const w = 52, h = 30; rr(x, 0, X, Y, w, h, h / 2);
  x.fillStyle = 'rgba(255,255,255,0.12)'; x.fill();
  if (on > 0) { x.globalAlpha = on; const g = x.createLinearGradient(X, 0, X + w, 0); g.addColorStop(0, 'rgba(140,110,255,0.95)'); g.addColorStop(1, 'rgba(90,200,255,0.95)'); x.fillStyle = g; rr(x, 0, X, Y, w, h, h / 2); x.fill(); x.globalAlpha = 1; }
  x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 1; rr(x, 0, X, Y, w, h, h / 2); x.stroke();
  const kx = X + 15 + on * (w - 30); x.fillStyle = 'rgba(255,255,255,0.97)'; x.shadowColor = 'rgba(20,10,60,0.35)'; x.shadowBlur = 6; x.shadowOffsetY = 1.5;
  x.beginPath(); x.arc(kx, Y + h / 2, 12, 0, 7); x.fill(); x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0;
}
function drawToggles(cv, t) {
  const x = cv.x; x.setTransform(S, 0, 0, S, 0, 0); x.clearRect(0, 0, cv.w, cv.h);
  const P0 = 32;
  const rows = [['Focus', 'Silence the noise', CUE.toggle1, 0], ['Ambient light', 'Match the room', CUE.toggle2, 0], ['Remember this', 'Keep for next time', 99, 1]];
  rows.forEach((r, i) => { const y = 34 + i * 72; const { a, dy } = riseAlpha(t, CUE.cardC + 0.5 + i * 0.12, 0.8);
    x.globalAlpha = a;
    // icon well
    rr(x, 0, P0, y + dy, 40, 40, 13); x.fillStyle = 'rgba(255,255,255,0.09)'; x.fill(); x.strokeStyle = 'rgba(255,255,255,0.14)'; x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 1.5; x.beginPath();
    if (i === 0) { x.arc(P0 + 20, y + dy + 20, 7, 0, 7); x.moveTo(P0 + 20 + 2.5, y + dy + 20); x.arc(P0 + 20, y + dy + 20, 2.5, 0, 7); }
    if (i === 1) { x.arc(P0 + 20, y + dy + 20, 5, 0, 7); for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4; x.moveTo(P0 + 20 + Math.cos(an) * 8.5, y + dy + 20 + Math.sin(an) * 8.5); x.lineTo(P0 + 20 + Math.cos(an) * 11, y + dy + 20 + Math.sin(an) * 11); } }
    if (i === 2) { x.moveTo(P0 + 14, y + dy + 12); x.lineTo(P0 + 26, y + dy + 12); x.lineTo(P0 + 26, y + dy + 29); x.lineTo(P0 + 20, y + dy + 24); x.lineTo(P0 + 14, y + dy + 29); x.closePath(); }
    x.stroke();
    text(x, r[0], P0 + 56, y + dy + 18, font(F_R, 18), 'rgba(255,255,255,0.93)', 0);
    text(x, r[1], P0 + 56, y + dy + 38, font(F_L, 14), 'rgba(255,255,255,0.5)', 0.1);
    const on = r[3] ? 1 : sinInOut(prog(t, r[2], 0.55));
    toggle(x, cv.w - P0 - 52, y + 5 + dy, on, t);
    if (i < 2) { x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(P0 + 56, y + 57 + dy, cv.w - 2 * P0 - 56, 1); }
    x.globalAlpha = 1;
  });
}

function drawOverlay(t) {
  const x = OV.x; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
  const cx = W / 2;
  { const p = prog(t, CUE.title, 1.1); const a = sinInOut(p), dy = 8 * (1 - sinOut(p));
    if (a > 0) { x.globalAlpha = a; text(x, 'Aurae', cx, 790 + dy, '200 124px InterDXL', 'rgba(255,255,255,0.97)', 2, 'center'); x.globalAlpha = 1; } }
  { const p = prog(t, CUE.tagline, 1.0); const a = sinInOut(p), dy = 8 * (1 - sinOut(p));
    if (a > 0) { x.globalAlpha = a;
      text(x, 'Think in light', cx, 852 + dy, '300 30px InterL', 'rgba(255,255,255,0.74)', 1.2, 'center');
      x.globalAlpha = 1; } }
  { const p = prog(t, CUE.tagline + 0.22, 1.0); const a = sinInOut(p), dy = 8 * (1 - sinOut(p));
    if (a > 0) { x.globalAlpha = a * 0.62; text(x, '思考，自有光', cx + 4, 898 + dy, '300 21px "Noto Sans SC"', 'rgba(255,255,255,1)', 5, 'center'); x.globalAlpha = 1; } }
}

// ---------------------------------------------------------------- choreography (pure functions of t)
const BLOBS = [ // closed loops of 4 anchor points (Catmull-Rom → cubic bezier), period seconds, colour (linear-ish), radius
  { pts: [[560, 380], [900, 240], [760, 640], [380, 620]], per: 34, ph: 0.10, col: [0.42, 0.22, 1.10], r: 470 },  // violet
  { pts: [[1380, 300], [1560, 620], [1180, 720], [1100, 360]], per: 28, ph: 0.55, col: [0.12, 0.30, 1.15], r: 520 }, // blue
  { pts: [[1250, 820], [900, 900], [700, 760], [1150, 600]], per: 38, ph: 0.30, col: [0.05, 0.62, 0.95], r: 400 },  // cyan
  { pts: [[260, 860], [520, 980], [180, 640], [120, 900]], per: 24, ph: 0.80, col: [0.62, 0.14, 0.80], r: 430 },   // magenta-violet
  { pts: [[1700, 900], [1820, 560], [1500, 860], [1750, 1060]], per: 30, ph: 0.20, col: [0.32, 0.16, 0.95], r: 420 }, // deep indigo-violet
  { pts: [[960, 180], [1180, 120], [820, 80], [700, 200]], per: 36, ph: 0.65, col: [0.10, 0.20, 0.70], r: 360 },    // high blue haze
];
function loopPos(b, t) {
  const u = ((t / b.per + b.ph) % 1 + 1) % 1 * 4; const i = Math.floor(u), f = u - i, P = b.pts, n = 4;
  const p0 = P[(i + n - 1) % n], p1 = P[i % n], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
  const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
  return bez(p1, c1, c2, p2, f);
}
const MOTES = (() => { const r = mulberry(1234); return Array.from({ length: 48 }, () => [r() * W, r() * H, 2 + r() * 5, (r() - 0.5) * 14, -4 - r() * 10]); })();

function cam(t) { // slow push + drift → parallax
  return { x: lerp(-26, 26, sinInOut(t / 10)), y: lerp(10, -8, sinInOut(t / 10)), z: lerp(0, 140, sinInOut(t / 10)) };
}
// Card rest poses (screen-ish coordinates centred at 0,0; z>0 = farther)
const REST = [
  { x: 430, y: -210, z: 260, rx: 4, ry: -14, rz: 0.6, enter: CUE.cardB, out: [380, -260, 1100] },  // B voice
  { x: -250, y: -10, z: 0, rx: -3, ry: 11, rz: -0.4, enter: CUE.cardA, out: [-460, 40, 1000] },    // A chat
  { x: 440, y: 205, z: -140, rx: 5, ry: -10, rz: 0.4, enter: CUE.cardC, out: [420, 300, 900] },     // C toggles
];
function cardPose(i, t) {
  const R = REST[i];
  const pin = floatOut(prog(t, R.enter - (i === 1 ? 0.8 : 0), 1.9));
  const pout = sinInOut(prog(t, CUE.recede + (i === 1 ? 0.12 : i === 0 ? 0 : 0.22), 1.35));
  const idle = Math.sin(t * 0.7 + i * 2.1);
  let x = R.x, y = R.y + 7 * idle, z = R.z;
  let rx = R.rx + 1.2 * Math.sin(t * 0.5 + i), ry = R.ry + 1.5 * Math.sin(t * 0.43 + i * 1.3), rz = R.rz;
  // enter: from depth, low, more tilted
  x += (1 - pin) * (i === 1 ? -40 : 60); y += (1 - pin) * 110; z += (1 - pin) * 900; rx += (1 - pin) * -16; ry += (1 - pin) * (i === 1 ? 14 : -14);
  // recede: drift outward and back into the light
  x += pout * R.out[0] * 0.35; y += pout * R.out[1] * 0.35; z += pout * R.out[2]; ry += pout * (R.ry > 0 ? 10 : -10);
  const a = sinInOut(clamp(pin * 1.25)) * (1 - pout);
  return { x, y, z, rx: rad(rx), ry: rad(ry), rz: rad(rz), a };
}
// Lens path (screen px): enters from right, sweeps over the chat card, arcs up and lands centre.
const LK = [[5.3, 2230, 780], [6.0, 1320, 770], [6.6, 730, 585], [7.45, 640, 400], [8.3, 960, 430]];
function lensPos(t) {
  const K = LK, n = K.length; t = clamp(t, K[0][0], K[n - 1][0]);
  const tan = i => i === n - 1 ? [0, 0] : i === 0 ? [(K[1][1] - K[0][1]) / (K[1][0] - K[0][0]), (K[1][2] - K[0][2]) / (K[1][0] - K[0][0])]
    : [(K[i + 1][1] - K[i - 1][1]) / (K[i + 1][0] - K[i - 1][0]), (K[i + 1][2] - K[i - 1][2]) / (K[i + 1][0] - K[i - 1][0])];
  let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++;
  const h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, m0 = tan(i), m1 = tan(i + 1);
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
  return [h00 * K[i][1] + h10 * h * m0[0] + h01 * K[i + 1][1] + h11 * h * m1[0], h00 * K[i][2] + h10 * h * m0[1] + h01 * K[i + 1][2] + h11 * h * m1[1]];
}
function lensState(t) {
  const t0 = CUE.lensIn, t1 = CUE.lensLand;
  const pos = lensPos(t);
  // settle: damped follow-through on radius after landing
  const tl = t - t1;
  let R = 172;
  if (tl > 0) R *= 1 + 0.035 * Math.exp(-tl * 3.2) * Math.sin(tl * 6.0);
  R *= 1 + 0.012 * Math.sin(t * 1.9); // breathing
  const a = sinInOut(prog(t, t0, 0.5));
  return { x: pos[0], y: pos[1], R, a };
}
function lensAt(t) { const s = lensState(t), s2 = lensState(t - 1 / 30); return { ...s, vx: (s.x - s2.x) * 30, vy: (s.y - s2.y) * 30 }; }

// ---------------------------------------------------------------- render
function draw(t, frameIdx) {
  const c = cam(t);
  // aurora
  gl.useProgram(P.aur.p); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.aur.f); gl.viewport(0, 0, W, H);
  const U = P.aur.u;
  gl.uniform2f(U.uRes, W, H); gl.uniform1f(U.uT, t); gl.uniform2f(U.uCam, c.x, c.y);
  const bl = [], bc = [], br = [];
  BLOBS.forEach((b, i) => { const p = loopPos(b, t); bl.push(p[0], p[1]); bc.push(...b.col); br.push(b.r * (1 + 0.06 * Math.sin(t * 0.6 + i))); });
  gl.uniform2fv(U.uBlob, bl); gl.uniform3fv(U.uBlobCol, bc); gl.uniform1fv(U.uBlobR, br);
  gl.uniform1f(U.uBloom, lerp(0.62, 1.0, sinOut(prog(t, -0.2, 1.6))) * (1 + 0.10 * Math.exp(-Math.pow((t - CUE.hero) / 0.9, 2))));
  const L = lensState(t);
  gl.uniform2f(U.uCore, 960, 430); gl.uniform1f(U.uCoreI, 0.55 * sinInOut(prog(t, CUE.recede + 0.3, 1.9)));
  const mo = []; MOTES.forEach(m => mo.push(m[0] + m[3] * t, m[1] + m[4] * t, m[2]));
  gl.uniform3fv(U.uMote, mo);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // blur
  gl.useProgram(P.blur.p);
  gl.uniform2f(P.blur.u.uRes, W / 4, H / 4);
  const pass = (src, dst, dx, dy) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(P.blur.u.uTex, 0); gl.uniform2f(P.blur.u.uDir, dx, dy); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  pass(RT.aur, RT.b0, 1.6 / (W / 4), 0); pass(RT.b0, RT.b1, 0, 1.6 / (H / 4));
  pass(RT.b1, RT.b0, 1.6 / (W / 4), 0); pass(RT.b0, RT.b1, 0, 1.6 / (H / 4));
  // UI canvases
  drawVoice(CARD[0].cv, t); drawChat(CARD[1].cv, t); drawToggles(CARD[2].cv, t); drawOverlay(t);
  CARD.forEach(cd => upload(cd.cv.tex, cd.cv.c)); upload(OV.tex, OV.c);
  // compose
  gl.useProgram(P.comp.p); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.comp.f); gl.viewport(0, 0, W, H);
  const C = P.comp.u; gl.uniform2f(C.uRes, W, H);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.aur.t); gl.uniform1i(C.uAur, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, RT.b1.t); gl.uniform1i(C.uBlur, 1);
  for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(gl.TEXTURE_2D, CARD[i].cv.tex); }
  gl.uniform1iv(C.uCardTex, [2, 3, 4]);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, OV.tex); gl.uniform1i(C.uOverlay, 5);
  const cc = [], cm = [], cs = [], ca = [], crad = [];
  for (let i = 0; i < 3; i++) { const p = cardPose(i, t); cc.push(p.x, p.y, p.z); cm.push(...rotMat(p.rx, p.ry, p.rz)); cs.push(CARD[i].w, CARD[i].h); ca.push(p.a); crad.push(CARD[i].r); }
  gl.uniform3fv(C.uCardC, cc); gl.uniformMatrix3fv(C.uCardR, false, cm); gl.uniform2fv(C.uCardS, cs); gl.uniform1fv(C.uCardA, ca); gl.uniform1fv(C.uCardRad, crad);
  gl.uniform3f(C.uCamPos, c.x, c.y, -FOCAL + c.z); gl.uniform1f(C.uFocal, FOCAL);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // lens, motion-blurred by sub-frame accumulation (shutter 180°) — the only fast mover
  const L0 = lensAt(t), spd = Math.hypot(L0.vx, L0.vy);
  const N = spd > 60 ? 7 : 1;
  gl.useProgram(P.lens.p); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.acc.f); gl.viewport(0, 0, W, H);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE); gl.blendColor(0, 0, 0, 1 / N);
  const Lu = P.lens.u;
  gl.uniform2f(Lu.uRes, W, H); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.comp.t); gl.uniform1i(Lu.uScene, 0);
  for (let k = 0; k < N; k++) {
    const ts = N > 1 ? t + ((k + 0.5) / N - 0.5) * 0.5 / 30 : t;
    const ls = lensAt(ts);
    gl.uniform2f(Lu.uLensC, ls.x, ls.y); gl.uniform1f(Lu.uLensR, ls.R); gl.uniform1f(Lu.uLensA, ls.a); gl.uniform2f(Lu.uLensV, ls.vx, ls.vy);
    gl.uniform1f(Lu.uMag, 1.38 + 0.07 * Math.exp(-Math.pow((ts - CUE.hero) / 0.7, 2)));
    gl.uniform1f(Lu.uDisp, 0.055);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.disable(gl.BLEND);
  gl.useProgram(P.fin.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
  gl.uniform2f(P.fin.u.uRes, W, H); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.acc.t); gl.uniform1i(P.fin.u.uAcc, 0);
  gl.uniform1f(P.fin.u.uFrame, frameIdx); gl.uniform1f(P.fin.u.uGrain, 0.040);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.finish();
}

window.ready = (async () => {
  await Promise.all(['300 20px InterL', '400 20px InterR', '500 20px InterM', '200 100px InterDXL', '300 20px "Noto Sans SC"'].map(f => document.fonts.load(f, f.includes('Noto') ? '思考，自有光' : 'Aa')));
  await document.fonts.ready;
  return true;
})();
window.renderAt = async (frame) => { await window.ready; draw(frame / 30, frame); return true; };
window.lensAt = lensAt;
