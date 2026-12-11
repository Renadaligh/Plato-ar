// Everything the team may want to tweak lives here.

// The moment the countdown, the shared screen and the "birthday" state of the page all unlock at
// (Riyadh time) — i.e. when the actual celebration happens. His real birthday is the 15th and every
// piece of display TEXT that says "15" or "15.12" (page title, topbar, footer, the frame graphic, the
// lead copy on the shared screen) is left exactly as-is on purpose; only this one date, which drives
// behaviour rather than wording, moved to the 14th.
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
export const DISC_GRID = 16;

// Cursed discs need this many "force play" taps before they play.
export const CURSED_TRIES = 3;

// Memory feed timing (ms).
export const MEMORY_SHOW_MS = 4500;
export const MEMORY_STATIC_MS = 650;

// Now-playing widget (floating button + expanded bar, see NowPlaying.tsx). Plays through an official
// YouTube embed (IFrame Player API) rather than any self-hosted copy of a song. A short playlist, not
// just one track — prev/next in the widget move through this list, wrapping at both ends. Add more
// songs by appending another `{ title, artist, youtubeId }` entry; an empty list hides the widget.
export const TRACKS: { title: string; artist: string; youtubeId: string }[] = [
  { title: 'Holding on to You', artist: 'Twenty One Pilots', youtubeId: 'ktBMxkLUIwY' },
];

// Colours used by the disc drawing palette.
export const DRAW_PALETTE = ['#ff2a2a', '#7cff3a', '#ece4da', '#ffcc33', '#3ad8ff'];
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
