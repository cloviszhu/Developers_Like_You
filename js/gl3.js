/* Dots in a 3D world: one WebGL2 program, one instanced quad per person.

   Each layout is two float textures with one texel per dot:
     P: x, y, z, delay      world position (y points down; the ground is a plane of constant y)
     S: style               integer part = style id; fractional part = a parameter (file-row length,
                            or a radius scale x4 for other styles)
   A frame blends every dot from layout A to layout B at progress k (0..1) along a short arc, and from
   A's style to B's. Each layout also has a radius scale, so one 2D design can be reused at any size.

   The camera is an eye and three axes (right, down, forward). World points are projected to stage pixels
   (the 1920 x 1080 design space, principal point at its centre), then to the window with the same fit as
   the HTML overlay, so text and dots stay in register. With the eye straight in front of the plane z = 0
   at distance FOCAL, one world unit is one stage pixel: every 2D layout looks exactly as designed.

   Depth of field: a dot away from the focus depth grows into a soft disc with the same total light
   (a bokeh), and fades with distance in fog. Night styles add a halo, drawn additively. */

const VS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uPA, uPB, uSA, uSB, uMeta;
uniform int uW;
uniform float uK, uSpread, uArc, uLift;
uniform vec2 uRS;               // radius scale of layout A, B
uniform vec3 uE, uR, uU, uF;    // camera eye, right, down, forward
uniform float uFocal;           // stage px per world unit at depth 1
uniform vec4 uFit;              // stage px -> clip
uniform float uDev;             // device px per stage px
uniform vec4 uCol[16];
uniform vec4 uShp[16];          // radius (world), ring width (stage px), halo, file-row flag
uniform float uLineH, uLineMax;
uniform vec3 uDof;              // focus depth, aperture (world), max blur (stage px)
uniform vec2 uFog;              // start depth, density
uniform vec2 uSpot;             // spotlight country (0 = off), alpha outside it
uniform vec2 uLight;            // x: 0 = sizes follow the world (charts), 1 = point lights; y: reference depth
uniform vec4 uWater;            // x: 1 = draw the reflection, y: ground height, z: reflection strength, w: time (s)
out vec2 vP;
flat out vec4 vShape;           // a, r, ring, halo  (stage px)
flat out float vSoft;           // edge softness (stage px)
out vec4 vColor;

float hash(int n) {
  uint x = uint(n);
  x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16;
  return float(x) / 4294967295.;
}
float ease(float t) { return t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.; }

void main() {
  int i = gl_InstanceID;
  ivec2 tc = ivec2(i % uW, i / uW);
  vec4 A = texelFetch(uPA, tc, 0), B = texelFetch(uPB, tc, 0);
  float sAf = texelFetch(uSA, tc, 0).x, sBf = texelFetch(uSB, tc, 0).x;
  vec4 M = texelFetch(uMeta, tc, 0);
  int sa = int(sAf), sb = int(sBf);
  float k = clamp((uK - B.w * uSpread) / max(1e-4, 1. - uSpread), 0., 1.);
  float e = ease(k);

  // arc: sideways in the plane of motion, plus a lift that makes long flights rise and fall
  vec3 d = B.xyz - A.xyz;
  vec3 n = vec3(-d.y, d.x, 0.);
  vec3 c = (A.xyz + B.xyz) * .5 + n * (hash(i) - .5) * uArc - vec3(0., 1., 0.) * length(d) * uLift * (.4 + hash(i + 77));
  vec3 w = mix(mix(A.xyz, c, e), mix(c, B.xyz, e), e);
  // reflection in the wet ground: the same light mirrored below it, dimmer, blurred and rippling
  bool mirror = uWater.x > .5;
  if (mirror) w.y = 2. * uWater.y - w.y;

  vec4 col = mix(uCol[sa], uCol[sb], e);
  vec4 shA = uShp[sa], shB = uShp[sb];
  float rA = shA.w > .5 ? uLineH * .5 : shA.x * (fract(sAf) > 0. ? fract(sAf) * 4. : 1.) * uRS.x;
  float rB = shB.w > .5 ? uLineH * .5 : shB.x * (fract(sBf) > 0. ? fract(sBf) * 4. : 1.) * uRS.y;
  float aA = shA.w > .5 ? max(0., fract(sAf) * uLineMax * .5 - uLineH * .5) : 0.;
  float aB = shB.w > .5 ? max(0., fract(sBf) * uLineMax * .5 - uLineH * .5) : 0.;
  float rw = mix(rA, rB, e), aw = mix(aA, aB, e);
  float ring = mix(shA.y, shB.y, e), halo = mix(shA.z, shB.z, e);

  if (uSpot.x > .5 && abs(M.x - uSpot.x) > .5) col.a *= uSpot.y;
  // as lights, people are not all equally bright (the reader's light stays steady)
  if (sb != 5 && sb != 10) col.a *= mix(1., .5 + .5 * hash(i + 911), uLight.x);

  vec3 rel = w - uE;
  float depth = dot(rel, uF);
  if (mirror) col.a *= uWater.z;
  if (depth < 2. || col.a < .002) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float s = uFocal / depth;                               // stage px per world unit here
  vec2 sp = vec2(960., 540.) + vec2(dot(rel, uR), dot(rel, uU)) * s;
  if (mirror) sp.x += sin(depth * .013 + uWater.w * 1.4 + sp.y * .09) * (1.2 + 900. / depth);
  // a point light keeps its designed size at the reference depth and grows only as the square root nearer
  float rLight = min(rw * uFocal / uLight.y * sqrt(uLight.y / depth), 9.);
  float r = mix(rw * s, rLight, uLight.x), a = aw * s;

  // depth of field: same light spread over a larger disc
  float coc = min(uDof.z, uDof.y * uFocal * abs(1. / uDof.x - 1. / depth)) + (mirror ? 2.5 : 0.);
  float R = sqrt(r * r + coc * coc);
  col.a *= (r * r + .02) / (R * R + .02);
  // fog
  col.a *= exp(-max(depth - uFog.x, 0.) * uFog.y);
  // smaller than a device pixel: fade instead of shimmer
  float minR = .6 / uDev;
  if (R < minR) { col.a *= (R * R) / (minR * minR); R = minR; }
  if (col.a < .002) { gl_Position = vec4(2., 2., 2., 1.); return; }

  float ext = R * (1. + halo * 3.) + 1. / uDev;
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.;
  vP = corner * vec2(a + ext, ext);
  vec2 p = sp + vP;
  gl_Position = vec4(p.x * uFit.x + uFit.z, p.y * uFit.y + uFit.w, 0., 1.);
  vShape = vec4(a, R, ring, halo);
  vSoft = .75 / uDev + coc * .6;
  vColor = col;
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vP;
flat in vec4 vShape;
flat in float vSoft;
in vec4 vColor;
out vec4 o;
void main() {
  float a = vShape.x, r = vShape.y, ring = vShape.z, halo = vShape.w;
  vec2 q = vec2(max(abs(vP.x) - a, 0.), vP.y);
  float dist = length(q) - r;
  float fill = 1. - smoothstep(-vSoft, vSoft * .5, dist);
  if (ring > 0.) fill *= smoothstep(-vSoft, vSoft, dist + ring);
  float glow = halo > 0. ? halo * exp(-pow(max(dist, 0.) / (r * 1.6 + .5), 2.)) * .5 : 0.;
  float cov = fill * vColor.a;
  o = vec4(vColor.rgb * (cov + glow * vColor.a), cov);
  if (o.r + o.g + o.b + o.a < .002) discard;
}`;

/* Post-processing. The dots are drawn into a texture; its bright parts are blurred at half and quarter
   size and added back as light (bloom). Everything stays premultiplied, so added light shows over the CSS sky. */
const QV = `#version 300 es
out vec2 vUV;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUV = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const BRIGHT = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform float uTh;
in vec2 vUV; out vec4 o;
void main() { vec4 c = texture(uT, vUV); float l = max(c.r, max(c.g, c.b)); o = c * smoothstep(uTh, uTh + .3, l); }`;
const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uT; uniform vec2 uDir;
in vec2 vUV; out vec4 o;
void main() {
  vec4 c = texture(uT, vUV) * .2270270270;
  c += (texture(uT, vUV + uDir * 1.3846153846) + texture(uT, vUV - uDir * 1.3846153846)) * .3162162162;
  c += (texture(uT, vUV + uDir * 3.2307692308) + texture(uT, vUV - uDir * 3.2307692308)) * .0702702703;
  o = c;
}`;
const COMP = `#version 300 es
precision highp float;
uniform sampler2D uS, uB1, uB2; uniform vec2 uK;
in vec2 vUV; out vec4 o;
void main() {
  vec4 s = texture(uS, vUV);
  vec3 add = texture(uB1, vUV).rgb * uK.x + texture(uB2, vUV).rgb * uK.y;
  o = vec4(s.rgb + add, s.a);
}`;

export const TEX_W = 512;
export const FOCAL = 2015;        // 540 / tan(15 deg): a 30 degree vertical field of view

export function createWorld(canvas, count) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) throw new Error('WebGL2 is not available in this browser.');
  const prog = program(gl, VS, FS);
  const loc = {};
  ['uPA', 'uPB', 'uSA', 'uSB', 'uMeta', 'uW', 'uK', 'uSpread', 'uArc', 'uLift', 'uRS', 'uE', 'uR', 'uU', 'uF', 'uFocal',
    'uFit', 'uDev', 'uCol', 'uShp', 'uLineH', 'uLineMax', 'uDof', 'uFog', 'uSpot', 'uLight', 'uWater']
    .forEach(n => { loc[n] = gl.getUniformLocation(prog, n); });
  const pBright = program(gl, QV, BRIGHT), pBlur = program(gl, QV, BLUR), pComp = program(gl, QV, COMP);
  const U = (p, n) => gl.getUniformLocation(p, n);
  // render targets, rebuilt when the canvas size changes
  let targets = null;
  function target(w, h) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, fb, w, h };
  }
  function ensureTargets(w, h) {
    if (targets && targets.w === w && targets.h === h) return;
    if (targets) for (const x of targets.list) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.fb); }
    const scene = target(w, h), h1 = target(w >> 1, h >> 1), h2 = target(w >> 1, h >> 1),
      q1 = target(w >> 2, h >> 2), q2 = target(w >> 2, h >> 2);
    targets = { w, h, scene, h1, h2, q1, q2, list: [scene, h1, h2, q1, q2] };
  }
  function pass(p, dst, tex, setup) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
    gl.viewport(0, 0, dst ? dst.w : canvas.width, dst ? dst.h : canvas.height);
    gl.useProgram(p);
    tex.forEach(([t, name], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(U(p, name), i); });
    setup && setup();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const rows = Math.ceil(count / TEX_W);
  const vao = gl.createVertexArray();

  function tex(data, comps) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    const full = new Float32Array(TEX_W * rows * comps);
    full.set(data);
    if (comps === 4) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TEX_W, rows, 0, gl.RGBA, gl.FLOAT, full);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, TEX_W, rows, 0, gl.RED, gl.FLOAT, full);
    return t;
  }
  const layouts = new Map();
  let meta = null;

  return {
    gl,
    /** layout: { P: Float32Array(count*4) [x,y,z,delay], S: Float32Array(count) [style] } */
    layout(name, L) {
      const old = layouts.get(name);
      if (old) { gl.deleteTexture(old.P); gl.deleteTexture(old.S); }
      layouts.set(name, { P: tex(L.P, 4), S: tex(L.S, 1) });
    },
    meta(data) { if (meta) gl.deleteTexture(meta); meta = tex(data, 4); },
    /* f: { a, b, k, spread, arc, lift, rs: [ra, rb], cam: {e, r, u, f}, styles, dof: [focus, aperture, max],
            fog: [start, density], spot, light: [mode, reference depth], water: [ground y, strength],
            bloom: [strength, threshold], n } */
    draw(f) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = canvas.clientWidth, H = canvas.clientHeight;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      }
      const s = Math.min(W / 1920, H / 1080), ox = (W - 1920 * s) / 2, oy = (H - 1080 * s) / 2;
      ensureTargets(canvas.width, canvas.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets.scene.fb);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const A = layouts.get(f.a), B = layouts.get(f.b);
      [[A.P, 'uPA'], [B.P, 'uPB'], [A.S, 'uSA'], [B.S, 'uSB'], [meta, 'uMeta']].forEach(([t, u], i) => {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc[u], i);
      });
      gl.uniform1i(loc.uW, TEX_W);
      gl.uniform1f(loc.uK, f.k); gl.uniform1f(loc.uSpread, f.spread ?? .5);
      gl.uniform1f(loc.uArc, f.arc ?? .2); gl.uniform1f(loc.uLift, f.lift ?? 0);
      gl.uniform2f(loc.uRS, ...(f.rs || [1, 1]));
      const c = f.cam;
      gl.uniform3f(loc.uE, ...c.e); gl.uniform3f(loc.uR, ...c.r); gl.uniform3f(loc.uU, ...c.u); gl.uniform3f(loc.uF, ...c.f);
      gl.uniform1f(loc.uFocal, c.focal || FOCAL);
      gl.uniform4f(loc.uFit, 2 * s / W, -2 * s / H, 2 * ox / W - 1, 1 - 2 * oy / H);
      gl.uniform1f(loc.uDev, s * dpr);
      gl.uniform4fv(loc.uCol, f.styles.col);
      gl.uniform4fv(loc.uShp, f.styles.shp);
      gl.uniform1f(loc.uLineH, f.lineH ?? .42);
      gl.uniform1f(loc.uLineMax, f.lineMax ?? 36);
      gl.uniform3f(loc.uDof, ...(f.dof || [1e6, 0, 0]));
      gl.uniform2f(loc.uFog, ...(f.fog || [1e9, 0]));
      gl.uniform2f(loc.uSpot, ...(f.spot || [0, 1]));
      gl.uniform2f(loc.uLight, ...(f.light || [0, 2000]));
      const water = f.water || [0, 0];                     // [ground height, reflection strength]
      const now = performance.now() / 1000;
      if (water[1] > 0) {
        gl.uniform4f(loc.uWater, 1, water[0], water[1], now);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.n ?? count);
      }
      gl.uniform4f(loc.uWater, 0, water[0], 1, now);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.n ?? count);

      // bloom: bright parts, blurred at half and quarter size, added back as light
      gl.disable(gl.BLEND);
      const [bk, th] = f.bloom || [0, .5];
      const T = targets;
      if (bk > 0) {
        pass(pBright, T.h1, [[T.scene.t, 'uT']], () => gl.uniform1f(U(pBright, 'uTh'), th));
        pass(pBlur, T.h2, [[T.h1.t, 'uT']], () => gl.uniform2f(U(pBlur, 'uDir'), 1 / T.h1.w, 0));
        pass(pBlur, T.h1, [[T.h2.t, 'uT']], () => gl.uniform2f(U(pBlur, 'uDir'), 0, 1 / T.h1.h));
        pass(pBlur, T.q1, [[T.h1.t, 'uT']], () => gl.uniform2f(U(pBlur, 'uDir'), 1.5 / T.h1.w, 0));
        pass(pBlur, T.q2, [[T.q1.t, 'uT']], () => gl.uniform2f(U(pBlur, 'uDir'), 0, 1.5 / T.q1.h));
        pass(pBlur, T.q1, [[T.q2.t, 'uT']], () => gl.uniform2f(U(pBlur, 'uDir'), 2 / T.q1.w, 0));
        pass(pBlur, T.q2, [[T.q1.t, 'uT']], () => gl.uniform2f(U(pBlur, 'uDir'), 0, 2 / T.q1.h));
      }
      pass(pComp, null, [[T.scene.t, 'uS'], [T.h1.t, 'uB1'], [T.q2.t, 'uB2']],
        () => gl.uniform2f(U(pComp, 'uK'), bk * .9, bk * 1.6));
    }
  };
}

/* ---------------- camera ---------------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** A camera at eye e looking at target t, with world "down" = +y. fovDeg: vertical field of view. */
export function lookAt(e, t, fovDeg = 30, roll = 0) {
  const f = norm(sub(t, e));
  let r = norm(cross([0, 1, 0], f));
  let u = cross(f, r);
  if (roll) {
    const c = Math.cos(roll), s = Math.sin(roll);
    const r2 = [r[0] * c + u[0] * s, r[1] * c + u[1] * s, r[2] * c + u[2] * s];
    u = [u[0] * c - r[0] * s, u[1] * c - r[1] * s, u[2] * c - r[2] * s];
    r = r2;
  }
  return { e, t, f, r, u, focal: 540 / Math.tan(fovDeg * Math.PI / 360) };
}

/** The camera that shows the plane z = 0 exactly as the 2D stage (world unit = stage pixel), zoomed. */
export function stageCam(cx = 960, cy = 540, zoom = 1) {
  return lookAt([cx, cy, -FOCAL / zoom], [cx, cy, 0]);
}

/** World point -> stage pixel [x, y, depth]; null behind the camera. */
export function project(cam, p) {
  const rel = sub(p, cam.e), depth = dot(rel, cam.f);
  if (depth < 2) return null;
  const s = cam.focal / depth;
  return [960 + dot(rel, cam.r) * s, 540 + dot(rel, cam.u) * s, depth];
}

/** Blend two cameras (eye and target), keeping the field of view of the second when they differ. */
export function mixCam(a, b, k, fovA = 30, fovB = 30) {
  const lerp = (p, q) => p.map((v, i) => v + (q[i] - v) * k);
  return lookAt(lerp(a.e, b.e), lerp(a.t, b.t), fovA + (fovB - fovA) * k);
}

function hash(i) {
  let x = i >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x846ca68b) >>> 0; x ^= x >>> 16;
  return x / 4294967295;
}

/** The same path as the vertex shader, for the few dots the overlay labels. */
export function dotAt(A, B, i, k, spread = .5, arc = .2, lift = 0) {
  const j = i * 4;
  const kk = Math.min(1, Math.max(0, (k - B[j + 3] * spread) / Math.max(1e-4, 1 - spread)));
  const e = kk < .5 ? 4 * kk * kk * kk : 1 - Math.pow(-2 * kk + 2, 3) / 2;
  const d = [B[j] - A[j], B[j + 1] - A[j + 1], B[j + 2] - A[j + 2]];
  const h = hash(i) - .5, len = Math.hypot(...d), up = len * lift * (.4 + hash(i + 77));
  const c = [(A[j] + B[j]) / 2 - d[1] * h * arc, (A[j + 1] + B[j + 1]) / 2 + d[0] * h * arc - up, (A[j + 2] + B[j + 2]) / 2];
  const l = (p, q) => p + (q - p) * e;
  return [0, 1, 2].map(x => l(l(A[j + x], c[x], e), l(c[x], B[j + x], e)));
}

function program(gl, vs, fs) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}
