// Everything the team may want to tweak for the Servers Tournament page lives here.

/** Tournament start (Riyadh time). The countdown and the "registration closes" copy both read this. */
export const TOURNAMENT_DATE = new Date('2026-12-18T20:00:00+03:00');

/** Base path of this page inside the main site. */
export const BASE = '/servers-tournament';

/** Registration is by two-player team, and each server has this many team slots — must match TEAM_CAP in
 *  functions/api/servers-tournament/index.ts. */
export const TEAM_CAP = 10;

export type ServerInfo = {
  id: string; name: { ar: string; en: string }; desc: { ar: string; en: string }; leader: string; color: string;
  /** Light accent colour used for the picker's glow/active-dot colour on this server's theme. */
  light: string;
  /** Colours for the small two-people pill badge shown next to the captain's name on the picker. */
  badge: { bg: string; fg: string; border: string };
  /** Key into CARD_ART (ServersCoverflow.tsx) for this server's full-bleed picker-card photo. */
  cardArt: string;
};

/**
 * The eight servers. `id` must match the SERVERS list in functions/_serversAccess.ts — do not rename or reorder
 * ids without updating that file too. `leader` is a placeholder: replace it with each server's real, fixed leader
 * before launch (leaders are not elected from sign-ups — they are set here). `desc` is the one-line region blurb
 * shown on the servers-picker card; replace with the real copy when ready.
 */
export const SERVERS: ServerInfo[] = [
  { id: 'ar', name: { ar: 'العربي', en: 'Arabic' }, desc: { ar: 'السعودية والخليج والشام', en: 'Saudi Arabia, the Gulf and the Levant' }, leader: 'HAT', color: '#2b3f9e', light: '#f2c97a', badge: { bg: '#ffffff', fg: '#0a0a0a', border: '#ffffff' }, cardArt: 'ar' },
  { id: 'en', name: { ar: 'الإنجليزي', en: 'English' }, desc: { ar: 'بريطانيا، أمريكا الشمالية وكل الناطقين بالإنجليزية', en: 'UK, North America and worldwide English' }, leader: 'Fear', color: '#a3263a', light: '#ffb3b8', badge: { bg: '#000000', fg: '#ffffff', border: '#ffffff' }, cardArt: 'en' },
  { id: 'in', name: { ar: 'الهندي', en: 'Indian' }, desc: { ar: 'الهند وجنوب آسيا', en: 'India and South Asia' }, leader: 'Frequency', color: '#c46a1d', light: '#ffd08a', badge: { bg: '#90d24a', fg: '#ffffff', border: '#90d24a' }, cardArt: 'in' },
  { id: 'fr', name: { ar: 'الفرنسي', en: 'French' }, desc: { ar: 'فرنسا، بلجيكا، كيبيك وشمال أفريقيا', en: 'France, Belgium, Quebec and North Africa' }, leader: 'To Be Assigned', color: '#1f7a62', light: '#a8f0d4', badge: { bg: '#c2a087', fg: '#ffffff', border: '#c2a087' }, cardArt: 'fr' },
  { id: 'es', name: { ar: 'الإسباني', en: 'Spanish' }, desc: { ar: 'إسبانيا وأمريكا اللاتينية', en: 'Spain and Latin America' }, leader: 'To Be Assigned', color: '#c9a21d', light: '#ffe08a', badge: { bg: '#49597d', fg: '#ffffff', border: '#49597d' }, cardArt: 'es' },
  { id: 'tr', name: { ar: 'التركي', en: 'Turkish' }, desc: { ar: 'تركيا وشمال قبرص', en: 'Turkey and Northern Cyprus' }, leader: 'To Be Assigned', color: '#7a3fa0', light: '#d6b8ff', badge: { bg: '#0b2266', fg: '#ffffff', border: '#0b2266' }, cardArt: 'tr' },
  { id: 'my', name: { ar: 'الماليزي', en: 'Malaysian' }, desc: { ar: 'ماليزيا وجنوب شرق آسيا', en: 'Malaysia and Southeast Asia' }, leader: 'To Be Assigned', color: '#1a8aa6', light: '#a8e2ff', badge: { bg: '#ec9ab1', fg: '#ffffff', border: '#ec9ab1' }, cardArt: 'ma' },
  { id: 'ir', name: { ar: 'الإيراني', en: 'Iranian' }, desc: { ar: 'إيران', en: 'Iran' }, leader: 'To Be Assigned', color: '#6a9a2a', light: '#d2f0a0', badge: { bg: '#cb2e1f', fg: '#ffffff', border: '#cb2e1f' }, cardArt: 'pe' },
];

/** Sponsor name + contribution amount, no logos or tiers. `amount` is left blank until the admin dashboard
 *  exists to enter real figures (placeholder-empty is fine here — only the *names* must stay real once set). */
export const SPONSORS: { name: string; amount: string }[] = [
  { name: 'Sponsor I', amount: '' },
  { name: 'Sponsor II', amount: '' },
  { name: 'Sponsor III', amount: '' },
  { name: 'Sponsor IV', amount: '' },
  { name: 'Sponsor V', amount: '' },
  { name: 'Sponsor VI', amount: '' },
];
