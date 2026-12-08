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
// `desc` is now shown ON the coverflow card itself (2-3 lines under the big server name), not just
// a one-line blurb below the carousel — so it's placeholder hype copy for now, not a real region
// description. Replace with real copy per server when ready.
export const SERVERS: ServerInfo[] = [
  { id: 'ar', name: { ar: 'العربي', en: 'Arabic' }, desc: { ar: 'فخورون، أشداء، وما يعرفون التراجع. هذا السيرفر يجيب أعلى صوت وأقوى لاعبين لكل معركة بالأرينا.', en: 'Fierce, proud and never backing down. This server brings the loudest crowd and the sharpest players to every fight in the arena.' }, leader: 'HAT', color: '#2b3f9e', light: '#f2c97a', badge: { bg: '#ffffff', fg: '#0a0a0a', border: '#ffffff' }, cardArt: 'ar' },
  { id: 'en', name: { ar: 'الإنجليزي', en: 'English' }, desc: { ar: 'الديار الأصلية لكل الفرق الناطقة بالإنجليزية. يلعبون بصوت عالي، بدقة، وما يطلعون من أي مباراة بدون قصة.', en: 'Home turf for the English-speaking squads. They show up loud, play sharp, and never leave a match without a story worth telling.' }, leader: 'Fear', color: '#a3263a', light: '#ffb3b8', badge: { bg: '#000000', fg: '#ffffff', border: '#ffffff' }, cardArt: 'en' },
  { id: 'in', name: { ar: 'الهندي', en: 'Desi' }, desc: { ar: 'الحماس هنا ما له حدود. كل مباراة تحس فيها إنها احتفال، وكل فوز يتحتفل فيه زي نهائي بطولة.', en: 'Passion runs deep here. Every match feels like a festival, and every single win gets celebrated like a championship final.' }, leader: 'Frequency', color: '#c46a1d', light: '#ffd08a', badge: { bg: '#90d24a', fg: '#ffffff', border: '#90d24a' }, cardArt: 'in' },
  { id: 'fr', name: { ar: 'الفرنسي', en: 'French' }, desc: { ar: 'أناقة على الورق، وقسوة داخل الأرينا. هذا السيرفر يلعب بأسلوب راقي وينهي المباراة بدقة عالية.', en: 'Elegant on paper, ruthless in the arena. This server plays with style and finishes every round with precision.' }, leader: 'To Be Assigned', color: '#1f7a62', light: '#a8f0d4', badge: { bg: '#c2a087', fg: '#ffffff', border: '#c2a087' }, cardArt: 'fr' },
  { id: 'es', name: { ar: 'الإسباني', en: 'Spanish' }, desc: { ar: 'طاقة عالية، لعب أسرع، وجمهور ما يسكت أبدًا. كل جولة عندهم تتحول لحفلة كاملة.', en: 'High energy, faster plays, and a crowd that never goes quiet. Every round here turns into a full celebration.' }, leader: 'To Be Assigned', color: '#c9a21d', light: '#ffe08a', badge: { bg: '#49597d', fg: '#ffffff', border: '#49597d' }, cardArt: 'es' },
  { id: 'tr', name: { ar: 'التركي', en: 'Turkish' }, desc: { ar: 'جريئون، سريعون، وما يخافون من أحد. هذا السيرفر يلعب وكأن الأرينا اتبنت لهم بالذات.', en: 'Bold, fast and fearless. This server fights like the arena was built just for them.' }, leader: 'To Be Assigned', color: '#7a3fa0', light: '#d6b8ff', badge: { bg: '#0b2266', fg: '#ffffff', border: '#0b2266' }, cardArt: 'tr' },
  { id: 'my', name: { ar: 'الماليزي', en: 'Malaysian' }, desc: { ar: 'هدوء قبل الصافرة، ثم لا يُوقفون. هذا السيرفر يجيب ثقة هادئة ونتائج عالية الصوت.', en: 'Calm until the whistle blows, then unstoppable. This server brings quiet confidence and loud results.' }, leader: 'To Be Assigned', color: '#1a8aa6', light: '#a8e2ff', badge: { bg: '#ec9ab1', fg: '#ffffff', border: '#ec9ab1' }, cardArt: 'ma' },
  { id: 'ir', name: { ar: 'الإيراني', en: 'Persian' }, desc: { ar: 'استراتيجيون، صبورون، وعينهم على كل التفاصيل. هذا السيرفر يدرس الأرينا كاملة قبل ما يتحرك.', en: 'Strategic, patient and sharp-eyed. This server studies the whole arena before it ever makes a move.' }, leader: 'To Be Assigned', color: '#6a9a2a', light: '#d2f0a0', badge: { bg: '#cb2e1f', fg: '#ffffff', border: '#cb2e1f' }, cardArt: 'pe' },
  { id: 'br', name: { ar: 'البرازيلي', en: 'Brazil' }, desc: { ar: 'كرة شارع وروح حفلة في نفس الوقت. هذا السيرفر يلعب بإحساس عالي وما يهدى حتى آخر ثانية.', en: 'Street-football flair with a carnival spirit. This server plays with pure feel and never cools down until the final second.' }, leader: 'To Be Assigned', color: '#159c4a', light: '#ffd93d', badge: { bg: '#d9bcf5', fg: '#ffffff', border: '#d9bcf5' }, cardArt: 'br' },
  { id: 'th', name: { ar: 'التايلندي', en: 'Thailand' }, desc: { ar: 'سريعون بالتكتيك وهادئون بالتنفيذ. هذا السيرفر يفاجئ خصومه بخطط ما يتوقعونها.', en: 'Quick tactics, calm execution. This server catches opponents off guard with plans they never see coming.' }, leader: 'To Be Assigned', color: '#b1182c', light: '#f4c430', badge: { bg: '#83c8ef', fg: '#ffffff', border: '#83c8ef' }, cardArt: 'th' },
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
