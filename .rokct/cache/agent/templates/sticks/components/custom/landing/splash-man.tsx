/*
 * Copyright (c) 2026 ROKCT INTELLIGENCE (PTY) LTD
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, version 3.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

// The v2 man who walks in and pushes v1 off, in the opening: how he is drawn from the side and turning to face us, and
// how he moves, up to where the web page's scene rests. Ported from the app's opening (opening_moves.dart and
// opening_man.dart, project files sticks-splash): the same joints, footfalls and timing. Lengths are his own units, x to
// the right, y down, ground at 807; UNIT turns them into the scene's. Times are seconds on the app's clock.

import type { ReactNode } from "react";

import { all, at, CURLY_FRONT, curlLines, curlyBack, dot, FACE_MAN, FACE_MAN_SHADE, INK, LIMB, line, mouth, path, r1, ROUND, shape, spline, type Point } from "./stick-v2";
import { LOOKS } from "./sticks-art";

const WHITE = "#FFFFFF", SHADE = "#E3E3E3", MID = "#A6A6A6", SEAM = "#7C7C7C", TROUSERS = "#3B3F47", TROUSERS_SHADE = "#2C2F35";
const SHIRT = LOOKS.pusher.clothes, SHIRT_SHADE = LOOKS.pusher.shade;

/** One of his units in the scene's. */
export const UNIT = (185 / 280 / 3) * 1.18;
const SY = 185 / 280;

// ---- curves -------------------------------------------------------------

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const seg = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const ease = (u: number) => u * u * (3 - 2 * u);
const bump = (T: number, a: number, b: number, c: number) => ease(seg(T, a, b)) * (1 - ease(seg(T, b, c)));
const rad = (a: number) => (a * Math.PI) / 180;

/** A curve through the points that never overshoots. */
function keys(...ps: Point[]) {
  const n = ps.length;
  const d = ps.slice(1).map((p, i) => (p[1] - ps[i][1]) / (p[0] - ps[i][0]));
  const m = ps.map((_, i) => (i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  m[0] = 0;
  return (x: number) => {
    if (x <= ps[0][0]) return ps[0][1];
    if (x >= ps[n - 1][0]) return ps[n - 1][1];
    let i = 0;
    while (i < n - 2 && ps[i + 1][0] <= x) i++;
    const h = ps[i + 1][0] - ps[i][0], u = (x - ps[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ps[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * ps[i + 1][1] + (u3 - u2) * h * m[i + 1];
  };
}

function rot([px, py]: Point, a: number, [ox, oy]: Point = [0, 0]): Point {
  const c = Math.cos(rad(a)), s = Math.sin(rad(a)), x = px - ox, y = py - oy;
  return [ox + x * c - y * s, oy + x * s + y * c];
}
/** From o, `l` away in direction a: 0 up, 90 to the right. */
const polar = (o: Point, a: number, l: number): Point => [o[0] + Math.sin(rad(a)) * l, o[1] - Math.cos(rad(a)) * l];
const frame = (o: Point, a: number) => (q: Point): Point => { const r = rot(q, a); return [o[0] + r[0], o[1] + r[1]]; };
const mid = (p: Point, q: Point, t: number): Point => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
const wayOf = (p: Point, q: Point) => (Math.atan2(q[0] - p[0], -(q[1] - p[1])) * 180) / Math.PI;

/** The joint between two bones, bent towards `pole`, and the end as far as they reach. */
function joint(s: Point, w: Point, l1: number, l2: number, pole: Point): [Point, Point] {
  const dx = w[0] - s[0], dy = w[1] - s[1], d = Math.hypot(dx, dy) || 1e-6;
  const r = Math.min(d, (l1 + l2) * 0.998), ux = dx / d, uy = dy / d;
  const a = (l1 * l1 - l2 * l2 + r * r) / (2 * r), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const k = -uy * pole[0] + ux * pole[1] < 0 ? -1 : 1;
  return [[s[0] + ux * a - uy * k * h, s[1] + uy * a + ux * k * h], [s[0] + ux * r, s[1] + uy * r]];
}

// ---- drawing ------------------------------------------------------------

type Wide = readonly [number, number, number];

/** The outline of a limb that gets thinner and thicker along its points. */
function tube(q: readonly Wide[]) {
  const pts: Wide[] = [];
  for (let i = 0; i < q.length - 1; i++) {
    const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], e = q[Math.min(q.length - 1, i + 2)];
    for (let j = 0; j < 7; j++) {
      const t = j / 7;
      const f = (m: 0 | 1 | 2) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - e[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + e[m]) * t ** 3);
      pts.push([f(0), f(1), f(2)]);
    }
  }
  pts.push(q[q.length - 1]);
  const left: string[] = [], right: string[] = [];
  pts.forEach(([x, y, w], i) => {
    const [x0, y0] = pts[Math.max(0, i - 1)], [x1, y1] = pts[Math.min(pts.length - 1, i + 1)];
    const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
    left.push(`${r1(x + nx * w)} ${r1(y + ny * w)}`);
    right.push(`${r1(x - nx * w)} ${r1(y - ny * w)}`);
  });
  return `M${[...left, ...right.reverse()].join(" L")} Z`;
}
/** One outline round several parts: the ink first and wider, then the inside. */
const union = (parts: string[], width: number, fill: string) => all(...parts.map((p) => path(p, INK, INK, 2 * width)), ...parts.map((p) => path(p, fill)));
const poly = (q: Point[]) => `M${q.map(([x, y]) => `${r1(x)} ${r1(y)}`).join(" L")}`;
const wide = (p: Point, w: number): Wide => [p[0], p[1], w];

const UPPER = 118, FORE = 108;
/** A hanging arm is as long as on the cards; one that pushes reaches all the way. */
const HANGING = 0.87;
type HandKind = "relax" | "press";
/** Three fingers and the thumb, about the way of the hand, as on the cards. */
const FINGERS: Record<HandKind, (flip: number) => Point[]> = {
  press: () => [[-27, 35], [-2.7, 41], [21.6, 38], [72, 26]],
  relax: (flip) => [[-18, 32], [0, 35], [18, 32], [-58 * flip, 25]],
};

/** One soft curve from shoulder to hand, as on the cards; the bent arm only says to which side it bends, and how much. */
function curve(sh: Point, el: Point, wr: Point, most: number) {
  const dx = wr[0] - sh[0], dy = wr[1] - sh[1], d = Math.hypot(dx, dy) || 1e-6, nx = -dy / d, ny = dx / d;
  const out = (el[0] - sh[0]) * nx + (el[1] - sh[1]) * ny;
  const b = most * Math.tanh((out * 0.6) / most) + 7 * Math.tanh(out / 5) * Math.min(1, most / 20);
  const c: Point = [(sh[0] + wr[0]) / 2 + nx * b * 2, (sh[1] + wr[1]) / 2 + ny * b * 2];
  const along = (i: 0 | 1, t: number) => (1 - t) ** 2 * sh[i] + 2 * t * (1 - t) * c[i] + t * t * wr[i];
  return (t: number): Point => [along(0, t), along(1, t)];
}

function arm(sh: Point, el: Point, wr: Point, kind: HandKind, way: number, flip: number, shaded: boolean, most = 30) {
  const on = curve(sh, el, wr, most), long = Math.max(1, Math.hypot(wr[0] - sh[0], wr[1] - sh[1]));
  const colour = shaded ? SHIRT_SHADE : SHIRT;
  const sleeve = tube([[-10, 7], [0, 12.5], [16, 15], [38, 15.3], [74, 14.6]].map(([l, w]) => wide(on(Math.min(0.6, l / long)), w)));
  return all(
    line(spline([0.16, 0.3, 0.45, 0.6, 0.75, 0.88, 1].map(on)), LIMB),
    dot(wr[0], wr[1], 12.5),
    line(FINGERS[kind](flip).map(([b, l]) => poly([wr, polar(wr, way + b, l)])).join(" "), 7.2),
    path(sleeve, colour, INK, 13),
    path(sleeve, colour),
  );
}

const leg = (h: Point, k: Point, a: Point, u: number, v: number, own: number) => {
  const p = mid(h, k, u), q = mid(k, a, v), rest = (1 - own) / 2;
  return [mid(h, k, 0.5), p, [k[0] * own + (p[0] + q[0]) * rest, k[1] * own + (p[1] + q[1]) * rest] as Point, q];
};
/** A leg and its foot from the side. */
const sideLeg = (h: Point, k: Point, a: Point, tilt: number) => all(
  line(spline([...leg(h, k, a, 0.9, 0.1, 0.76), mid(k, a, 0.6), a]), LIMB),
  at(a[0], a[1], tilt, 1, shape("M0 -2 L34 1 Q47 10 31 15 L-5 12 Z", INK, 8)),
);
/** The same while he faces us; `way` is where the foot points. */
function frontLeg(h: Point, k: Point, ankle: Point, tilt: number, way: number) {
  const e = rot([0, 20], tilt * way), a: Point = [ankle[0] + e[0], ankle[1] + e[1]];
  return all(
    line(spline([...leg(h, k, a, 0.88, 0.12, 0.7), a]), LIMB),
    <g transform={`translate(${r1(ankle[0])} ${r1(ankle[1])}) scale(${way.toFixed(3)} 1) rotate(${r1(tilt)})`}>{shape("M0 18 L34 21 Q47 30 31 35 L-5 32 Z", INK, 8)}</g>,
  );
}
const shorts = (h: Point, k: Point, a: number, b: number, end = 0.86) =>
  tube([wide(h, a), wide(mid(h, k, end * 0.52), lerp(a, b, 0.6)), wide(mid(h, k, end), b)]);

// ---- his head from the side ---------------------------------------------

type Mood = "focus" | "glad";

function sideHead(mood: Mood, shut: boolean) {
  const jaw = mood === "glad" ? 5 : 0;
  const [bx, turn] = mood === "glad" ? [-7, -4] : [1, 2];
  const eye = "M-11 5 Q-5 -7 6 -7 Q12 -6 13 -2 Q12 8 9 13 Q-4 15 -11 5 Z";
  return all(
    curlyBack(3, 0.19, 0.91, 66),
    shape(`M-52 -40 Q0 -66 56 -52 Q66 -36 67 -18 Q68 -8 66 0 Q70 8 80 20 Q85 28 74 32 Q68 34 68 38 Q74 43 71 ${50 + jaw * 0.3} Q73 ${58 + jaw} 67 ${63 + jaw} Q66 ${68 + jaw} 64 ${76 + jaw} Q56 ${88 + jaw} 36 ${86 + jaw} Q4 ${82 + jaw * 0.6} -14 60 Q-24 46 -30 30 Q-54 10 -52 -40 Z`, WHITE, 7.5),
    path(`M-24 38 Q-10 62 16 74 Q34 81 52 ${80 + jaw} Q44 ${87 + jaw} 34 ${86 + jaw} Q4 ${82 + jaw * 0.6} -14 60 Q-22 48 -24 38 Z`, SHADE),
    path("M-47 30 Q-72 2 -63 -42 Q-46 -88 2 -90 Q38 -90 56 -62 Q64 -52 65 -40 Q48 -52 30 -48 Q8 -44 -2 -38 L-8 -18 Q-6 -2 -10 12 L-22 12 Q-26 22 -29 31 Q-38 39 -47 30 Z", INK, INK, 3),
    line(curlLines([[-34, -62], [-14, -72], [8, -64], [28, -72], [44, -58], [-46, -44], [-2, -84], [-34, -36], [-52, -20], [-40, -10], [-48, 6], [-40, 20], [18, -54], [-14, -48]]).join(" "), 2.6, SEAM),
    at(-14, 6, 0, 1, shape("M4 -10 Q-16 -18 -19 2 Q-20 20 -8 28 Q2 32 5 22 Z", WHITE, 6), line("M-2 -1 Q-12 -4 -11 8 Q-10 14 -5 16", 2.8, MID)),
    <g transform={`translate(44 ${bx}) rotate(${turn} 0 -20)`}>{path("M-16 -20 Q2 -31 17 -24 Q19 -19 16 -17 Q2 -23.5 -14 -13.5 Q-19 -15 -16 -20 Z", INK, INK, 1.4)}</g>,
    at(45, 1, 0, 1, mood === "glad" ? line("M-14 6 Q0 -9 13 5", 4.4) : shut ? line("M-13 5 Q0 12 13 5", 4.2) : all(
      <clipPath id="sx-man-eye"><path d={eye} /></clipPath>,
      path(eye, WHITE),
      <g clipPath="url(#sx-man-eye)">
        <g transform="translate(6 3.4) scale(.78 1.05)">{dot(0, 0, 9.4)}</g>
        {dot(8, -0.5, 2.9, WHITE)}
      </g>,
      line("M-13 5 Q-6 -8 6 -8 Q12 -7 15 -3", 4),
      line("M-7 13 Q1 16 8 13", 2, SEAM),
    )),
    line("M66 32 Q60 31 61 25", 2.6, MID),
    mood === "focus"
      ? all(line("M71 50 Q60 55 50 46", 4.2), line("M47 43 Q46 47 49 49", 2.6))
      : all(path("M72 45 Q58 48 45 42 Q46 66 69 67 Q74 58 72 45 Z", INK, INK, 3.4), path("M70 48 Q58 51 49 47 Q51 55 70 55 Z", WHITE)),
  );
}

// ---- and from the front, turning ----------------------------------------

/** The same path with two sets of numbers, `t` of the way from one to the other. */
function blend(a: string, b: string, t: number) {
  const to = b.match(/-?\d*\.?\d+/g) ?? [];
  let i = 0;
  return a.replace(/-?\d*\.?\d+/g, (n) => String(r1(lerp(Number(n), Number(to[i++]), t))));
}

function frontHead(turned: number, mood: Mood, lookX: number) {
  const t = turned * 0.62;
  const fx = (x: number) => x * (1 - 0.16 * t) + 25 * t;
  const ear = (s: 1 | -1) => (
    <g transform={`translate(${r1(lerp(s * 70, s < 0 ? -40 : 52, t))} 0) scale(${(s * lerp(1, s < 0 ? 1.15 : 0.6, t)).toFixed(3)} 1)`}>
      {shape("M0 -2 Q16 -10 16 8 Q14 26 -1 29 Z", WHITE, 6)}
      {line("M5 6 Q10 6 6 16", 2.6, MID)}
    </g>
  );
  const eye = "M-14 7 Q-9 -6 2 -6 Q13 -5 15 5 Q9 14 0 14 Q-10 13.5 -14 7 Z";
  return all(
    curlyBack(0, -0.02, 1.04, 75),
    ear(1),
    t < 0.35 && ear(-1),
    shape(FACE_MAN, WHITE, 7.5),
    path(FACE_MAN_SHADE, SHADE),
    path(blend(CURLY_FRONT, "M-73 34 Q-88 -44 -52 -74 Q-26 -92 0 -92 Q28 -92 52 -72 Q76 -48 74 -14 L70 -16 Q70 -30 66 -38 L60 -43 Q14 -54 -18 -42 L-26 -34 Q-32 -10 -31 14 Z", t), INK, INK, 3),
    line(curlLines(([[-34, -60], [-16, -68], [4, -62], [22, -70], [38, -58], [-46, -50], [-4, -80], [14, -52]] as const).map(([x, y]) => [r1(x + 8 * t), y])).join(" "), 2.6, SEAM),
    t > 0.35 && line(curlLines([[-56, -22], [-60, 2], [-46, -34]]).join(" "), 2.6, SEAM),
    t > 0.35 && ear(-1),
    ...([-1, 1] as const).map((s) => {
      const x = r1(fx(s * 30)), k = (1 - (s > 0 ? 0.22 * t : 0)).toFixed(3), clip = `sx-man-${s < 0 ? "l" : "r"}`;
      return all(
        <g transform={`translate(${x} ${mood === "glad" ? -7 : 2}) scale(${k} 1)`}>
          {path(`M${s * -17} -22 Q0 -31 ${s * 19} -22 Q${s * 21} -17 ${s * 17} -16 Q0 -23.5 ${s * -15} -14 Q${s * -20} -16 ${s * -17} -22 Z`, INK, INK, 1.4)}
        </g>,
        <g transform={`translate(${x} 0) scale(${k} 1)`}>
          {mood === "glad" ? line("M-15 6 Q0 -9 15 6", 4.4) : (
            <g transform={s < 0 ? "scale(-1 1)" : undefined}>
              <clipPath id={clip}><path d={eye} /></clipPath>
              {path(eye, WHITE)}
              <g clipPath={`url(#${clip})`}>{dot(1.5 * s + lookX, 3.6, 10)}{dot(5 * s + lookX, 0, 3.2, WHITE)}{dot(-2.4 + lookX, 7, 1.6, WHITE)}</g>
              {line("M-15 6 Q-9 -7 2 -7 Q13 -6 17 4", 4)}
              {line("M-9 14 Q0 17 10 13", 2, SEAM)}
            </g>
          )}
        </g>,
      );
    }),
    at(fx(0) + 9 * t, 0, 0, 1,
      line(`M-12 34 Q-16 28 -10 25${t < 0.5 ? " M12 34 Q16 28 10 25" : ""}`, 2.6, MID),
      line(t < 0.5 ? "M-8 34 Q0 39 8 34" : "M-7 34 Q4 40 11 31 Q13 27 8 22", 3.6)),
    <g transform={`translate(${r1(fx(0) + 4 * t)} 0) scale(${(1 - 0.1 * t).toFixed(3)} 1)`}>
      {mood === "focus" ? mouth("focus") : all(
        path("M-27 44 Q0 51 27 44 Q24 73 0 73 Q-24 73 -27 44 Z", INK, INK, 3.4),
        path("M-23 47.5 Q0 54 23 47.5 Q21 55 14 57.5 Q0 60.5 -14 57.5 Q-21 55 -23 47.5 Z", WHITE),
        line("M-31 42 Q-29 45 -27 45 M31 42 Q29 45 27 45", 2.8),
      )}
    </g>,
  );
}

function frontShirt(y: number) {
  const b = (from: string, to: string) => blend(from, to, y);
  const body = b("M254 288 Q232 294 214 306 Q214 350 222 382 Q230 420 234 466 Q300 478 366 466 Q370 420 378 382 Q386 346 386 304 Q372 294 348 287 Q326 306 301 322 Q276 306 254 288 Z",
    "M260 286 Q236 292 221 308 Q218 350 225 383 Q233 422 236 466 Q300 478 364 466 Q369 422 376 382 Q382 346 378 308 Q366 295 346 288 Q338 304 324 319 Q290 306 260 286 Z");
  return all(
    union([b("M279 214 L279 268 Q278 284 252 294 L300 344 L350 292 Q324 284 322 268 L322 212 Z", "M282 214 L280 268 Q280 284 262 294 L322 336 L350 292 Q328 284 326 268 L328 212 Z")], 6.5, WHITE),
    path(b("M279 246 Q302 276 322 244 L322 262 Q302 288 279 264 Z", "M282 240 Q306 270 326 244 L326 262 Q308 286 281 258 Z"), SHADE),
    path(body, SHIRT),
    path(b("M346 330 Q352 400 344 470 L366 466 Q370 420 378 382 Q384 360 388 338 Q366 336 346 330 Z", "M350 330 Q355 400 346 469 L364 466 Q369 422 376 382 Q381 360 380 336 Q364 335 350 330 Z"), SHIRT_SHADE),
    line(body, 7.5),
    line(b("M301 326 Q301 400 301 468", "M328 322 Q346 396 336 468"), 3.4),
    ...[352, 382, 412, 442].map((k) => {
      const f = (k - 326) / 142;
      return dot(lerp(309, 328 * (1 - f) ** 2 + 2 * f * (1 - f) * 346 + f * f * 336 + 7, y), k, 3, WHITE, INK, 2.2);
    }),
    line(b("M240 462 Q246 446 256 438 M356 462 Q352 448 344 440", "M254 462 Q262 444 276 436 M262 440 Q270 428 282 424"), 3.2),
    shape(b("M259 290 Q272 306 301 322 L280 344 Q256 324 249 296 Z", "M268 280 Q292 304 328 318 L302 342 Q268 322 258 290 Z"), SHIRT, 6),
    shape(b("M343 289 Q329 306 301 322 L322 344 Q346 322 353 295 Z", "M344 283 Q340 302 328 318 L344 336 Q358 316 354 292 Z"), SHIRT, 6),
    shape(b("M233 462 Q300 476 367 462 L368 480 Q300 494 232 480 Z", "M235 462 Q300 476 365 462 L366 480 Q300 494 234 480 Z"), INK, 4),
    shape(b("M289 468 L313 468 L313 488 L289 488 Z", "M328 467 L344 466 L345 485 L329 487 Z"), WHITE, 4.4),
  );
}

// ---- where she is, so his hand stays on her back ------------------------

/** A second on the app's clock as a point of its loop: six slow seconds, then twenty to a round. */
export const pointOf = (T: number) => (T < 6 ? (0.11 * T) / 6 : 0.11 + (T - 6) / 20);

/** What the scene says of the Stick he pushes: where its box starts, and how far the push has gone, at a point of the loop. */
export type Pushed = (t: number) => { x: number; push: number };

function herBack(her: Pushed, T: number, dy = 0): Point {
  const { x, push } = her(pointOf(T));
  const r = rot([0.59 * 75, (150 + dy) * SY], (-0.06 * push * 180) / Math.PI, [59, 185]);
  return [(x + r[0]) / UNIT, 807 - (185 * (267 / 280) - r[1]) / UNIT];
}

// ---- how he moves -------------------------------------------------------

const GO = 6, LET_GO = 9.3, TURN = 9.98, TURNED = 10.2, HANDS_UP = 5.3, SPEED = 390, STEP = 0.55;

/** One footfall: when it lands, where the ankle is, when it lifts, how high the toe is at the heel's strike. */
type Fall = [number, number, number, number];
interface Moves { her: Pushed; hip: (T: number) => number; right: Fall[]; left: Fall[]; pushed: (T: number) => number }

function moves(her: Pushed): Moves {
  const pushX = (T: number) => herBack(her, T)[0] - 178 + 18 * bump(T, 8.55, 9.02, 9.3);
  const x6 = pushX(GO), x92 = pushX(9.2), run = SPEED * (GO - HANDS_UP);
  const leave = keys([9, pushX(9)], [9.2, x92], [9.5, x92 + 64], [9.8, x92 + 116], [10.05, 1292], [10.3, 1304]);
  const hip = (T: number) => {
    if (T < HANDS_UP) return x6 - run / 2 - SPEED * (HANDS_UP - T);
    if (T < GO) return x6 - (run / 2) * (1 - (T - HANDS_UP) / (GO - HANDS_UP)) ** 2;
    return T < 9.2 ? pushX(T) : leave(T);
  };
  const right: Fall[] = [], left: Fall[] = [];
  const falls = (f: Fall[], t: number, x: number, swing: number, toe = 0) => {
    if (f.length) f[f.length - 1][2] = t - swing;
    f.push([t, x, 1e9, toe]);
  };
  const start = 5.56 - STEP * 5, SW = 0.43, AHEAD = 98;
  right.push([-9, hip(start - STEP) + AHEAD, start + STEP - SW, 0]);
  left.push([-9, hip(start) + AHEAD, start + 2 * STEP - SW, 0]);
  for (let i = 1; i < 5; i++) falls(i % 2 ? right : left, start + i * STEP, hip(start + i * STEP) + AHEAD, SW, 20);
  falls(right, 5.56, hip(5.56) + 78, SW, 14);
  falls(left, 6, x6 + 34, 0.36, 5);
  const when = (x: number) => {
    let a = 6, b = 9.02;
    for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (pushX(m) < x) a = m; else b = m; }
    return a;
  };
  for (const [f, on, ahead, swing] of [[right, 66, 64, 0.44], [left, 215, 84, 0.43], [right, 385, 88, 0.42]] as [Fall[], number, number, number][]) {
    const t = when(x6 + on);
    falls(f, t, pushX(t) + ahead, swing, 8 + ahead * 0.12);
  }
  falls(left, 9.5, hip(9.5) + 78, 0.5, 12);
  falls(right, 9.98, 1290, 0.36, 4);
  falls(left, 10.2, 1384, 0.2);
  falls(right, 10.42, 1226, 0.2);
  const b0 = herBack(her, GO)[0];
  return { her, hip, right, left, pushed: (T) => Math.max(0, herBack(her, Math.min(T, 9.2))[0] - b0) / 140 };
}

const PITCH = keys([-1e-3, 62], [0.08, 66], [0.28, 46], [0.46, 20], [0.62, 2], [0.76, -9], [0.9, -18], [1.001, -20]); // a real foot's tilt while it swings
const CLEAR = keys([-1e-3, 0], [0.2, 14], [0.5, 7], [0.74, 10], [0.9, 6], [1.001, 0]); // and how far it clears the ground

/** Where a foot is: x, lift, tilt. */
function footAt(F: Fall[], T: number): [number, number, number] {
  for (let i = 0; i < F.length; i++) {
    const [a, x, b, toe] = F[i];
    if (T > b) continue;
    if (T >= a || i === 0) {
      // On the floor: down from the heel, flat, then up over the toes.
      const rise = b < 1e8 ? Math.min(0.3, 0.48 * (b - a)) : 0;
      let tilt = 0;
      if (rise && T > b - rise && i + 1 < F.length) tilt = 62 * Math.min(1, Math.abs(F[i + 1][1] - x) / 300) ** 0.7 * ((T - b + rise) / rise) ** 2.5;
      if (toe && T < a + 0.09) tilt = -toe * (1 - (T - a) / 0.09) ** 1.3;
      return [x, 0, tilt];
    }
    const p = F[i - 1], u = (T - p[2]) / (a - p[2]), far = Math.min(1, Math.abs(x - p[1]) / 300) ** 0.7;
    const v = u ** 0.93, s = v - (Math.sin(2 * Math.PI * v) / (2 * Math.PI)) * 0.8, tilt = PITCH(u);
    return [lerp(p[1], x, s), CLEAR(u) * lerp(1.5, 1, far), tilt > 0 ? tilt * far : (tilt * toe) / 20];
  }
  return [F[F.length - 1][1], 0, 0];
}

const SHIN = 135.5, ANKLE = 19;
/** Where the ankle is when the foot rolls over the toe's tip, or stands on its heel; x is where it is when flat. */
function ankleAt(x: number, lift: number, tilt: number): Point {
  const c: Point = tilt > 0 ? [43, ANKLE] : [-6, ANKLE];
  const r = rot([-c[0], -c[1]], tilt);
  return [x + c[0] + r[0], 807 - lift + r[1]];
}

const BEND = keys([0, 4], [5.2, 4], [5.9, 4], [8.6, 3], [9.05, 10], [9.3, 4], [9.6, 3], [10.1, 1], [12.4, 0]);
const LEAN = keys([0, 3], [5.4, 3], [5.9, 2], [6.6, 3], [8.6, 3], [9, 0], [9.27, 8], [9.6, 3], [9.8, 2], [10, 0], [12.5, 0]);
const HIPS = keys([0, 3], [5.9, 2], [6.6, 3], [8.6, 3], [9, 1], [9.27, 4], [9.6, 2], [10, 0], [12.8, 3]);
// While he pushes her he looks at her (Ray 2026-12-26: "First push just need head to look at stick being pushed").
const NECK = keys([0, 5], [5, 5], [5.55, 12], [8.3, 11], [8.95, 0], [9.27, 12], [9.6, 9], [10, 8], [14.2, 8]);
const HEAD = keys([0, 0], [5, 0], [5.55, 20], [6.2, 23], [9, 22], [9.3, 18], [9.6, 6], [10, 0], [12.6, 0]);
const moodAt = (T: number): Mood => (T >= 9.25 ? "glad" : "focus");
const blinks = (T: number) => [4.1, 7.3].some((a) => a < T && T < a + 0.1);

let made: Moves | null = null;

/** The man at T, in the scene's units with the ground at `ground`. */
export function SplashMan({ T, her, ground }: { T: number; her: Pushed; ground: number }) {
  if (made?.her !== her) made = moves(her);
  const m = made, x = m.hip(T);
  const turn = T < TURN ? 1 : 1 - seg(T, TURN, TURNED); // 1 is his side, 0 faces us
  // On a wide screen the page beside the scene is empty, so he comes in out of nothing before he steps on the ground.
  const seen = seg(x * UNIT, -95, -45);
  return (
    <g opacity={seen < 1 ? seen.toFixed(2) : undefined} transform={`translate(${(x * UNIT).toFixed(2)} ${ground}) scale(${UNIT.toFixed(6)}) translate(0 -807)`} {...ROUND}>
      {turn > 0.62 ? fromTheSide(T, x, m) : fromTheFront(T, x, m, (turn / 0.62) * 0.85)}
    </g>
  );
}

/** How high the hips are at T: highest over a straight standing leg, lowest when the heel in front lands. */
function hipsAt(T: number, x: number, m: Moves) {
  const h0 = 290.5 - BEND(T);
  const over = (at: number) => {
    let h = h0;
    for (const F of [m.right, m.left]) {
      const [fx, lift, tilt] = footAt(F, at), dx = fx - m.hip(at);
      if ((lift <= 0.01 && tilt <= 1) || (dx > 40 && lift < 14)) {
        const a = ankleAt(dx, lift, Math.min(0, tilt));
        h = Math.min(h, 807 - a[1] + Math.sqrt(Math.max(100, 269 ** 2 - (Math.abs(a[0]) + 6) ** 2)));
      }
    }
    return h;
  };
  const h = [-0.075, -0.05, -0.025, 0, 0.025, 0.05, 0.075].reduce((sum, d) => sum + over(T - 0.035 + d), 0) / 7;
  // No higher than the leg in front reaches, on the ground or on its way there.
  let front = h0;
  for (const F of [m.right, m.left]) {
    const [fx, lift, tilt] = footAt(F, T), a = ankleAt(fx - x, lift, tilt);
    if (a[0] > 0) front = Math.min(front, 807 - a[1] + Math.sqrt(Math.max(100, 269 ** 2 - Math.min(a[0] + 6, 268) ** 2)));
  }
  return Math.min(h, front + 2);
}

function fromTheSide(T: number, x: number, m: Moves): ReactNode {
  const h = hipsAt(T, x, m), e = T > 6 && T < 9.2 ? Math.sin(2 * Math.PI * m.pushed(T)) : 0;
  const hips = HIPS(T), lean = LEAN(T) + e * 0.8, neck = NECK(T), head = HEAD(T) + e * 1.2, mood = moodAt(T);
  // The arms swing against the legs, a touch late.
  const walking = T < 0 ? 0 : 1 - ease(seg(T, 5.17, 5.72)), stride = T < 10 ? Math.max(walking, 1 - ease(seg(T, 9.55, 9.95))) : 0;
  const swing = (F: Fall[], late: number) => Math.max(-1, Math.min(1, ((footAt(F, T - late)[0] - m.hip(T - late)) * stride) / 118));
  const hang = (F: Fall[]) => {
    const s = swing(F, 0.05), lag = swing(F, 0.13);
    const up = 179 - (s > 0 ? 25 : 20) * s, fo = up - 12 - (lag > 0 ? 9 : 5) * lag;
    return [up, fo, fo + 4 - (lag - s) * 34];
  };
  let near = hang(m.left), kind: HandKind = "relax", flip = -1, reach = HANGING;
  let shNear = 9 * swing(m.left, 0.04);
  const shFar = 9 * swing(m.right, 0.04), hipNear = -0.9 * shNear, hipFar = -0.9 * shFar;

  const H: Point = [0, 807 - h], waist = polar(H, hips, 54), P = frame(H, hips), B = frame(waist, lean);
  const shoulder = (s: number, y: number) => B([s + y, -143 + Math.abs(s) * 0.12]);
  // One hand on her back walks her out; the other arm keeps swinging, so his hands never meet.
  if (T > 4.9 && T < 10) {
    const b = herBack(m.her, Math.min(T, LET_GO), -8);
    let to: Point = [b[0] - x - 8, b[1] + 8];
    if (T > LET_GO) {
      const k = ease(seg(T, LET_GO, LET_GO + 0.22)); // the arm stays out where she was, then drops
      to = [lerp(to[0] + x - m.hip(LET_GO), 232, k), lerp(to[1], 420, k)];
    }
    const u = T < 9 ? ease(seg(T, 4.96, 5.34)) : 1 - ease(seg(T, 9.62, 9.98));
    shNear = lerp(shNear, 9, u) + 10 * bump(T, 9.05, 9.28, 9.6) - 10 * bump(T, 8.6, 9.02, 9.2);
    if (u > 0) {
      reach = lerp(HANGING, 1, u);
      const sh = shoulder(shNear, 3), [el, wr] = joint(sh, to, UPPER, FORE, [-0.3, 1]);
      const push = [wayOf(sh, el), wayOf(el, wr), 6];
      near = near.map((a, i) => a + ((((push[i] - a + 180) % 360) + 360) % 360 - 180) * u);
      if (u > 0.5) { kind = "press"; flip = 1; }
    }
  }
  const armOf = (sh: Point, [a, b, way]: number[], k: HandKind, f: number, long: number, shaded: boolean) => {
    const el = polar(sh, a, UPPER * long);
    return arm(sh, el, polar(el, b, FORE * long), k, way, f, shaded);
  };
  const legOf = (F: Fall[], dx: number) => {
    const [fx, lift, tilt] = footAt(F, T), hip = P([dx, 0]);
    let roll = tilt, a = ankleAt(fx - x, lift, roll);
    // The heel comes up only as far as a straight leg asks.
    for (let i = 0; i < 80 && !(Math.hypot(a[0] - hip[0], a[1] - hip[1]) <= 2 * SHIN - 1 || roll > 75 || fx - x > 20); i++) a = ankleAt(fx - x, lift, ++roll);
    const [k, end] = joint(hip, a, SHIN, SHIN, [1, -0.15]);
    return { hip, k, end, roll };
  };
  const n = legOf(m.right, -3 + hipNear), f = legOf(m.left, 5 + hipFar);
  const lo = frame(waist, (hips + lean) / 2);
  const nk = B([4, -180]), top = polar(nk, neck, 38), hc = polar(top, head, 78);
  const body = spline([B([26, -176]), B([44, -146]), B([53, -106]), lo([50, -60]), lo([43, -20]), P([41, -54]), P([0, -51]), P([-42, -54]), lo([-43, -26]), lo([-47, -64]), B([-53, -108]), B([-48, -148]), B([-28, -176]), B([0, -168])], true);
  const fold = [lo([-14, -8]), lo([-26, -24]), lo([-40, -30])];
  return all(
    armOf(shoulder(shFar, 7), hang(m.right), "relax", -1, HANGING, true),
    sideLeg(f.hip, f.k, f.end, f.roll),
    union([shorts(f.hip, f.k, 39, 35, 0.8)], 7, TROUSERS_SHADE),
    sideLeg(n.hip, n.k, n.end, n.roll),
    union([shorts(n.hip, n.k, 39, 35, 0.8), spline(([[-42, -58], [0, -60], [41, -58], [43, -26], [38, 6], [20, 28], [-14, 30], [-38, 16], [-48, -8], [-47, -32]] as Point[]).map(P), true)], 7, TROUSERS),
    line(poly([P([12, -40]), P([2, -12])]), 3.2),
    // Neck, then shirt: its lower half follows the hips a little, its upper half the chest.
    union([tube([wide(B([-2, -158]), 25), wide(nk, 23), wide(polar(nk, neck, 30), 23), wide(polar(top, head * 1.15, 30), 21)])], 6.5, WHITE),
    path(body, SHIRT),
    path(spline([B([26, -140]), B([49, -128]), B([51, -104]), lo([48, -60]), lo([41, -18]), P([39, -56]), P([18, -55]), lo([26, -24]), lo([31, -64]), B([32, -104])], true), SHIRT_SHADE),
    line(body, 7.5),
    line(`M${r1(fold[0][0])} ${r1(fold[0][1])} Q${r1(fold[1][0])} ${r1(fold[1][1])} ${r1(fold[2][0])} ${r1(fold[2][1])}`, 3.2),
    shape(`${poly(([[-31, -170], [-24, -188], [10, -184], [36, -172], [44, -150], [22, -152], [4, -166]] as Point[]).map(B))} Z`, SHIRT, 6),
    shape(`${poly(([[-44, -58], [-10, -54], [20, -54], [43, -58], [44, -40], [20, -36], [-10, -36], [-46, -40]] as Point[]).map(P))} Z`, INK, 4),
    shape(`${poly(([[37, -58], [47, -59], [48, -39], [37, -38]] as Point[]).map(P))} Z`, WHITE, 4),
    at(hc[0], hc[1], head, 1.1, sideHead(mood, blinks(T))),
    armOf(shoulder(shNear, 3), near, kind, flip, reach, false),
  );
}

function fromTheFront(T: number, x: number, m: Moves, y: number): ReactNode {
  const mood = moodAt(T), laugh = bump(T, 10.2, 10.5, 12.3) * 2.4 * Math.sin(2 * Math.PI * T * 2.1);
  const look = Math.max(0, ease(seg(T, 10.95, 11.2)) * (1 - ease(seg(T, 11.75, 12)))); // a glance after the one he pushed
  const hy = 288 - hipsAt(T, x, m) + Math.abs(laugh) * 0.8, lean = LEAN(T) * y, tilt = laugh * 0.5;
  const H: Point = [0, 520 + hy], bend = lean * 0.55, waist = polar(H, bend, 54), yaw = Math.min(0.85, y), turned = Math.max(y, look);
  const B = (q: Point): Point => { const r = rot([q[0] - 300, q[1] - 466], lean); return [r[0] + waist[0], r[1] + waist[1]]; };
  const P = frame(H, bend);
  const legOf = (F: Fall[], s: -1 | 1) => {
    const [fx, lift, t] = footAt(F, T), ball = fx - x + 42 * y - 4 * (1 - y);
    const way = s > 0 ? 1 : (y > 0.35 ? 1 : -1) * lerp(0.62, 1, ease(y)), side = way >= 0 ? 1 : -1;
    const hip = P([lerp(s * 34, s * 20, yaw), 0]);
    let roll = Math.max(0, t) * 0.6;
    const ankle = (): Point => { const r = rot([-42, -38], roll); return [ball + side * r[0], 807 - lift + r[1]]; };
    let a = ankle();
    for (let i = 0; i < 80 && !(Math.hypot(a[0] - hip[0], a[1] - hip[1]) <= 253 || roll >= 80); i++) { roll++; a = ankle(); }
    let [k, end] = joint(hip, a, 127, 127, [lerp(s * 0.25, 1, yaw), -0.1]);
    // Facing us, his knees point at us and his legs stay nearly straight.
    if (yaw < 0.6) k = mid(k, [(hip[0] + end[0]) / 2 + s * 3, (hip[1] + end[1]) / 2], Math.min(1, (0.6 - yaw) / 0.45));
    return { hip, k, end, roll, way };
  };
  const n = legOf(m.right, -1), f = legOf(m.left, 1);
  const w = lerp(66, 64, yaw), front = yaw < 0.5, sy = 466 + hy - 146, sway = 1.5 * Math.sin(T * 1.9);
  const pelvis = spline(([[-w, -56], [0, -58], [w, -56], [w + 4, -24], [w + 4 - 22 * yaw, 6], [w - 10 - 26 * yaw, 30], [0, 34], [-w + 10, 30], [-w - 4, 6], [-w - 4, -24]] as Point[]).map(P), true);
  const armOf = (from: Point, to: Point, pole: Point, way: number, flip: number, shaded: boolean) => {
    const sh = B(from), [el, wr] = joint(sh, to, UPPER, FORE, pole);
    return arm(sh, el, wr, "relax", way, flip, shaded, lerp(11, 30, yaw));
  };
  const far = armOf([lerp(389, 346, yaw), lerp(319, 326, yaw)], [lerp(100, 34, y) - sway, lerp(178, 194, y) + sy + laugh], [lerp(1, -1, y), 0.1], lerp(174, 166, y), -1, !front);
  const near = armOf([lerp(211, 264, yaw), lerp(319, 326, yaw)], [lerp(-100, -4, y) + sway, lerp(178, 194, y) + sy + laugh], [-1, 0.1], lerp(186, 170, y), y > 0.5 ? -1 : 1, false);
  const nk = B([301 + lerp(0, 14, yaw), 232]), way = tilt + lean * 0.06;
  const crease = P([1, -36]), end = P([0, 34]), hemL = P([-14, 34]), hemR = P([18, 36]);
  return all(
    !front && far,
    frontLeg(f.hip, f.k, f.end, f.roll, f.way),
    !front && union([shorts(f.hip, f.k, 38, 34)], 7, TROUSERS_SHADE),
    frontLeg(n.hip, n.k, n.end, n.roll, n.way),
    union([...(front ? [shorts(f.hip, f.k, 38, 34)] : []), shorts(n.hip, n.k, 38, 34), pelvis], 7, TROUSERS),
    front
      ? all(line(poly([crease, end]), 3.6), line(`M${r1(hemL[0])} ${r1(hemL[1])} q-10 6 -20 6 M${r1(hemR[0])} ${r1(hemR[1])} q10 8 20 8`, 3.2))
      : all(line(`M${r1(n.hip[0] + 14)} ${r1(n.hip[1] + 8)} q14 2 24 -8`, 3.2), line(poly([P([-14, -34]), P([-30, -8])]), 3.2)),
    <g transform={`translate(${r1(waist[0])} ${r1(waist[1])}) rotate(${r1(lean)}) translate(-300 -466)`}>{frontShirt(yaw)}</g>,
    at(nk[0] + Math.sin(rad(way)) * 88, nk[1] - Math.cos(rad(way)) * 80, tilt, 1.1, frontHead(turned, mood, 4 * look)),
    front && far,
    near,
  );
}
