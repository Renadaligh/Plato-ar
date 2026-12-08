import { useEffect, useRef, useState } from 'react';
import Header from '../components/Header';
import RegisterDialog from './RegisterDialog';
import ScrollStory from './ScrollStory';
import ServersCoverflow from './ServersCoverflow';
import { SERVERS, SPONSORS, TOURNAMENT_DATE } from './config';
import './servers.css';

function useHash() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  // Clearing the hash the normal way (`location.hash = ''`) leaves an empty fragment, and an empty
  // fragment is "the top of the document" per the URL spec — every browser jumps the real page
  // scroll position to the very top when you do that, which is exactly why closing the coverflow or
  // the register dialog was dumping people back at the arena/hero instead of leaving them wherever
  // they were in the servers/sponsors section. history.replaceState edits the URL without
  // navigating or firing 'hashchange', so there's no scroll side effect — we just also update the
  // hash state ourselves since nothing will fire that event for us.
  const clearHash = () => {
    history.replaceState(null, '', window.location.pathname + window.location.search);
    setHash('');
  };
  return [hash, clearHash] as const;
}

const FONTS = 'https://fonts.googleapis.com/css2?family=Anton&family=Barlow:wght@400;500;600;700&display=swap';

const T = {
  ar: {
    kicker: 'الموسم الثاني', title: 'بطولة السيرفرات', lead: 'كل سيرفر يرسل أبطاله، والساحة تقرر من يحكم.',
    roadKicker: 'الطريق إلى الساحة', roadTitle: 'قاتل من أجل سيرفرك', roadBody: 'سجّل، اختر السيرفر اللي تمثله، واكسب مكانك بالساحة. الأماكن محدودة، لا تتأخر.',
    register: 'سجّل الآن', d: 'يوم', h: 'ساعة', m: 'دقيقة', s: 'ثانية', started: 'البطولة جارية الآن',
    arenaTitle: 'مرحبًا بك في الساحة', madeIt: 'وصلت', arenaBody: 'تعرّف على اللاعبين اللي بيحاربون لكل سيرفر، والرعاة وراء البطولة.',
    participantsH: 'المشاركون', participantsP: 'اللاعبون اللي يمثّلون كل سيرفر هذا الموسم.',
    teamsOfTwo: (n: number) => `${n} ${n === 1 ? 'فريق' : 'فرق'} من اثنين`,
    none: 'لسا ما فيه فرق معتمدة.',
    sponsorsH: 'برعاية', footer: 'بطولات بلاتو · الموسم الثاني',
    finalTitle: 'سيرفرك يحتاجك', finalBody: 'لا تكون المتفرج. سجّل الحين وكون وحد من الأبطال اللي يدافعون عن سيرفرهم بالساحة.',
  },
  en: {
    kicker: 'Season 2', title: 'Servers Tournament', lead: 'Every server sends its best, and the arena decides who rules.',
    roadKicker: 'The road to the arena', roadTitle: 'Fight for your server', roadBody: 'Sign up, pick the server you represent and earn your place in the arena. Spots are limited, so don’t wait.',
    register: 'Register now', d: 'Days', h: 'Hours', m: 'Min', s: 'Sec', started: 'The tournament is live',
    arenaTitle: 'Welcome to the arena', madeIt: 'You made it', arenaBody: 'Meet the players fighting for each server, and the sponsors behind the tournament.',
    participantsH: 'Participants', participantsP: 'The players representing each server this season.',
    teamsOfTwo: (n: number) => `${n} ${n === 1 ? 'team' : 'teams'} of 2`,
    none: 'No approved teams yet.',
    sponsorsH: 'Sponsored by', footer: 'Plato Tournaments · Season 2',
    finalTitle: 'Your server needs you', finalBody: "Don't just watch from the stands. Sign up now and become one of the fighters defending your server's name in the arena.",
  },
} as const;

function useCountdown(target: Date) {
  const [left, setLeft] = useState(() => target.getTime() - Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setLeft(target.getTime() - Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [target]);
  const done = left <= 0;
  const s = Math.max(0, Math.floor(left / 1000));
  return { done, days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), mins: Math.floor((s % 3600) / 60), secs: s % 60 };
}

type Teams = Record<string, { player1: string; player2: string }[]>;

/** Public "بطولة السيرفرات" / "Servers Tournament" page. Self-contained like /fear: own fonts, own scoped `.sv-` CSS
 *  (never `.st-`, which the bracket studio already owns), own chrome. Registers through POST /api/servers-tournament
 *  and reads live counts/participant names through GET /api/servers-tournament and /api/servers-tournament/participants. */
export default function ServersTournamentPage() {
  // This page always renders in English, regardless of the site's own language toggle — confirmed
  // decision (2026-12-08), not tied to useI18n()'s current lang. The ar/en copy in T and in
  // config.ts stays in place (RegisterDialog etc. still accept a lang prop), it's just never fed
  // anything but 'en' from here.
  const lang = 'en' as const;
  const ar = false;
  const t = T[ar ? 'ar' : 'en'];
  const cd = useCountdown(TOURNAMENT_DATE);
  const [dlgServer, setDlgServer] = useState<string | null>(null);
  const [teams, setTeams] = useState<Teams>({});
  const [hash, clearHash] = useHash();
  const pickerOpen = hash.startsWith('#servers');
  const pickerStart = hash.startsWith('#servers:') ? hash.slice('#servers:'.length) : undefined;
  const headerWrapRef = useRef<HTMLDivElement>(null);
  // Plain ref, not state: ScrollStory's rAF loop reads it every frame to force the outer, fading
  // header to opacity 0 while the coverflow (which has its own always-solid header) is open — so
  // the two never show at once if the coverflow is opened from the final CTA, where the outer one
  // would otherwise still be at full opacity.
  const suppressHeaderRef = useRef(false);
  useEffect(() => { suppressHeaderRef.current = pickerOpen; }, [pickerOpen]);
  // Whether the fading header currently shows its solid background + full wordmark: false over the
  // Hero/corridor/arena (stays the collapsed transparent look there), true once scrolled well into
  // Participants — reported by ScrollStory only on change, from the same zone-phase threshold its
  // opacity fade uses, so the two always agree and neither depends on raw window.scrollY.
  const [headerSolid, setHeaderSolid] = useState(false);

  useEffect(() => {
    if (!document.getElementById('sv-fonts')) {
      const l = document.createElement('link'); l.id = 'sv-fonts'; l.rel = 'stylesheet'; l.href = FONTS; document.head.appendChild(l);
    }
    const prev = document.title;
    document.title = ar ? 'بطولة السيرفرات' : 'Servers Tournament';
    return () => { document.title = prev; };
  }, [ar]);

  useEffect(() => {
    let live = true;
    fetch('/api/servers-tournament').then((r) => (r.ok ? r.json() : null)).then((j: { teams?: Teams } | null) => { if (live && j) setTeams(j.teams ?? {}); }).catch(() => undefined);
    return () => { live = false; };
  }, []);

  return (
    <div className="sv-root" dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      {/* The main site header: fixed, but its OPACITY is driven by ScrollStory's own rAF loop via
         headerRef — visible over the hero, faded out before the corridor/door-zoom/"welcome to the
         arena" beats (where a fully-opaque fixed header was visually fighting the pin), then faded
         back in once the real page content (participants onward) scrolls into view. Continuous and
         scroll-position-driven both ways, not a hard show/hide. Wrapped to out-stack the full-screen
         coverflow and register dialog too, for whenever it's the one currently visible. */}
      <div className="sv-hdr-boost" ref={headerWrapRef}>
        {/* Solid (background + full "Plato AR" wordmark, like the register/coverflow page's header)
           only once headerSolid flips true in the Participants zone; forceTransparent covers every
           other moment (Hero, corridor, arena), keeping the collapsed transparent-icon look there as
           before. forceSolid wins over forceTransparent in Header's own logic when true, so passing
           both together gives exactly this two-state switch. */}
        <Header page="tournament" forceLang="en" hideControls position="fixed" forceSolid={headerSolid} forceTransparent />
      </div>
      {/* sv-pin: ONE continuous sticky-background pin, ported from the ground-truth prototype's own
         `.pin`/`.stage`/`margin-bottom:-100%` trick — ScrollStory's stage (hero → corridor → door-
         zoom → arena) stays pinned behind not just its own 640svh track but everything below it too
         (welcome copy, participants, sponsors, final CTA, footer), which scroll up over it in normal
         flow. Previously this page re-pinned a SECOND, separate background just for the welcome/
         participants section, which (a) showed only the sky layer, not the full stands+floor
         composite, and (b) created a visible seam/reset where the first pin released and the second
         one began. Both are gone now — there is only ever the one pinned arena, exactly as the
         reference does it. */}
      <div className="sv-pin">
        <ScrollStory
          onRegister={() => { window.location.hash = 'servers'; }}
          headerRef={headerWrapRef}
          suppressHeaderRef={suppressHeaderRef}
          onHeaderSolidChange={setHeaderSolid}
          copy={{
            kicker: t.kicker, title: t.title, lead: t.lead,
            done: cd.done, days: cd.days, hours: cd.hours, mins: cd.mins, secs: cd.secs,
            d: t.d, h: t.h, m: t.m, s: t.s, started: t.started,
            register: t.register, arenaTitle: t.arenaTitle, madeIt: t.madeIt, arenaBody: t.arenaBody,
            roadKicker: t.roadKicker, roadTitle: t.roadTitle, roadBody: t.roadBody,
          }}
        />

        <div className="sv-zone">
          <div className="sv-wrap" id="sv-servers">
            <h2>{t.participantsH}</h2>
            <p className="sv-lead" style={{ margin: '14px 0 0', textAlign: 'start' }}>{t.participantsP}</p>
            <div className="sv-pgrid">
              {SERVERS.map((s) => {
                const pairs = teams[s.id] ?? [];
                return (
                  <div key={s.id} className="sv-pcard" style={{ '--c': s.color } as React.CSSProperties}>
                    <h3>{s.name[lang]}</h3>
                    <div className="sub">{t.teamsOfTwo(pairs.length)}</div>
                    {pairs.length ? (
                      <ol>
                        {pairs.map((p, i) => (
                          <li key={`${p.player1}-${p.player2}`}><b>{String(i + 1).padStart(2, '0')}</b><span dir="ltr">{p.player1} | {p.player2}</span></li>
                        ))}
                      </ol>
                    ) : (
                      <p className="empty">{t.none}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <section className="sv-section sv-sponsors">
            <div className="sv-wrap">
              <h2>{t.sponsorsH}</h2>
              <div className="sv-sponslist">
                {SPONSORS.map((sp) => (
                  <div key={sp.name}><b>{sp.name}</b>{sp.amount && <span>{sp.amount}</span>}</div>
                ))}
              </div>
            </div>
          </section>

          <section className="sv-section sv-finalcta">
            <div className="sv-wrap">
              <h2>{t.finalTitle}</h2>
              <p className="sv-lead">{t.finalBody}</p>
              <div className="sv-cta" style={{ justifyContent: 'center' }}>
                <button type="button" className="sv-b p" onClick={() => { window.location.hash = 'servers'; }}>{t.register}</button>
              </div>
            </div>
          </section>

          <p className="sv-foot">{t.footer}</p>
        </div>
      </div>

      {pickerOpen && (
        <ServersCoverflow
          lang={ar ? 'ar' : 'en'}
          initial={pickerStart}
          onClose={clearHash}
          onRegister={(id) => { clearHash(); setDlgServer(id); }}
        />
      )}

      {dlgServer && <RegisterDialog lang={ar ? 'ar' : 'en'} defaultServer={dlgServer} onClose={() => setDlgServer(null)} />}
    </div>
  );
}
