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

// A Stick's v2 look, ported line by line from the app's stick_v2.dart (Ray 2026-12-25 and 26: "Sticks 2.0", "The
// in-between"): a face, clothes, and thin black arms and legs with hands that grip. The sheet is 600 x 840, three times
// v1's 200 x 280, with the ground at 805, and the helpers keep the app's names, so a change there can be carried over.
// Only what the web pages draw is here. Server-safe and directive-free.

import { createElement, Fragment, type ReactNode } from "react";

export const INK = "#141414";
const WHITE = "#FFFFFF";
const SHADE = "#E3E3E3";
const MID = "#A6A6A6";
const SEAM = "#7C7C7C";

export type V2Prop = "none" | "folder" | "phone" | "laptop" | "notebook" | "clipboard" | "coffee" | "headset";
export type V2Mood = "neutral" | "happy" | "worried" | "focus" | "glad" | "surprised" | "asleep";

export interface V2Look {
  clothes: string;
  shade: string;
  dress: boolean;
  glasses?: boolean;
  hairStyle: number;
  trousers?: 0 | 1 | 2;
  prop: V2Prop;
}

export type Point = readonly [number, number];

/** Every line of a v2 drawing ends and turns round: set once, on the drawing. */
export const ROUND = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The pieces of a drawing, one over the other. */
export const all = (...parts: ReactNode[]) => createElement(Fragment, null, ...parts);

// ---- pens ---------------------------------------------------------------

export function path(d: string, fill = "none", stroke = "none", width = 0) {
  return width > 0 ? (
    <path d={d} fill={fill} stroke={stroke} strokeWidth={width} />
  ) : (
    <path d={d} fill={fill} />
  );
}
export const line = (d: string, width = 5, colour = INK) => path(d, "none", colour, width);
export const shape = (d: string, fill = WHITE, width = 8, stroke = INK) => path(d, fill, stroke, width);
export function dot(x: number, y: number, r: number, fill = INK, stroke?: string, width?: number) {
  return <circle cx={r1(x)} cy={r1(y)} r={r1(r)} fill={fill} stroke={stroke} strokeWidth={width} />;
}
export const at = (x: number, y: number, deg: number, scale: number | string, ...parts: ReactNode[]) => (
  <g transform={`translate(${r1(x)} ${r1(y)})${deg ? ` rotate(${r1(deg)})` : ""}${scale === 1 ? "" : ` scale(${scale})`}`}>{all(...parts)}</g>
);
export const r1 = (n: number) => Math.round(n * 10) / 10;

/** A smooth curve through the points. */
export function spline(q: readonly Point[], closed = false) {
  const n = q.length;
  const p = (k: number) => (closed ? q[(k + n) % n] : q[Math.max(0, Math.min(n - 1, k))]);
  let d = `M${r1(q[0][0])} ${r1(q[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = p(i - 1), b = p(i), c = p(i + 1), e = p(i + 2);
    d += ` C${r1(b[0] + (c[0] - a[0]) / 6)} ${r1(b[1] + (c[1] - a[1]) / 6)} ${r1(c[0] - (e[0] - b[0]) / 6)} ${r1(c[1] - (e[1] - b[1]) / 6)} ${r1(c[0])} ${r1(c[1])}`;
  }
  return closed ? `${d} Z` : d;
}

// ---- arms and legs ------------------------------------------------------

export const LIMB = 12.5;
const limb = (p: readonly Point[]) => line(spline(p), LIMB);

/** How a hand is at the end of an arm: closed round something, or open with straight fingers (their way, their length). */
type Hand = { turn?: number; flip?: boolean; size?: number; long?: number; thumb?: boolean; fingers?: readonly Point[] };
const WAVES: Hand = { fingers: [[-34, 35], [-6, 41], [22, 38], [-82, 26]] };
const HANGS_LEFT: Hand = { fingers: [[158, 32], [176, 35], [194, 32], [118, 25]] };
const HANGS_RIGHT: Hand = { fingers: [[166, 32], [184, 35], [202, 32], [242, 25]] };
const HUGS: Hand = { turn: -6, flip: true, size: 0.95 };
const ON_HIP: Hand = { turn: 24, flip: true, size: 0.9, thumb: false };
const GRIPS: Hand = {};
const CALLS: Hand = { turn: 9, size: 0.95 };

/** Where each arm goes, her and him: from the shoulder to the hand. */
const ARMS: Record<"hug" | "rest" | "down" | "wave" | "hold" | "call", [Point[], Point[]]> = {
  hug: [[[222, 376], [202, 416], [222, 448], [262, 449], [288, 442]], [[207, 372], [190, 424], [214, 456], [254, 464], [286, 456]]],
  rest: [[[222, 376], [188, 412], [194, 442], [234, 444]], [[207, 370], [199, 418], [197, 462], [202, 498]]],
  down: [[[387, 370], [398, 420], [400, 466], [396, 500]], [[395, 370], [403, 418], [405, 462], [400, 498]]],
  wave: [[[392, 372], [424, 410], [452, 362], [467, 296]], [[430, 370], [466, 400], [490, 356], [499, 292]]],
  hold: [[[387, 372], [393, 414], [407, 446], [427, 456], [447, 440], [462, 410]], [[395, 372], [402, 414], [416, 446], [436, 456], [456, 440], [471, 410]]],
  call: [[[392, 372], [430, 402], [440, 350], [412, 232]], [[430, 370], [468, 396], [466, 336], [408, 210]]],
};

function hand([x, y]: Point, h: Hand) {
  if (h.fingers) {
    const tips = h.fingers.map(([way, long]) => {
      const a = (way * Math.PI) / 180;
      return `M${r1(x)} ${r1(y)} L${r1(x + Math.sin(a) * long)} ${r1(y - Math.cos(a) * long)}`;
    });
    return all(dot(x, y, 12.5), line(tips.join(" "), 7.2));
  }
  const long = h.long ?? 0, size = h.size ?? 1;
  return at(
    x, y, h.turn ?? 0, h.flip ? `${-size} ${size}` : size,
    h.thumb !== false && line("M12 -10 Q11 -22 0 -28", 11),
    line(([[-15, 24], [-5, 29], [5, 28], [14.5, 23]] as const).map(([fy, l]) => `M8 ${fy} H${4 - l - long}`).join(" "), 10.6),
    shape("M-6 -16.5 L5 -16.5 Q14 -14 15 -2 Q15 11 7 16 L-6 16 Z", INK, 7),
    line(`M${-19 - long} -10 H-1 M${-23 - long} 0 H1 M${-20 - long} 9.8 H-1`, 2.4, WHITE),
  );
}

const arm = (p: readonly Point[], h: Hand) => all(limb(p), hand(p[p.length - 1], h));

/** Black, round at the toe: heel, instep, the curve of the toe, its end, sole. */
function leg(from: Point, knee: Point, x: number, s: 1 | -1) {
  return all(
    limb([from, knee, [x, 790]]),
    shape(`M${x} 786 L${x + s * 34} 789 Q${x + s * 47} 798 ${x + s * 31} 803 L${x - s * 5} 800 Z`, INK, 8),
  );
}

function legs(w: boolean) {
  const top = w ? 640 : 628;
  const [r0, r1_, l0, l1] = w ? [332, 342, 276, 272] : [340, 346, 268, 264];
  return all(
    leg([r0, top], [(r0 + r1_) / 2 + 3, (top + 788) / 2], r1_, 1),
    leg([l0, top], [(l0 + l1) / 2 - 3, (top + 788) / 2], l1, -1),
  );
}

// ---- what they carry, drawn at 0,0 --------------------------------------

function board({ back = INK, bw = 48, bh = 62, clip = true, rows = [[-28, 28], [-14, 20], [0, 28]] as Point[] } = {}) {
  return all(
    shape(`M${-bw + 4} ${-bh + 4} L${bw - 4} ${-bh + 4} Q${bw} ${-bh + 4} ${bw} ${-bh + 8} L${bw} ${bh} Q${bw} ${bh + 4} ${bw - 4} ${bh + 4} L${-bw + 4} ${bh + 4} Q${-bw} ${bh + 4} ${-bw} ${bh} L${-bw} ${-bh + 8} Q${-bw} ${-bh + 4} ${-bw + 4} ${-bh + 4} Z`, back, 6),
    clip && path("M-41 -46 L41 -46 L41 59 L-41 59 Z", WHITE),
    clip && shape("M-16 -64 Q-16 -69 -11 -69 L11 -69 Q16 -69 16 -64 L16 -49 L-16 -49 Z", WHITE, 4.6),
    line(rows.map(([y, x]) => `M${-bw + 20} ${y} H${x}`).join(" "), 4, MID),
  );
}

const cup = () => all(
  shape("M331 344 L373 344 L366 414 L338 414 Z", WHITE, 6),
  shape("M328 335 L376 335 L376 345 L328 345 Z", INK, 4),
  shape("M334 326 L370 326 L373 335 L331 335 Z", INK, 4),
);
const phone = () => all(
  shape("M-10 -36 Q-10 -41 -5 -41 L5 -41 Q10 -41 10 -36 L10 36 Q10 41 5 41 L-5 41 Q-10 41 -10 36 Z", "#2A2A2A", 5),
  line("M-5 -28 L-5 24", 2.6, "#8A8A8A"),
);
const folder = () => all(
  shape("M-54 -46 L-30 -46 L-22 -56 L6 -56 L14 -46 L54 -46 L54 58 L-54 58 Z", "#E3C27A", 6),
  shape("M-32 -30 L34 -30 L34 -8 L-32 -8 Z", WHITE, 3.6, "#B33B2E"),
  line("M-22 -19 L24 -19", 5, "#B33B2E"),
);
const laptop = () => all(
  shape("M-58 -40 Q-58 -46 -52 -46 L52 -46 Q58 -46 58 -40 L58 42 Q58 48 52 48 L-52 48 Q-58 48 -58 42 Z", "#9AA0A8", 6.5),
  dot(0, -16, 8, "#E6E8EB"),
);
const notebook = () => all(
  board({ back: "#FFFAF1", bw: 40, bh: 54, clip: false, rows: [[-34, 24], [-20, 24], [-6, 14]] }),
  line("M-28 -48 L-28 56", 3.6, "#D9647E"),
);

// ---- head ---------------------------------------------------------------

const strands = (ds: string[], width = 2.8) => line(ds.join(" "), width, SEAM);

function curls(cx: number, cy: number, rx: number, ry: number, n: number, r: number) {
  const p = Array.from({ length: n }, (_, i): Point => [cx + rx * Math.cos((i * 2 * Math.PI) / n), cy + ry * Math.sin((i * 2 * Math.PI) / n)]);
  return all(...p.map(([x, y]) => dot(x, y, r)), path(spline(p, true), INK));
}
const cap = (p: Point[], width: number) => path(`${spline(p)} Z`, INK, INK, width);
const capBack = () => cap([[-74, -4], [-71, -44], [-44, -76], [0, -87], [44, -76], [71, -44], [74, -4]], 6);

const SLICK = "M-74 6 Q-80 -42 -48 -70 Q-24 -89 0 -89 Q26 -89 50 -70 Q80 -42 74 6 Q69 -6 63 -20 Q54 -42 28 -49 Q0 -55 -28 -49 Q-54 -42 -63 -20 Q-69 -6 -74 6 Z";
const PULLED = ["M-56 -38 Q-42 -64 -14 -79", "M-31 -57 Q-20 -71 -6 -80", "M56 -38 Q44 -64 16 -79", "M31 -57 Q20 -71 8 -80"];
/** The curls' own lines of light, on a close curly head. */
export const curlLines = (q: readonly Point[]) => q.map(([x, y]) => `M${x - 5} ${y + 1} Q${x} ${y - 5} ${x + 5} ${y + 1}`);

function hairBack(style: number): ReactNode {
  switch (style) {
    case 0:
      return cap([[-76, 8], [-76, -44], [-50, -82], [-6, -96], [44, -88], [72, -52], [76, 8]], 4);
    case 1:
      return all(
        capBack(),
        path("M40 -78 Q92 -92 104 -44 Q114 6 92 62 Q88 74 80 66 Q84 40 74 14 Q66 -20 44 -50 Z", INK, INK, 6),
        strands(["M62 -72 Q92 -62 96 -20 Q100 20 90 52", "M58 -60 Q82 -44 86 -8 Q90 20 86 40"]),
        shape("M40 -80 Q52 -78 56 -58 L46 -52 Q38 -62 32 -70 Z", WHITE, 4.6),
      );
    case 2:
      return all(
        path("M-78 -10 Q-86 -92 0 -92 Q86 -92 80 -10 Q90 60 88 150 Q76 166 50 158 Q58 110 52 70 L-52 70 Q-58 110 -50 158 Q-76 166 -88 150 Q-90 60 -78 -10 Z", INK, INK, 6),
        strands(["M-76 60 Q-78 110 -76 148", "M-64 90 Q-64 122 -63 150", "M76 60 Q78 110 76 148", "M64 90 Q64 122 63 150"]),
      );
    case 3:
      return all(
        curls(1, -99, 33, 26, 11, 10.5),
        strands(["M-18 -110 Q-10 -122 6 -120", "M-4 -104 Q6 -113 20 -106", "M-25 -93 Q-16 -101 -8 -95", "M16 -92 Q26 -95 30 -104"], 3),
        capBack(),
      );
    case 4:
      return cap([[-74, -4], [-73, -44], [-46, -79], [0, -90], [46, -79], [73, -44], [74, -4]], 4);
    case 5:
      return curlyBack(0, -0.02, 1.04, 75);
    case 7:
      return all(
        curls(-64, -70, 27, 25, 10, 10),
        curls(64, -70, 27, 25, 10, 10),
        strands(["M-76 -80 Q-68 -92 -54 -86", "M-80 -64 Q-70 -72 -60 -66", "M54 -86 Q68 -92 76 -80", "M60 -66 Q70 -72 80 -64"], 3),
        capBack(),
      );
    default:
      return cap([[-75, -2], [-76, -44], [-54, -84], [-10, -100], [40, -96], [72, -62], [76, -2]], 4);
  }
}

/** Close curls round the head: seventeen of them along an arc that starts at `from` and runs `run`, in half turns. */
export function curlyBack(cx: number, from: number, run: number, rx: number) {
  const p = Array.from({ length: 17 }, (_, i): Point => {
    const a = Math.PI * (from + (run * i) / 16);
    return [cx + rx * Math.cos(a), -12 - 76 * Math.sin(a)];
  });
  return all(...p.map(([x, y]) => dot(x, y, 9)), path(`${spline(p)} Z`, INK));
}

export const CURLY_FRONT = "M-75 14 Q-82 -44 -50 -74 Q-26 -92 0 -92 Q26 -92 50 -74 Q82 -44 75 14 L66 12 Q66 -10 60 -34 L52 -40 Q0 -50 -52 -40 L-60 -34 Q-66 -10 -66 12 Z";

const FRONT: Record<number, [string, number, string[], number?]> = {
  0: ["M-75 26 Q-84 -46 -52 -76 Q-24 -96 6 -94 Q54 -92 72 -50 Q82 -20 75 26 L67 22 Q70 -6 58 -26 Q40 -40 14 -54 Q-6 -36 -34 -30 Q-52 -26 -60 -14 Q-68 0 -67 22 Z", 4,
    ["M12 -60 Q-14 -46 -46 -40", "M8 -72 Q-24 -64 -56 -46", "M4 -84 Q-30 -80 -54 -60", "M18 -62 Q44 -50 60 -32", "M20 -76 Q48 -66 64 -42"]],
  1: [SLICK, 4, PULLED],
  2: ["M-80 40 Q-86 -40 -52 -72 Q-26 -92 0 -92 Q30 -92 54 -72 Q86 -40 80 40 Q70 34 67 10 Q66 -22 44 -46 Q24 -36 -8 -36 Q-40 -36 -58 -26 Q-68 0 -67 14 Q-70 34 -80 40 Z", 4,
    ["M-20 -84 Q-52 -70 -66 -34", "M-4 -84 Q-34 -66 -50 -40", "M16 -86 Q48 -74 66 -34", "M10 -78 Q32 -68 48 -50"]],
  3: [SLICK, 4, PULLED],
  4: ["M-75 8 Q-80 -44 -50 -72 Q-26 -90 0 -90 Q26 -90 50 -72 Q80 -44 75 8 L68 6 Q66 -16 58 -30 Q50 -44 40 -44 Q20 -56 0 -56 Q-20 -56 -40 -44 Q-50 -44 -58 -30 Q-66 -16 -68 6 Z", 2,
    ["M-44 -58 Q0 -84 44 -58", "M-30 -58 Q0 -72 30 -58", "M-54 -44 Q-50 -56 -44 -64"], 2.4],
  5: [CURLY_FRONT, 3, curlLines([[-34, -60], [-16, -68], [4, -62], [22, -70], [38, -58], [-46, -50], [-4, -80], [14, -52]]), 2.6],
  6: ["M-75 14 Q-82 -50 -52 -80 Q-20 -102 30 -96 Q84 -84 75 14 L67 12 Q68 -14 60 -32 Q44 -34 26 -46 Q8 -56 -30 -60 Q-44 -46 -58 -34 Q-67 -14 -67 12 Z", 3,
    ["M-32 -62 Q-34 -76 -26 -86", "M-20 -64 Q12 -84 52 -62", "M-14 -76 Q18 -92 54 -76", "M4 -62 Q34 -66 58 -46"]],
  7: [SLICK, 4, ["M-58 -34 Q-52 -52 -46 -58", "M-34 -52 Q-36 -62 -40 -68", "M58 -34 Q52 -52 46 -58", "M34 -52 Q36 -62 40 -68"]],
};

function hairFront(style: number) {
  const [d, width, lines, w] = FRONT[style] ?? FRONT[6];
  return all(path(d, INK, INK, width), strands(lines, w), style === 7 && line("M0 -53 L0 -84", 3, WHITE));
}

const FACE_WOMAN = "M-71 -14 Q-74 18 -64 42 Q-50 70 -26 80 Q-12 85 0 85 Q12 85 26 80 Q50 70 64 42 Q74 18 71 -14 Q62 -70 0 -72 Q-62 -70 -71 -14 Z";
export const FACE_MAN = "M-71 -16 Q-73 20 -66 46 Q-58 66 -38 78 Q-20 87 0 87 Q20 87 38 78 Q58 66 66 46 Q73 20 71 -16 Q62 -70 0 -72 Q-62 -70 -71 -16 Z";
export const FACE_MAN_SHADE = "M69 -20 Q70 18 62.5 44 Q54 63 36 74.5 Q22 82 8 83 Q36 72 48 48 Q56 18 69 -20 Z";

const ears = (w: boolean) => all(
  ...([-1, 1] as const).map((s) => all(
    shape(`M${s * 70} -2 Q${s * 85} -9 ${s * 85} 8 Q${s * 83} 25 ${s * 70} 28 Z`, WHITE, 6),
    line(`M${s * 74} 6 Q${s * 79} 6 ${s * 76} 15`, 2.6, MID),
    w && dot(s * 77, 33, 4.8, WHITE, INK, 3.4),
  )),
);

function brow(s: number, mood: V2Mood, w: boolean) {
  const d =
    mood === "glad" || mood === "surprised" ? `M${s * 14} -28 Q${s * 30} -40 ${s * 48} -29`
    : mood === "focus" ? `M${s * 14} -20 Q${s * 30} -25 ${s * 48} -20`
    : mood === "worried" ? `M${s * 13} -31 Q${s * 28} -29 ${s * 47} -18`
    : `M${s * 14} -20 Q${s * 30} -31 ${s * 48} -21`;
  return line(d, w ? 6.2 : 8.2);
}

function eye(s: number, mood: V2Mood, w: boolean, id: string) {
  const x = s * 30;
  if (mood === "glad") return all(line(`M${x - 14} 8 Q${x} -11 ${x + 14} 8`, 5), w && line(`M${x + s * 13} 1 L${x + s * 20} -4`, 3.2));
  if (mood === "asleep")
    return all(line(`M${x - 14} 3 Q${x} 14 ${x + 14} 3`, 4.6), w && line(`M${x + s * 10} 8 L${x + s * 16} 13 M${x + s * 2} 10 L${x + s * 4} 16`, 3));
  const wide = mood === "surprised", k = wide ? 1.16 : 1, top = r1(-(w ? 9 : 6.5) * k), lid = mood === "focus" ? 3 : 0;
  const d = `M${x - s * 14} 6 Q${x - s * 10} ${top} ${x + s * 2} ${top} Q${x + s * 14} ${r1(top + 1)} ${x + s * 15} 4 Q${x + s * 10} ${r1(14 * k)} ${x} ${r1(14.5 * k)} Q${x - s * 10} ${r1(14 * k)} ${x - s * 14} 6 Z`;
  const clip = `${id}-e${s < 0 ? "l" : "r"}`;
  return all(
    <clipPath id={clip}><path d={d} /></clipPath>,
    path(d, WHITE),
    <g clipPath={`url(#${clip})`}>{dot(x + 1.5, 3 + lid, wide ? 9 : 10.4)}</g>,
    dot(x + 5.2, -0.8 + lid, 3.4, WHITE),
    dot(x - 2.4, 6.6 + lid, 1.6, WHITE),
    line(`M${x - s * 15} 5 Q${x - s * 10} ${r1(top - 1 + lid)} ${x + s * 2} ${r1(top - 1 + lid)} Q${x + s * 13} ${r1(top - 0.5 + lid)} ${x + s * 17} 2`, 4.4),
    w && line(`M${x + s * 14} -5 L${x + s * 20.5} -9.5`, 3.2),
    wide ? line(`M${x - s * 13} 8 Q${x} 20 ${x + s * 14} 6`, 2.4) : line(`M${x - s * 9} 13.8 Q${x} 17 ${x + s * 10} 12.8`, 2, SEAM),
  );
}

export function mouth(mood: V2Mood): ReactNode {
  const lip = line("M-8 64 Q0 67 8 64", 2.6, MID);
  switch (mood) {
    case "neutral":
      return all(line("M-15 53 Q0 57 15 53", 4.2), lip);
    case "focus":
      return all(line("M-17 50 Q0 60 17 50", 4.2), line("M-21 48 L-17 50 M21 48 L17 50", 2.8), line("M-8 67 Q0 70 8 67", 2.6, MID));
    case "worried":
      return all(line("M-16 58 Q-6 49 2 53 Q10 57 16 54", 4.2), line("M-8 67 Q0 65 8 67", 2.6, MID));
    case "asleep":
      return all(line("M-11 53 Q0 59 11 53", 4), lip);
    case "surprised":
      return all(path("M0 45 Q11 45 11 56 Q11 68 0 68 Q-11 68 -11 56 Q-11 45 0 45 Z", INK, INK, 3), path("M-6 62 Q0 58 6 62 Q3 66 0 66 Q-3 66 -6 62 Z", MID));
    default: {
      const wide = mood === "glad", d = wide ? 6 : 0, a = r1(23 + d * 0.4), b = r1(18 + d * 0.4);
      return all(
        path(`M${-a} 46 Q0 53 ${a} 46 Q${b} ${66 + d} 0 ${66 + d} Q${-b} ${66 + d} ${-a} 46 Z`, INK, INK, 3.6),
        path("M-19 49 Q0 55 19 49 Q17 56 12 58.5 Q0 61.5 -12 58.5 Q-17 56 -19 49 Z", WHITE),
        wide && path("M-9 68 Q0 62 9 68 Q0 72 -9 68 Z", MID),
        line("M-28 44 Q-25 47 -24 47 M28 44 Q25 47 24 47", 2.8),
        !wide && line("M-8 72 Q0 74.5 8 72", 2.6, MID),
      );
    }
  }
}

function headset() {
  const gear = "#2C2C2C";
  return all(
    line("M-78 6 Q-88 -98 0 -98 Q88 -98 78 6", 7, gear),
    shape("M-88 -8 Q-90 -14 -82 -14 L-72 -14 L-72 30 L-82 30 Q-90 30 -88 24 Z", gear, 4),
    shape("M88 -8 Q90 -14 82 -14 L72 -14 L72 30 L82 30 Q90 30 88 24 Z", gear, 4),
    line("M-80 30 Q-74 60 -40 60", 4.4, gear),
    dot(-37, 60, 6, gear),
  );
}

function head(look: V2Look, mood: V2Mood, id: string) {
  const w = look.dress, k = w ? 1 : 1.25;
  return all(
    hairBack(look.hairStyle),
    look.hairStyle !== 2 && ears(w),
    shape(w ? FACE_WOMAN : FACE_MAN, WHITE, 7.5),
    path(w ? "M69 -20 Q71 16 60.5 40 Q48 66 25 76.5 Q15 81 5 81 Q34 68 46 44 Q56 16 69 -20 Z" : FACE_MAN_SHADE, SHADE),
    // A short, neat beard goes with the close cut.
    look.hairStyle === 4 && path("M-70 4 Q-72 26 -66 46 Q-58 66 -38 78 Q-20 87 0 87 Q20 87 38 78 Q58 66 66 46 Q72 26 70 4 Q62 22 56 36 Q44 42 30 38 Q14 40 0 39 Q-14 40 -30 38 Q-44 42 -56 36 Q-62 22 -70 4 Z", INK, INK, 3),
    look.hairStyle === 4 && path("M-32 46 Q0 40 32 46 Q28 73 0 73 Q-28 73 -32 46 Z", WHITE),
    hairFront(look.hairStyle),
    ...[-1, 1].map((s) => all(brow(s, mood, w), eye(s, mood, w, id))),
    line(`M${-10 * k} 33 Q${-13 * k} 28 ${-8 * k} 26 M${10 * k} 33 Q${13 * k} 28 ${8 * k} 26`, 2.4, MID),
    line(`M${-6 * k} 33.5 Q0 ${37.5 + k} ${6 * k} 33.5`, 3.4),
    mouth(mood),
    look.glasses && all(
      dot(-30, 4, 22, "none", INK, 4.6),
      dot(30, 4, 22, "none", INK, 4.6),
      line("M-9 1 Q0 -5 9 1 M-52 0 L-70 -4 M52 0 L70 -4", 4.6),
    ),
    look.prop === "headset" && headset(),
  );
}

// ---- body ---------------------------------------------------------------

function neck(w: boolean) {
  const d = w
    ? "M288 250 L288 282 Q287 298 262 308 L302 392 L346 306 Q321 296 320 282 L321 250 Z"
    : "M279 230 L279 268 Q278 284 252 294 L300 344 L350 292 Q324 284 322 268 L322 228 Z";
  return w
    ? all(shape(d, WHITE, 12), path(d, WHITE), path("M288 268 Q305 296 320 266 L320 280 Q304 302 288 284 Z", SHADE), line("M283 320 Q290 324 296 324 M326 318 Q319 323 313 324", 2.8, MID))
    : all(shape(d, WHITE, 13), path(d, WHITE), path("M279 246 Q302 276 322 244 L322 262 Q302 288 279 264 Z", SHADE));
}

const SEAMS: Record<string, string> = { "#2F9C95": "#1B5F5A", "#E8704F": "#A34428", "#8A5CC0": "#5A378A", "#D9A62B": "#8F6A12", "#D9647E": "#963A51", "#5B9BD5": "#336393" };
const TROUSERS = [["#3B3F47", "#2C2F35"], ["#2E3A55", "#222B40"], ["#B59E74", "#97825B"]] as const;
const seamOf = (look: V2Look) => SEAMS[look.clothes.toUpperCase()] ?? look.shade;

const SLEEVES = {
  left: ["M262 306 Q234 314 222 342 Q210 364 203 381 L236 391 Q244 366 246 340 Z", "M241 356 Q240 372 234 388",
    "M224 299 Q202 309 197 338 Q193 358 191 375 Q204 385 222 380 Q227 360 226 330 Z", "M222 338 Q221 356 217 370"],
  out: ["M344 304 Q370 308 384 332 Q398 354 411 368 L380 386 Q368 366 362 342 Z", "M364 350 Q368 366 377 382",
    "M377 297 Q408 305 428 332 Q438 345 447 356 Q436 377 418 385 Q394 366 376 340 Z", "M386 344 Q400 360 418 374"],
  right: ["M344 304 Q372 312 384 340 Q396 362 403 379 L370 389 Q362 366 360 340 Z", "M365 356 Q366 372 372 386",
    "M377 297 Q400 308 405 338 Q409 358 411 375 Q398 385 380 380 Q375 356 376 330 Z", "M381 340 Q382 356 387 370"],
} as const;
function sleeve(look: V2Look, k: keyof typeof SLEEVES) {
  const [a, b, c, d] = SLEEVES[k];
  return look.dress ? all(shape(a, look.clothes, 7), line(b, 3.2, seamOf(look))) : all(shape(c, look.clothes, 7), line(d, 3.2, look.shade));
}

function dress(look: V2Look) {
  const d = "M264 305 Q250 311 240 330 Q230 350 234 374 Q242 404 248 436 Q222 474 218 516 Q218 580 234 640 Q268 654 306 650 Q342 649 372 636 Q380 574 370 514 Q366 474 350 438 Q356 404 366 372 Q372 344 362 324 Q354 308 342 303 Q324 344 303 380 Q284 344 264 305 Z";
  return all(
    shape(d, look.clothes, 7),
    path("M340 440 Q358 476 361 514 Q370 574 364 637 L372 636 Q380 574 370 514 Q366 474 350 438 Z M368 340 Q352 400 338 430 L350 436 Q356 404 366 372 Z", look.shade),
    line(d, 7),
    line("M261.5 312 Q281 349 299.5 382 Q320 411 346 430 M344.5 310 Q327 350 311 377", 5, WHITE),
    line("M326 452 Q352 530 330 646", 4, WHITE),
    line("M254 474 Q238 530 248 596 M290 456 Q282 490 280 520", 3.4, seamOf(look)),
    shape("M247 430 Q300 446 351 432 L353 446 Q300 460 246 444 Z", WHITE, 4.6),
  );
}

function shorts(look: V2Look) {
  const [tr, ts] = TROUSERS[look.trousers ?? 0];
  const a = "M302 462 L364 462 Q372 500 372 540 Q374 588 371 628 Q340 637 309 628 L304 540 Z";
  return all(
    shape(a, tr, 7),
    path("M352 466 L364 466 Q369 500 369 540 Q371 588 368 627 L354 631 Q358 560 352 466 Z", ts),
    line(a, 7),
    shape("M236 462 L302 462 L304 540 L299 628 Q266 637 234 628 Q228 560 230 510 Q230 484 236 462 Z", tr, 7),
    path("M286 466 L320 466 L306 536 L300 536 Z", tr),
    line("M304 492 Q306 516 304 540 M352 474 Q352 490 367 500 M250 474 Q249 490 234 502", 3.6),
  );
}

function shirt(look: V2Look) {
  const d = "M254 288 Q232 294 214 306 Q214 350 222 382 Q230 420 234 466 Q300 478 366 466 Q370 420 378 382 Q386 346 386 304 Q372 294 348 287 Q326 306 301 322 Q276 306 254 288 Z";
  return all(
    neck(false),
    shape(d, look.clothes, 7.5),
    path("M386 306 Q352 400 344 470 L366 466 Q370 420 378 382 Q386 346 386 306 Z", look.shade),
    line(d, 7.5),
    line("M301 326 L301 470", 3.4),
    ...[352, 382, 412, 442].map((y) => dot(309, y, 3, WHITE, INK, 2.2)),
    line("M240 462 Q246 446 256 438 M356 462 Q352 448 344 440", 3.2),
    shape("M259 290 Q272 306 301 322 L280 344 Q256 324 249 296 Z", look.clothes, 6),
    shape("M343 289 Q329 306 301 322 L322 344 Q346 322 353 295 Z", look.clothes, 6),
    shape("M233 462 Q300 476 367 462 L368 480 Q300 494 232 480 Z", INK, 4),
    shape("M289 468 L313 468 L313 488 L289 488 Z", WHITE, 4.4),
  );
}

// ---- the whole Stick ----------------------------------------------------

/** What it holds in front of its body, in its arm on our left. */
const HELD: Partial<Record<V2Prop, () => ReactNode>> = { clipboard: () => board(), notebook, folder, laptop };

/** A part that the role cards move about its shoulder, elbow or neck (landing CSS .sx-*), turning about x, y on the sheet. */
const moves = (on: boolean, k: string, [x, y]: Point, ...parts: ReactNode[]) =>
  on ? <g className={`sx-g sx-${k}`} style={{ transformOrigin: `${x}px ${y}px` }}>{all(...parts)}</g> : all(...parts);

/** The raised arm: its forearm and open hand sway from the elbow. */
function waving(look: V2Look, on: boolean) {
  const p = ARMS.wave[look.dress ? 0 : 1];
  const whole = spline(p).split(" C");
  const elbow = `${p[1][0]} ${p[1][1]}`;
  return all(
    line(`${whole[0]} C${whole[1]}`, LIMB),
    moves(on, "fore", p[1], line(`M${elbow} C${whole.slice(2).join(" C")}`, LIMB), hand(p[3], WAVES)),
    sleeve(look, "out"),
  );
}

export function StickV2({ look, mood = "happy", id, gesture = false }: { look: V2Look; mood?: V2Mood; id: string; gesture?: boolean }) {
  const w = look.dress, who = w ? 0 : 1, g = gesture;
  const held = HELD[look.prop];
  const [bx, by] = w ? [266, 420] : [262, 432];
  const [hx, hy, turn] = w ? [308, 170, 4] : [301, 152, -3];

  const hug = held && moves(
    g && (look.prop === "folder" || look.prop === "laptop"), "type", [214, 380],
    at(bx + (look.prop === "clipboard" ? 0 : 3), by, -8, 1, held()),
    arm(ARMS.hug[who], HUGS),
    sleeve(look, "left"),
  );
  const rest = all(arm(ARMS.rest[who], w ? ON_HIP : HANGS_LEFT), sleeve(look, "left"));
  const down = all(arm(ARMS.down[who], HANGS_RIGHT), sleeve(look, "right"));
  // On a card a free arm goes up to wave: the right one, or the left one, mirrored, beside a phone or a headset.
  const up = (still: ReactNode, mirror: boolean) =>
    !g ? still : all(
      <g className="sx-g sx-down">{still}</g>,
      <g className="sx-g sx-up">{mirror ? <g transform={`translate(${w ? 606 : 602} 0) scale(-1 1)`}>{waving(look, true)}</g> : waving(look, true)}</g>,
    );
  const headAt = moves(g, "head", w ? [306, 262] : [301, 245], at(hx, hy, turn, 1.1, head(look, mood, id)));

  const under = [legs(w), ...(w ? [neck(true), dress(look)] : [shorts(look), shirt(look)])];
  let arms: ReactNode;
  if (look.prop === "clipboard") arms = all(waving(look, g), hug);
  else if (look.prop === "notebook") arms = all(up(down, false), hug);
  else if (held) arms = all(down, hug);
  else if (look.prop === "coffee") {
    const p = ARMS.hold[who], [x, y] = p[p.length - 1];
    arms = all(up(rest, true), at(x - 372, y - 388, 0, 1, cup()), arm(p, GRIPS), sleeve(look, "right"));
  } else if (look.prop === "phone") {
    // The phone covers the ear, so the head comes first; the arm nods with it.
    const p = ARMS.call[who], [x, y] = p[p.length - 1];
    return all(
      ...under, up(rest, true), headAt, at(x - 15, y - 10, 9, 1, phone()), arm(p, CALLS), sleeve(look, "out"),
    );
  } else arms = all(up(rest, true), down);
  return all(...under, arms, headAt);
}


/** Head and neck alone, in the square of the sheet that a round head shows in the app. */
export function HeadV2({ look, mood = "happy", id, className }: { look: V2Look; mood?: V2Mood; id: string; className?: string }) {
  const [x, y, turn] = look.dress ? [308, 170, 4] : [301, 152, -3];
  return (
    <svg viewBox={look.dress ? "188 39 240 240" : "181 27 240 240"} className={className} aria-hidden="true" focusable="false" {...ROUND}>
      {neck(look.dress)}
      {at(x, y, turn, 1.1, head(look, mood, id))}
    </svg>
  );
}
