/* Dots: one WebGL2 program draws every person as an instanced quad.

   Each layout is a float texture with one texel per dot: (x, y, style, delay).
     x, y   position in world units (the camera maps world to the 1920 x 1080 stage)
     style  integer part = style id (see STYLE in layouts.js); fractional part = a parameter
            (for the "line" style: the length of a file row, as a fraction of LINE_MAX)
     delay  0..1, when this dot starts moving during a transition into this layout
   A frame shows a transition from layout A to layout B at progress k (0..1). Every dot follows a
   short curve from its A position to its B position and blends from its A style to its B style.

   Shapes are capsules: a segment of half-length `a` with radius `r` (a = 0 is a disc). A file row
   is a long thin capsule; a person is a disc. Blending the two turns a row into a person. A ring is a
   capsule with a hollow centre. Night styles add a soft halo, drawn additively. */

const VS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uA, uB;
uniform int uW;                 // texture width
uniform float uK, uSpread, uArc;
uniform vec3 uCam;              // world centre x, y, zoom
uniform vec4 uFit;              // stage px -> clip: sx, sy, ox, oy
uniform float uDev;             // device px per stage px
uniform vec4 uCol[16];          // style colour (rgb, alpha)
uniform vec4 uShp[16];          // style: radius (stage px), ring width (0 = filled), halo, world-scaled
uniform float uLineH;           // world height of a file row capsule
uniform float uLineMax;         // world length of the longest file row
uniform vec2 uSpot;             // x: spotlight country code (0 = everyone), y: dim alpha
uniform sampler2D uMeta;        // per-dot (country code, marked, -, -)
out vec2 vP;                    // fragment position relative to the centre, stage px
flat out vec4 vShape;           // a, r, ring width, halo
out vec4 vColor;

float hash(int n) {                 // integer hash, so dotAt() below can repeat it exactly
  uint x = uint(n);
  x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16;
  return float(x) / 4294967295.;
}
float ease(float t) { return t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.; }

void main() {
  int i = gl_InstanceID;
  ivec2 tc = ivec2(i % uW, i / uW);
  vec4 A = texelFetch(uA, tc, 0), B = texelFetch(uB, tc, 0);
  vec4 M = texelFetch(uMeta, tc, 0);
  int sa = int(A.z), sb = int(B.z);
  float k = clamp((uK - B.w * uSpread) / max(1e-4, 1. - uSpread), 0., 1.);
  float e = ease(k);

  // curved path: control point pushed sideways by a per-dot amount
  vec2 d = B.xy - A.xy;
  vec2 n = vec2(-d.y, d.x);
  vec2 c = (A.xy + B.xy) * .5 + n * (hash(i) - .5) * uArc;
  vec2 w = mix(mix(A.xy, c, e), mix(c, B.xy, e), e);

  vec4 col = mix(uCol[sa], uCol[sb], e);
  vec4 sA = uShp[sa], sB = uShp[sb];
  // capsule geometry in stage px; world-scaled styles (file rows) follow the camera zoom
  float aA = sA.w > .5 ? max(0., fract(A.z) * uLineMax * .5 - uLineH * .5) * uCam.z : 0.;
  float aB = sB.w > .5 ? max(0., fract(B.z) * uLineMax * .5 - uLineH * .5) * uCam.z : 0.;
  // other styles: the fractional part scales the radius (x4; 0 = style radius as is)
  float rA = sA.w > .5 ? uLineH * .5 * uCam.z : sA.x * (fract(A.z) > 0. ? fract(A.z) * 4. : 1.);
  float rB = sB.w > .5 ? uLineH * .5 * uCam.z : sB.x * (fract(B.z) > 0. ? fract(B.z) * 4. : 1.);
  float a = mix(aA, aB, e), r = mix(rA, rB, e);
  float ring = mix(sA.y, sB.y, e), halo = mix(sA.z, sB.z, e);

  // country spotlight dims everyone outside the chosen country
  if (uSpot.x > .5 && abs(M.x - uSpot.x) > .5) col.a *= uSpot.y;

  // dots smaller than one device pixel fade instead of shimmering
  float minR = .55 / uDev;
  if (r < minR) { col.a *= (r * r) / (minR * minR); r = minR; }
  if (col.a < .002) { gl_Position = vec4(2., 2., 2., 1.); return; }

  vec2 stage = (w - uCam.xy) * uCam.z + vec2(960., 540.);
  float ext = r * (1. + halo * 3.) + 1. / uDev;
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.;
  vP = corner * vec2(a + ext, ext);
  vec2 p = stage + vP;
  gl_Position = vec4(p.x * uFit.x + uFit.z, p.y * uFit.y + uFit.w, 0., 1.);
  vShape = vec4(a, r, ring, halo);
  vColor = col;
}`;

const FS = `#version 300 es
precision highp float;
uniform float uDev;
in vec2 vP;
flat in vec4 vShape;
in vec4 vColor;
out vec4 o;
void main() {
  float a = vShape.x, r = vShape.y, ring = vShape.z, halo = vShape.w;
  vec2 q = vec2(max(abs(vP.x) - a, 0.), vP.y);
  float dist = length(q) - r;              // signed distance to the capsule edge, stage px
  float aa = .75 / uDev;
  float fill = 1. - smoothstep(-aa, aa, dist);
  if (ring > 0.) fill *= smoothstep(-aa, aa, dist + ring);
  float glow = halo > 0. ? halo * exp(-pow(max(dist, 0.) / (r * 1.6), 2.)) * .55 : 0.;
  float cov = fill * vColor.a;
  // premultiplied: the core covers what is behind it, the halo only adds light
  o = vec4(vColor.rgb * (cov + glow * vColor.a), cov);
  if (o.r + o.g + o.b + o.a < .002) discard;
}`;

export const TEX_W = 512;

export function createDots(canvas, count) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
  if (!gl) throw new Error('WebGL2 is not available in this browser.');
  const prog = program(gl, VS, FS);
  const U = name => gl.getUniformLocation(prog, name);
  const loc = {};
  ['uA', 'uB', 'uMeta', 'uW', 'uK', 'uSpread', 'uArc', 'uCam', 'uFit', 'uDev', 'uCol', 'uShp', 'uLineH', 'uLineMax', 'uSpot']
    .forEach(n => { loc[n] = U(n); });
  const rows = Math.ceil(count / TEX_W);
  const vao = gl.createVertexArray();

  function makeTex(data) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const full = new Float32Array(TEX_W * rows * 4);
    full.set(data);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TEX_W, rows, 0, gl.RGBA, gl.FLOAT, full);
    return t;
  }

  const layouts = new Map();
  let meta = null;

  return {
    gl,
    /** Upload or replace a layout: Float32Array of count * 4 values. */
    layout(name, data) {
      const old = layouts.get(name);
      if (old) gl.deleteTexture(old);
      layouts.set(name, makeTex(data));
    },
    /** Per-dot values that do not depend on the layout: (country code, marked, 0, 0). */
    meta(data) { if (meta) gl.deleteTexture(meta); meta = makeTex(data); },
    has: name => layouts.has(name),
    /**
     * f: { a, b, k, spread, arc, cam: [x, y, zoom], styles: {col: Float32Array(64), shp: Float32Array(64)},
     *      lineH, lineMax, spot: [code, dimAlpha], n (instances to draw), clear: [r, g, b, a] }
     */
    draw(f) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = canvas.clientWidth, H = canvas.clientHeight;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      }
      const s = Math.min(W / 1920, H / 1080), ox = (W - 1920 * s) / 2, oy = (H - 1080 * s) / 2;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(...(f.clear || [0, 0, 0, 0]));
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, layouts.get(f.a));
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, layouts.get(f.b));
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, meta);
      gl.uniform1i(loc.uA, 0); gl.uniform1i(loc.uB, 1); gl.uniform1i(loc.uMeta, 2);
      gl.uniform1i(loc.uW, TEX_W);
      gl.uniform1f(loc.uK, f.k); gl.uniform1f(loc.uSpread, f.spread ?? .5); gl.uniform1f(loc.uArc, f.arc ?? .25);
      gl.uniform3f(loc.uCam, ...f.cam);
      gl.uniform4f(loc.uFit, 2 * s / W, -2 * s / H, 2 * ox / W - 1, 1 - 2 * oy / H);
      gl.uniform1f(loc.uDev, s * dpr);
      gl.uniform4fv(loc.uCol, f.styles.col);
      gl.uniform4fv(loc.uShp, f.styles.shp);
      gl.uniform1f(loc.uLineH, f.lineH ?? .42);
      gl.uniform1f(loc.uLineMax, f.lineMax ?? 36);
      gl.uniform2f(loc.uSpot, ...(f.spot || [0, 1]));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.n ?? count);
    }
  };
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

function hash(i) {
  let x = i >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x846ca68b) >>> 0; x ^= x >>> 16;
  return x / 4294967295;
}

/* The same path and easing as the vertex shader, for the few dots the overlay labels (you, your
   nearest respondent): returns [x, y] in world units. */
export function dotAt(A, B, i, k, spread = .5, arc = .25) {
  const j = i * 4;
  const kk = Math.min(1, Math.max(0, (k - B[j + 3] * spread) / Math.max(1e-4, 1 - spread)));
  const e = kk < .5 ? 4 * kk * kk * kk : 1 - Math.pow(-2 * kk + 2, 3) / 2;
  const dx = B[j] - A[j], dy = B[j + 1] - A[j + 1];
  const h = hash(i) - .5;
  const cx = (A[j] + B[j]) / 2 - dy * h * arc, cy = (A[j + 1] + B[j + 1]) / 2 + dx * h * arc;
  const lx = (p, q) => p + (q - p) * e;
  return [lx(lx(A[j], cx, e), lx(cx, B[j], e)), lx(lx(A[j + 1], cy, e), lx(cy, B[j + 1], e))];
}
