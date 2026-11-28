/* The 3D world of the film. Every 2D design in layouts.js is placed in space here:
   the file is a wall facing the camera, the crowd lies on the ground, towers, stairs and buildings stand
   on the ground with the people a chart leaves out spread on the ground in front of them.
   World axes: x to the right, y down (the ground is the plane y = GROUND), z away from the first camera. */

import { STYLE } from './layouts.js';

export const GROUND = 1100;
export const K = 3;                               // world units per 2D stage pixel, for scenes on the ground
export const CROWD = { cx: 960, cz: 3600, r: 760 * K };
export const WALL_Z = 3600;                       // towers, stairs and buildings stand on this line

/* The film's palette: on the page a person is ink; in the world a person is a small light. */
export function filmStyles(t) {
  const col = new Float32Array(64), shp = new Float32Array(64);
  const set = (id, hex, alpha, r, ring = 0, halo = 0, line = 0) => {
    const c = d3.color(hex);
    col.set([c.r / 255, c.g / 255, c.b / 255, alpha], id * 4);
    shp.set([r, ring, halo, line], id * 4);
  };
  set(STYLE.HIDDEN, t.light, 0, .01);
  set(STYLE.INK, t.light, .8, 1.5, 0, .2);
  set(STYLE.LINE, t.ink, .62, 1, 0, 0, 1);
  set(STYLE.NA, t.na, .75, 1.5);
  set(STYLE.DIM, t.light, .1, 1.5);
  set(STYLE.YOU, t.you, 1, 3.2, 0, .9);
  set(STYLE.DARK, t.dark, .8, .55);
  set(STYLE.LIT, t.lit, 1, .55, 0, .6);
  set(STYLE.WARM, t.warm, 1, .55, 0, .7);
  set(STYLE.NIGHT_NA, t.nightNa, .6, .45);
  set(STYLE.YOU_NIGHT, t.you, 1, 4.2, 0, .9);
  return { col, shp };
}

/* 2D -> 3D placements. Each returns [x, y, z]. */
export const place = {
  file: (x, y) => [x, y, 0],
  // the crowd ellipse becomes a circle on the ground, turned so that `front` (an angle) faces the camera
  crowd(x, y, turn) {
    const dx = (x - 960) / 760, dz = (y - 590) / 310;
    const c = Math.cos(turn), s = Math.sin(turn);
    return [CROWD.cx + (dx * c - dz * s) * CROWD.r, GROUND, CROWD.cz + (dx * s + dz * c) * CROWD.r];
  },
  // a chart drawn above `base` stands on the ground; anything below it lies on the ground in front
  standing(x, y, base, depthScale = 4) {
    if (y <= base + 4) return [960 + (x - 960) * K, GROUND - (base - y) * K, WALL_Z];
    return [960 + (x - 960) * K, GROUND, WALL_Z - 160 - (y - base) * K * depthScale];
  }
};

/* Turn every 2D layout into a 3D one: P = [x, y, z, delay] per dot, S = style per dot. */
export function toWorld(L2, kind, opts = {}) {
  const n = L2.length / 4, P = new Float32Array(n * 4), S = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = L2[i * 4], y = L2[i * 4 + 1];
    let p;
    if (kind === 'file') p = place.file(x, y);
    else if (kind === 'crowd') p = place.crowd(x, y, opts.turn || 0);
    else p = place.standing(x, y, opts.base, opts.depthScale);
    P[i * 4] = p[0]; P[i * 4 + 1] = p[1]; P[i * 4 + 2] = p[2]; P[i * 4 + 3] = L2[i * 4 + 3];
    S[i] = L2[i * 4 + 2];
  }
  return { P, S };
}

/** The turn that brings the dot at 2D (x, y) of the crowd to the front-centre, nearest the camera. */
export function frontTurn(x, y) {
  const dx = (x - 960) / 760, dz = (y - 590) / 310;
  return Math.atan2(-1, 0) - Math.atan2(dz, dx);
}
