// Everything the team may want to tweak lives here.

// The countdown, shared screen and birthday state unlock at midnight on 14 December
// 2026 (Riyadh time). The displayed celebration date and channel number match this day.
export const BIRTHDAY = new Date('2026-12-14T00:00:00+03:00');

// Base path of the birthday section inside the main site.
export const BASE = '/fear';

// Pictures of the page (replace a file with a new one of the same name to change it): public/brand/fear/
export const ASSETS = '/brand/fear';

// Shared screen (paint by numbers).
export const BOARD_W = 48;
export const BOARD_H = 30;
export const DEFAULT_PIXELS_PER_DAY = 30;

// Disc drawing grid.
export const LEGACY_DISC_GRID = 16;
export const DISC_GRID = 32;
// Shared by the disc studio and the submission API (UTF-16 code units, as in textarea maxLength).
export const DISC_MESSAGE_LIMIT = 500;

// Cursed discs need this many "force play" taps before they play.
export const CURSED_TRIES = 3;

// Now-playing widget (floating button + expanded bar, see NowPlaying.tsx). Plays through an official
// YouTube embed (IFrame Player API) rather than any self-hosted copy of a song. A short playlist, not
// just one track — prev/next in the widget move through this list, wrapping at both ends. Add more
// songs by appending another `{ title, artist, youtubeId }` entry; an empty list hides the widget.
export const TRACKS: { title: string; artist: string; youtubeId: string }[] = [
  { title: 'Holding on to You', artist: 'Twenty One Pilots', youtubeId: 'ktBMxkLUIwY' },
];

// Colours used by the disc drawing palette.
export const DRAW_PALETTE = ['#ff2a2a', '#7cff3a', '#ece4da', '#ffcc33', '#3ad8ff'];
// Legacy palette indices stay 1–5; custom RGB values occupy a disjoint range.
export const CUSTOM_PIXEL_BASE = 0x1000000;
export function pixelValue(colour: string): number {
  const hex = colour.toLowerCase();
  const index = DRAW_PALETTE.indexOf(hex);
  return index >= 0 ? index + 1 : /^#[0-9a-f]{6}$/.test(hex) ? CUSTOM_PIXEL_BASE + parseInt(hex.slice(1), 16) : 1;
}
export function validPixel(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && ((v >= 0 && v <= DRAW_PALETTE.length) || (v >= CUSTOM_PIXEL_BASE && v < 2 * CUSTOM_PIXEL_BASE));
}
export function pixelColour(v: number): string {
  if (!validPixel(v) || v === 0) return 'transparent';
  return v < CUSTOM_PIXEL_BASE ? DRAW_PALETTE[v - 1] : '#' + (v - CUSTOM_PIXEL_BASE).toString(16).padStart(6, '0');
}
export const LABEL_COLORS = ['#ff2a2a', '#7cff3a', '#ffcc33', '#3ad8ff', '#ece4da'];

// Paint-by-numbers colours: number -> [colour, name, hint tint].
export const BOARD_COLORS: Record<number, [string, string, string]> = {
  1: ['#2a0808', 'Deep red', '#2a1414'],
  2: ['#000000', 'Black', '#1e1a1a'],
  3: ['#1c1c1e', 'Dark grey', '#221e1e'],
  4: ['#323236', 'Grey', '#262224'],
  5: ['#4e4e54', 'Light grey', '#2a2626'],
  6: ['#ece8f0', 'White', '#2e2a2a'],
  7: ['#eb0f0f', 'Red', '#3a1616'],
  8: ['#f05f00', 'Orange', '#3a2012'],
  9: ['#f0c346', 'Yellow', '#363016'],
  10: ['#64aa00', 'Green', '#1c2a12'],
  11: ['#008cc8', 'Blue', '#14242e'],
  12: ['#96007d', 'Purple', '#2a1428'],
};
