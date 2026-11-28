/* The people: one instanced quad per 2025 respondent (and one for the reader), drawn as a lantern of light,
   or as a printed row of the file. Each layout is a pair of float textures: P = (x, y, z, delay) with y up,
   S = style (+ a fractional parameter). A frame blends every person from layout A to layout B along an arc.
   Per-person facts sit in a meta texture (role, years, country, flags), so the "people like you" filter and
   the hovered person are done on the GPU, and the page can pick a person under the pointer. */
import * as THREE from 'three';

export const TEX_W = 512;

const VS = `
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uPA, uPB, uSA, uSB, uMeta;
uniform int uW, uHover, uYou, uFollow;
uniform float uK, uSpread, uArc, uLift, uViewH, uMinPx, uMaxPx, uTime, uLineH, uLineMax, uFogD;
uniform vec2 uRS;
uniform vec4 uCol[16];
uniform vec4 uShp[16];          // radius (world), ring, halo, file-row flag
uniform vec4 uFilter;           // role, band, country, on (-9 = any)
out vec2 vQ; flat out vec4 vShape; out vec4 vColor; flat out float vSoft;
float hash(int n) { uint x = uint(n); x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return float(x) / 4294967295.; }
float ease(float t) { return t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.; }
int bandOf(float y) { return y < .5 ? -1 : y <= 5. ? 0 : y <= 10. ? 1 : y <= 15. ? 2 : y <= 20. ? 3 : y <= 30. ? 4 : y <= 40. ? 5 : y <= 50. ? 6 : 7; }
void main() {
  int i = gl_InstanceID;
  ivec2 tc = ivec2(i % uW, i / uW);
  vec4 A = texelFetch(uPA, tc, 0), B = texelFetch(uPB, tc, 0), M = texelFetch(uMeta, tc, 0);
  float sAf = texelFetch(uSA, tc, 0).x, sBf = texelFetch(uSB, tc, 0).x;
  int sa = int(sAf), sb = int(sBf);
  float k = clamp((uK - B.w * uSpread) / max(1e-4, 1. - uSpread), 0., 1.), e = ease(k);
  vec3 d = B.xyz - A.xyz;
  vec3 side = normalize(cross(d + vec3(1e-3), vec3(0., 1., 0.)));
  vec3 c = (A.xyz + B.xyz) * .5 + side * length(d) * (hash(i) - .5) * uArc + vec3(0., 1., 0.) * length(d) * uLift * (.4 + hash(i + 77));
  vec3 w = mix(mix(A.xyz, c, e), mix(c, B.xyz, e), e);
  // lanterns breathe a little
  w.y += sin(uTime * (.6 + hash(i + 5)) + hash(i + 9) * 6.28) * 1.6 * step(.5, 1. - uShp[sb].w);

  vec4 col = mix(uCol[sa], uCol[sb], e);
  vec4 shA = uShp[sa], shB = uShp[sb];
  bool line = mix(shA.w, shB.w, e) > .5;
  float rw = mix(shA.w > .5 ? uLineH * .5 : shA.x * (fract(sAf) > 0. ? fract(sAf) * 4. : 1.) * uRS.x,
                 shB.w > .5 ? uLineH * .5 : shB.x * (fract(sBf) > 0. ? fract(sBf) * 4. : 1.) * uRS.y, e);
  float aw = mix(shA.w > .5 ? max(0., fract(sAf) * uLineMax * .5 - uLineH * .5) : 0., shB.w > .5 ? max(0., fract(sBf) * uLineMax * .5 - uLineH * .5) : 0., e);
  float halo = mix(shA.z, shB.z, e);

  // people like you: everyone else dims
  if (uFilter.w > .5 && i != uYou) {
    // -9 = any value; a band of -1 is a blank WorkExp
    bool ok = (uFilter.x < -5. || abs(M.x - uFilter.x) < .5) && (uFilter.y < -5. || bandOf(M.y) == int(uFilter.y)) && (uFilter.z < -5. || abs(M.z - uFilter.z) < .5);
    if (ok) { col.rgb = mix(col.rgb, vec3(1., .93, .7), .25); halo += .5; rw *= 1.35; } else col.a *= .12;
  }
  if (sb != 5) col.a *= .55 + .45 * hash(i + 911);
  if (i == uFollow && !line) { rw = max(rw, 4.) * 2.2; halo += 1.; col.rgb = mix(col.rgb, vec3(.72, .96, .82), .6); col.a = max(col.a, .95); }
  if (i == uHover) { rw *= 3.; halo += 1.; col.rgb = mix(col.rgb, vec3(1.), .4); col.a = 1.; }

  vec4 mv = viewMatrix * vec4(w, 1.);
  float depth = -mv.z;
  if (depth < 1. || col.a < .003) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float pxPerUnit = projectionMatrix[1][1] * uViewH * .5 / depth;
  float px = rw * 2. * pxPerUnit;
  if (!line) {
    if (px < uMinPx) { col.a *= px * px / (uMinPx * uMinPx); rw *= uMinPx / px; }
    else if (px > uMaxPx) rw *= uMaxPx / px;
  }
  col.a *= exp(-depth * uFogD);
  float ext = rw * (1. + halo * 2.5);
  vQ = position.xy * 2. * vec2(aw + ext, ext);
  mv.xy += vQ;
  gl_Position = projectionMatrix * mv;
  vShape = vec4(aw, rw, line ? 1. : 0., halo);
  vSoft = 1.2 / pxPerUnit;
  vColor = col;
}`;

const FS = `
precision highp float;
in vec2 vQ; flat in vec4 vShape; in vec4 vColor; flat in float vSoft;
out vec4 o;
void main() {
  float a = vShape.x, r = vShape.y, halo = vShape.w;
  vec2 q = vec2(max(abs(vQ.x) - a, 0.), vQ.y);
  float dist = length(q) - r;
  float fill = 1. - smoothstep(-vSoft, vSoft * .6, dist);
  float glow = halo > 0. ? halo * exp(-pow(max(dist, 0.) / (r * 1.4 + 1e-3), 2.)) * .55 : 0.;
  float cov = fill * vColor.a;
  o = vec4(vColor.rgb * (cov + glow * vColor.a), cov);
  if (o.r + o.g + o.b + o.a < .003) discard;
}`;

export function makeCrowd(count) {
  const rows = Math.ceil(count / TEX_W);
  const tex = (data, rgba) => {
    const full = new Float32Array(TEX_W * rows * (rgba ? 4 : 1));
    full.set(data);
    const t = new THREE.DataTexture(full, TEX_W, rows, rgba ? THREE.RGBAFormat : THREE.RedFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    return t;
  };
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, -.5, .5, 0, .5, .5, 0], 3));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  geo.instanceCount = count;
  const uniforms = {
    uPA: { value: null }, uPB: { value: null }, uSA: { value: null }, uSB: { value: null }, uMeta: { value: null },
    uW: { value: TEX_W }, uHover: { value: -1 }, uYou: { value: count - 1 }, uFollow: { value: -1 },
    uK: { value: 1 }, uSpread: { value: .5 }, uArc: { value: .2 }, uLift: { value: 0 },
    uViewH: { value: 1080 }, uMinPx: { value: 1.8 }, uMaxPx: { value: 9 }, uTime: { value: 0 },
    uLineH: { value: .42 }, uLineMax: { value: 36 }, uFogD: { value: 0 }, uRS: { value: new THREE.Vector2(1, 1) },
    uCol: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
    uShp: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
    uFilter: { value: new THREE.Vector4(-9, -9, -9, 0) }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: VS, fragmentShader: FS, glslVersion: THREE.GLSL3, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  const layouts = new Map();
  return {
    mesh, uniforms,
    layout(name, L) {
      const old = layouts.get(name);
      if (old) { old.P.dispose(); old.S.dispose(); }
      layouts.set(name, { P: tex(L.P, true), S: tex(L.S, false), raw: L });
    },
    meta(data) { uniforms.uMeta.value = tex(data, true); },
    styles(col, shp) { for (let i = 0; i < 16; i++) { uniforms.uCol.value[i].fromArray(col, i * 4); uniforms.uShp.value[i].fromArray(shp, i * 4); } },
    set(f) {
      const A = layouts.get(f.a), B = layouts.get(f.b);
      uniforms.uPA.value = A.P; uniforms.uSA.value = A.S; uniforms.uPB.value = B.P; uniforms.uSB.value = B.S;
      uniforms.uK.value = f.k; uniforms.uSpread.value = f.spread ?? .5; uniforms.uArc.value = f.arc ?? .2;
      uniforms.uLift.value = f.lift ?? 0; uniforms.uRS.value.set(...(f.rs || [1, 1]));
      uniforms.uFogD.value = f.fogD ?? 0;
      geo.instanceCount = f.n ?? count;
    },
    raw: name => layouts.get(name).raw
  };
}

/** The arc path of the shader, in JS, for the few people the page labels or picks. */
function hash(i) { let x = i >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x846ca68b) >>> 0; x ^= x >>> 16; return x / 4294967295; }
export function personAt(A, B, i, k, spread = .5, arc = .2, lift = 0) {
  const j = i * 4;
  const kk = Math.min(1, Math.max(0, (k - B[j + 3] * spread) / Math.max(1e-4, 1 - spread)));
  const e = kk < .5 ? 4 * kk * kk * kk : 1 - Math.pow(-2 * kk + 2, 3) / 2;
  const d = [B[j] - A[j], B[j + 1] - A[j + 1], B[j + 2] - A[j + 2]];
  const dd = [d[0] + 1e-3, d[1] + 1e-3, d[2] + 1e-3];
  let sx = -dd[2], sz = dd[0];                             // cross(d, up) with up = (0, 1, 0)
  const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl;
  const len = Math.hypot(...d), h = hash(i) - .5, up = len * lift * (.4 + hash(i + 77));
  const c = [(A[j] + B[j]) / 2 + sx * len * h * arc, (A[j + 1] + B[j + 1]) / 2 + up, (A[j + 2] + B[j + 2]) / 2 + sz * len * h * arc];
  const l = (p, q) => p + (q - p) * e;
  return [0, 1, 2].map(x => l(l(A[j + x], c[x], e), l(c[x], B[j + x], e)));
}
