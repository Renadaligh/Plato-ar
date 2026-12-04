// Hidden picture for the shared screen (paint by numbers).
// The character is Valy's pixel drawing, edited to hold a birthday cake.
// Each character maps to a colour number in BOARD_COLORS (config.js).
import { BOARD_W, BOARD_H } from '../src/fear/config';
// SERVER ONLY: this file must never be imported by the browser code, so the hidden picture is not shipped to visitors.

const SPRITE = [
  "........K...K..........",
  ".......KMK.KMK.........",
  "........KMKMK..........",
  "....KKKKKKMKKKKKKKK....",
  "...KLLLLLLLLLLLLLMMK...",
  "...KSMMDDDDDDDMMSMMMK..",
  "...KSMDwROYNBPDMSMLMMK.",
  "...KSMDwROYNBPDMSMMSMMK",
  "...KSMDwROYNBPDMSMSMLMK",
  "...KSMDwROYNBPDMSMMSMMK",
  "...KSMDwROYNBPDMSMMMSMK",
  "...KSMMDDDDDDDMMSMMMMMK",
  "...KGGGMLLLLGGGLLMMMMMK",
  "....KMMMMMYMOMwMMMMMMK.",
  "...KLLLLLLLLLLLLLMMMMMK",
  "....KKKKKMDMMMMMKKKKKK.",
  "....KKMKDwDwDLSLMKMKK..",
  "...KMMKMDwDwwDLMMMKMMK.",
  "...KMLMDLwDwDLLMMMMMMK.",
  "...KMMMDSYDDYSMYDMMMMK.",
  "...KMMMDMODSOMMODMMMMK.",
  "...KMLMDMwDLwDDwDMMMMK.",
  "...KMMKKKKKKKKKKKKKMMK.",
  "...KMMKwwwwwwwwwwwKMMK.",
  "...KWWKRwRRwRRwRRwKWWK.",
  "...KWWKRRRRRRRRRRRKWWK.",
  "....KKKwwwwwwwwwwwKKK..",
  ".....KKRRRRRRRRRRRKK...",
  ".....KKRRRRRRRRRRRKK...",
  ".....KKKKKKKKKKKKKKK..."
];

const SPRITE_KEY: Record<string, number> = { '.': 1, K: 2, D: 3, M: 4, L: 5, S: 5, G: 5, w: 6, W: 6, R: 7, O: 8, Y: 9, N: 10, B: 11, P: 12 };

const FONT: Record<string, string[]> = {
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
};

// Returns an array of BOARD_W * BOARD_H colour numbers.
export function buildPicture(): number[] {
  const W = BOARD_W, H = BOARD_H;
  const g: number[] = Array(W * H).fill(1);
  const set = (x: number, y: number, c: number) => { if (x >= 0 && x < W && y >= 0 && y < H) g[y * W + x] = c; };
  SPRITE.forEach((row, y) => row.split('').forEach((ch, x) => { if (ch !== '.') set(x - 1, y, SPRITE_KEY[ch]); }));
  const text = (s: string, x0: number, y0: number, c: number) => {
    let x = x0;
    s.split('').forEach((ch) => {
      FONT[ch].forEach((row, r) => row.split('').forEach((bit, k) => { if (bit === '1') set(x + k, y0 + r, c); }));
      x += 6;
    });
  };
  text('HBD', 26, 6, 6);
  text('FEAR', 23, 16, 7);
  // small glitch bits on the background only
  const bg = (x: number, y: number, c: number) => { if (x >= 0 && x < W && y >= 0 && y < H && g[y * W + x] === 1) set(x, y, c); };
  const split = (x: number, y: number, w: number) => { for (let i = 0; i < w; i++) { bg(x + i, y, 7); bg(x + i + 1, y + 1, 11); } };
  split(27, 1, 4); split(40, 26, 4); bg(46, 3, 6); bg(25, 28, 10);
  return g;
}

export const PICTURE = buildPicture();
