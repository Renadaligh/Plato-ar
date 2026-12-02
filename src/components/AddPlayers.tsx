import { useEffect, useRef, useState } from 'react';
import type { FormQ } from './RegForm';
import { readNames, splitNames } from '../data/importNames';
import { cleanPlayerName, idOnly, nameKey } from '../data/bracket';
import { ChipInput } from './ChipInput';
import { PencilIcon } from './icons';

/** Add players to a bracket without rebuilding it: type a name, or press + next to someone who registered. */
const T = {
  ar: { edNote: 'عدّل أي معرّف لحاله. القديم يروح والإجابات تبقى.', edMem: 'معرّفات اللاعبين (واحد بكل سطر)', replace: 'استبدال بلاعب جديد', repNote: 'يحل البديل مكان القديم في الشجرة. يُحذف معرّف القديم وإجاباته نهائياً.', repId: 'معرّف بلاتو الجديد', repTeam: 'اسم الفريق الجديد (اختياري)', repCap: 'معرّف قائد الفريق الجديد', repMem: 'معرّفات باقي اللاعبين (واحد في كل سطر)', repGo: 'استبدال', repAsk: (n: string) => `حذف سجل «${n}» ووضع البديل مكانه؟`, repErr: { required: 'عبّي كل الخانات', bad_id: 'اكتب المعرّف بالإنجليزي (حروف وأرقام و _ فقط)', duplicate: 'أحد المعرّفات مسجّل مسبقاً في هذه البطولة', duplicate_team: 'اسم الفريق مسجّل مسبقاً', duplicate_members: 'يوجد معرّف مكرر في القائمة' } as Record<string, string>, rename: 'تعديل الاسم', renSave: 'حفظ', renCancel: 'إلغاء', renEmpty: 'اكتب اسماً', renDup: 'هذا الاسم مستخدم عند شخص آخر', renFail: 'تعذّر حفظ الاسم', renOrig: 'المسجّل باسم', autoLbl: 'إضافة المسجّلين للشجرة تلقائيًا', autoOffNote: 'الإضافة يدوية: اضغط + بجانب الاسم ليدخل الشجرة (أو «إضافة الكل»).', outAll: 'إخراج الكل من الشجرة', outAllAsk: 'إخراج كل اللاعبين من الشجرة؟ يبقون في القائمة وترجّعهم بـ «إضافة الكل».', manual: 'يدوي', delManualAsk: 'حذف هذا اللاعب من القرعة؟', search: 'ابحث عن اسم…', az: 'ترتيب أبجدي', noMatch: 'لا يوجد اسم مطابق.', ph: 'اكتب الاسم واضغط مسافة', add: 'إضافة', autoNote: 'المسجّلون يُضافون إلى القرعة مباشرة. زر − يُخرج اللاعب من القرعة ويبقى تسجيله، وزر × يحذف التسجيل ويُخرجه من القرعة.', regs: 'المسجّلون', none: 'لم يسجّل أحد حتى الآن.', all: 'إضافة الكل', added: 'مضاف', unadd: 'إزالة من القرعة (التسجيل يبقى)', del: 'حذف', delAsk: 'حذف هذا التسجيل وإزالة اللاعب من القرعة؟ (مثلاً إذا انسحب)', refresh: 'تحديث', captain: 'القائد', m1: 'اسم ثم مسافة', m2: 'القائمة', m3: 'من ملف Excel', pastePh: 'اكتب أو الصق الأسماء، اسم في كل سطر', addList: 'إضافة القائمة', pickFile: 'اختر ملف Excel أو CSV', fileHint: 'يقرأ أول عمود فيه أسماء (xlsx أو csv أو txt). صف العنوان يُتجاهل.', fileBad: 'تعذّرت قراءة الملف، جرّب xlsx أو csv.', fileNone: 'لم يتم العثور على أسماء في الملف.', n: 'اسم', draftTitle: 'لم تبدأ القرعة بعد', draftBody: 'أضف لاعبَين على الأقل وتُبنى القرعة تلقائياً.', remove: 'حذف', dup1: 'هذا الاسم مضاف مسبقاً.', skip: (n: number) => `تم تجاهل ${n} اسم مكرر.` },
  en: { edNote: 'Edit any ID on its own. The old one is gone and the answers stay.', edMem: 'Players’ IDs (one per line)', replace: 'Replace with a new player', repNote: 'The replacement takes the old one’s place in the bracket. The old ID and answers are deleted for good.', repId: 'New Plato ID', repTeam: 'New team name (optional)', repCap: 'New team captain ID', repMem: 'Other players’ IDs (one per line)', repGo: 'Replace', repAsk: (n: string) => `Delete the record of “${n}” and put the replacement in its place?`, repErr: { required: 'Fill in all fields', bad_id: 'Write the ID in English (letters, numbers and _ only)', duplicate: 'An ID is already registered in this tournament', duplicate_team: 'This team name is already registered', duplicate_members: 'An ID is repeated in the list' } as Record<string, string>, rename: 'Edit name', renSave: 'Save', renCancel: 'Cancel', renEmpty: 'Type a name', renDup: 'This name is used by someone else', renFail: 'Could not save the name', renOrig: 'Registered as', autoLbl: 'Add participants to the bracket automatically', autoOffNote: 'Manual mode: press + next to a name to put it in the bracket (or “Add all”).', outAll: 'Take everyone out of the bracket', outAllAsk: 'Take all players out of the bracket? They stay in the list and “Add all” brings them back.', manual: 'Manual', delManualAsk: 'Remove this player from the bracket?', search: 'Search a name…', az: 'A–Z order', noMatch: 'No matching name.', ph: 'Type a name, press space', add: 'Add', autoNote: 'Participants are added to the bracket automatically. − takes a player out of the bracket and keeps the registration; × deletes the registration and removes the player from the bracket.', regs: 'Registered', none: 'Nobody registered yet.', all: 'Add all', added: 'Added', unadd: 'Remove from the bracket (the registration stays)', del: 'Delete', delAsk: 'Delete this registration and remove the player from the bracket? (e.g. the player withdrew)', refresh: 'Refresh', captain: 'Captain', m1: 'Name, then space', m2: 'List', m3: 'From Excel file', pastePh: 'Type or paste names, one per line', addList: 'Add the list', pickFile: 'Choose an Excel or CSV file', fileHint: 'Reads the first column that has names (xlsx, csv or txt). A header row is ignored.', fileBad: 'Could not read the file, try xlsx or csv.', fileNone: 'No names found in the file.', n: 'names', draftTitle: 'The bracket has not started', draftBody: 'Add at least two players and it is drawn automatically.', remove: 'Remove', dup1: 'This name is already in the list.', skip: (n: number) => `${n} duplicate name${n > 1 ? 's' : ''} skipped.` },
};
export const addTxt = (lang: 'ar' | 'en') => T[lang];

export interface RegRow { id: number; mode: string; plato_id: string; team_name: string; members: string; src?: 'join' | 'site' | 'manual'; created_at?: string; /** answers to the organiser's own questions (question id → answer) */ answers?: Record<string, string | string[]>; /** the name the organiser gave this registrant (the registered ID / team name stays as it was) */ rname?: string }
export const regBase = (r: RegRow) => (r.mode === 'team' ? r.team_name : r.plato_id).trim();
export const regName = (r: RegRow) => (r.rname?.trim() || regBase(r));

/**
 * Registrants go straight into the bracket (the organiser does not approve them: deleting one, or taking a player out of the bracket, is their decision).
 * Only registrations newer than the last SAVED bracket are added, so a player the organiser removed does not come back. The mark is committed when the bracket is saved.
 */
const pendingMarks = new Map<string, number>();
const markKey = (bracketId: string, src: string) => `elite-auto:${bracketId}:${src}`;
export function autoAddNew(bracketId: string, src: string, rows: RegRow[], players: string[], onAdd: (names: string[]) => void) {
  const key = markKey(bracketId, src);
  let mark = -1; try { const v = localStorage.getItem(key); if (v !== null && Number.isFinite(Number(v))) mark = Number(v); } catch { /* private mode */ }
  mark = Math.max(mark, pendingMarks.get(key) ?? -1);
  const fresh = rows.filter((r) => r.id > mark);
  if (!fresh.length) return;
  pendingMarks.set(key, Math.max(...rows.map((r) => r.id)));
  const have = new Set(players.map(nameKey));
  const names = fresh.map(regName).filter((n, i, a) => n && !have.has(nameKey(n)) && a.findIndex((x) => nameKey(x) === nameKey(n)) === i);
  if (names.length) onAdd(names);
}
/** Called after the bracket was saved: the auto-added registrants are now part of it for good. */
export function commitAutoAdds(bracketId: string) {
  for (const [k, v] of [...pendingMarks]) if (k.startsWith(`elite-auto:${bracketId}:`)) { try { localStorage.setItem(k, String(v)); } catch { /* private mode */ } pendingMarks.delete(k); }
}

const line = 'rounded-xl border bg-transparent px-3 py-2 text-[.9rem] outline-none focus:border-[#3d7bff]';
const btn = 'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-lg font-bold leading-none';

export function AddPlayerBar({ lang, onAdd, existing = [] }: { lang: 'ar' | 'en'; onAdd: (names: string[]) => void; existing?: string[] }) {
  const t = T[lang];
  /** Drops names already in the bracket (and repeats inside the batch); returns how many were skipped. */
  const fresh = (names: string[]) => { const have = new Set(existing.map(nameKey)); const out: string[] = []; for (const raw of names) { const n = idOnly(cleanPlayerName(raw)); const k = nameKey(n); if (k && !have.has(k)) { have.add(k); out.push(n); } } return { out, skipped: names.length - out.length }; };
  const [mode, setMode] = useState<'' | 'one' | 'list' | 'file'>('list'); // the paste-a-list box is open from the start and stays open
  const [chips, setChips] = useState<string[]>([]);
  const [txt, setTxt] = useState('');
  const [msg, setMsg] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const go = () => { if (!chips.length) return; const f = fresh(chips); if (!f.out.length) { setMsg(t.dup1); setChips([]); return; } onAdd(f.out); setChips([]); setMsg(f.skipped ? `+${f.out.length} · ${t.skip(f.skipped)}` : ''); };
  const addList = () => { const f = fresh(splitNames(txt)); if (!f.out.length) { if (f.skipped) setMsg(t.dup1); return; } onAdd(f.out); setTxt(''); setMsg(`+${f.out.length}${f.skipped ? ` · ${t.skip(f.skipped)}` : ''}`); };
  const pick = async (f?: File) => {
    if (!f) return;
    try { const names = await readNames(f); if (!names.length) { setMsg(t.fileNone); } else { const f = fresh(names); if (!f.out.length) setMsg(t.dup1); else { onAdd(f.out); setMsg(`+${f.out.length}${f.skipped ? ` · ${t.skip(f.skipped)}` : ''}`); } } } catch { setMsg(t.fileBad); }
    if (file.current) file.current.value = '';
  };
  const tab = (k: typeof mode, label: string) => <button key={k} type="button" className={`br-chip ${mode === k ? 'on' : ''}`} aria-pressed={mode === k} onClick={() => { setMode(k); setMsg(''); }}>{label}</button>;
  const bd = { borderColor: 'var(--glass-b)', color: 'var(--text)' };
  return (
    <div className="grid gap-2.5">
      <div className="br-chips rect">{tab('list', t.m2)}{tab('one', t.m1)}{tab('file', t.m3)}</div>
      {mode === 'one' && (
        <div className="flex min-w-0 items-start gap-2">
          <ChipInput idOnly className={`${line} min-w-0 flex-1 focus-within:border-[#3d7bff]`} style={bd} value={chips} onChange={setChips} placeholder={t.ph} ariaLabel={t.ph} onEnterEmpty={go} />
          <button type="button" className={btn} style={{ borderColor: 'rgba(143,178,255,.55)', background: 'rgba(61,123,255,.2)', color: 'var(--text)', width: 'auto', paddingInline: 14 }} disabled={!chips.length} onClick={go}>{t.add}{chips.length ? ` (${chips.length})` : ''}</button>
        </div>
      )}
      {mode === 'list' && (
        <div className="grid gap-2">
          <textarea className={`${line} min-h-[110px] w-full resize-y`} style={bd} dir="auto" placeholder={t.pastePh} value={txt} onChange={(e) => setTxt(e.target.value)} />
          <button type="button" className="justify-self-start rounded-full border px-4 py-2 text-[.85rem] font-bold" style={{ borderColor: 'rgba(143,178,255,.55)', background: 'rgba(61,123,255,.2)', color: 'var(--text)' }} disabled={!splitNames(txt).length} onClick={addList}>{t.addList}{splitNames(txt).length ? ` (${splitNames(txt).length})` : ''}</button>
        </div>
      )}
      {mode === 'file' && (
        <div className="grid gap-2">
          <input ref={file} type="file" hidden accept=".xlsx,.csv,.txt,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => void pick(e.target.files?.[0])} />
          <button type="button" className="justify-self-start rounded-full border px-4 py-2 text-[.85rem] font-bold" style={{ borderColor: 'rgba(143,178,255,.55)', background: 'rgba(61,123,255,.2)', color: 'var(--text)' }} onClick={() => file.current?.click()}>{t.pickFile}</button>
          <p className="text-[.78rem]" style={{ color: 'var(--muted)' }}>{t.fileHint}</p>
        </div>
      )}
      {msg && <span className="text-[.82rem]" style={{ color: 'var(--muted)' }} role="status">{msg}</span>}
    </div>
  );
}

/** Sign-up time (stored as UTC "YYYY-MM-DD HH:MM:SS") shown in the viewer's own time: date and time, 12-hour. */
const regTime = (iso: string, lang: 'ar' | 'en') => {
  const d = new Date(`${iso.replace(' ', 'T')}${/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? '' : 'Z'}`);
  return Number.isNaN(d.getTime()) ? iso.slice(0, 16) : d.toLocaleString(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true }); // always the Gregorian calendar (never Hijri), day first
};
export function RegistrantsPanel({ onReorder, lang, regs, players, onAdd, onRefresh, onDelete, onUnadd, onUnaddAll, bench = [], autoOn = true, onAuto, onRename, onReplace, qs = [] }: { qs?: FormQ[]; onReorder?: (from: string, to: string) => void; lang: 'ar' | 'en'; regs: RegRow[]; players: string[]; onAdd: (names: string[]) => void; onRefresh?: () => void; onDelete?: (r: RegRow) => void; onUnadd?: (name: string, keep?: boolean) => void; onUnaddAll?: (keep: string[]) => void; bench?: string[]; autoOn?: boolean; onAuto?: (on: boolean) => void; /** rename a person in the list: returns an error text when it could not be done */ onRename?: (r: RegRow, name: string) => Promise<string | void> | string | void; /** clean replacement of a registration by somebody else: returns an error code when it could not be done */ onReplace?: (r: RegRow, v: { platoId: string; teamName: string; members: string; keep?: boolean }) => Promise<string | void> | string | void }) {
  const t = T[lang];
  const [ed, setEd] = useState<{ k: string; v: string; err: string } | null>(null);
  const [rp, setRp] = useState<{ k: string; edit?: boolean; platoId: string; teamName: string; members: string; err: string; busy: boolean } | null>(null);
  const [q, setQ] = useState('');
  const [az, setAz] = useState(false);
  const have = new Set(players.map(nameKey));
  const todo = regs.map(regName).filter((n, i, a) => n && !have.has(nameKey(n)) && a.findIndex((x) => nameKey(x) === nameKey(n)) === i);
  // players typed in by hand (not from a registration) sit in the same list, so everybody is in one place
  const isReg = (n: string) => regs.some((r) => nameKey(regName(r)) === nameKey(n));
  const manualIn = players.filter((p) => !isReg(p));
  const manualOut = bench.filter((b) => !have.has(nameKey(b)) && !isReg(b));
  const manual: RegRow[] = onUnadd ? [...manualIn, ...manualOut].map((p, i) => ({ id: -(i + 1), mode: 'solo', plato_id: p, team_name: '', members: '', src: 'manual' as const })) : [];
  const todoAll = [...todo, ...manualOut];
  const all = [...regs, ...manual];
  const needle = nameKey(q);
  const seat = new Map(players.map((p, i) => [nameKey(p), i] as const));
  const seedSort = !!onReorder && !az;
  const ansText = (r: RegRow) => Object.entries(r.answers ?? {}).map(([id, v]) => `${qs.find((q) => q.id === id)?.t ?? ''} ${[v].flat().join(' ')}`).join(' ');
  const shown0 = all.filter((r) => !needle || nameKey(regName(r)).includes(needle) || nameKey(r.team_name ?? '').includes(needle) || nameKey(r.members ?? '').includes(needle) || nameKey(ansText(r)).includes(needle)).sort((a, b) => (az ? regName(a).localeCompare(regName(b), lang, { sensitivity: 'base', numeric: true }) : 0));
  const shown = seedSort ? [...shown0].sort((a, b) => (seat.get(nameKey(regName(a))) ?? 1e9) - (seat.get(nameKey(regName(b))) ?? 1e9)) : shown0;
  const rk = (r: RegRow) => `${r.src ?? ''}-${r.id}`;
  async function saveEd(r: RegRow) {
    if (!ed) return;
    const v = cleanPlayerName(ed.v.replace(/\s+/g, ' ')).slice(0, 40);
    const me = nameKey(regName(r));
    if (!v) { setEd({ ...ed, err: t.renEmpty }); return; }
    if (nameKey(v) === me && v === regName(r)) { setEd(null); return; }
    if (r.mode !== 'team' && r.src !== 'manual' && !/^[A-Za-z0-9_]+$/.test(v)) { setEd({ ...ed, err: t.repErr.bad_id }); return; }
    if ([...all.map(regName), ...players].some((x) => nameKey(x) === nameKey(v) && nameKey(x) !== me)) { setEd({ ...ed, err: t.renDup }); return; }
    const e = await onRename?.(r, v);
    if (e) setEd({ ...ed, err: e }); else setEd(null);
  }
  async function doReplace(r: RegRow) {
    if (!rp || rp.busy) return;
    if (!rp.edit && !window.confirm(t.repAsk(regName(r)))) return;
    setRp({ ...rp, busy: true, err: '' });
    const ids = rp.edit ? rp.members.split(/[\n,،;|]+/).map((v) => v.trim()).filter(Boolean) : [];
    const e = await onReplace?.(r, rp.edit ? { platoId: ids[0] ?? '', teamName: '', members: ids.slice(1).join('\n'), keep: true } : { platoId: rp.platoId.trim(), teamName: rp.teamName.trim(), members: rp.members.trim() });
    if (e) setRp({ ...rp, busy: false, err: t.repErr[e] ?? t.renFail }); else setRp(null);
  }
  // drag a name by its dots onto another name to trade their places in the tree
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const dragRef = useRef<string | null>(null), lpT = useRef(0), lpP = useRef<{ x: number; y: number } | null>(null), ulRef = useRef<HTMLUListElement>(null);
  // a finger held on a row for a moment picks it up (the list itself must not scroll while it is carried, so the touchmove listener is non-passive and is there before the touch starts)
  useEffect(() => {
    const el = ulRef.current; if (!el) return;
    const h = (e: TouchEvent) => { if (dragRef.current && e.cancelable) e.preventDefault(); };
    el.addEventListener('touchmove', h, { passive: false });
    return () => el.removeEventListener('touchmove', h);
  });
  const endDrag = (from: string | null, x: number, y: number) => {
    const to = rowAt(x, y); dragRef.current = null; setDragging(null); setOver(null);
    if (from && to && to !== from) { const a = players.find((p) => nameKey(p) === from), b = players.find((p) => nameKey(p) === to); if (a && b) onReorder?.(a, b); }
  };
  const rowAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-nk]')?.dataset.nk ?? null;
  return (
    <div className="grid gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap gap-2">
          {onRefresh && <button type="button" className="rounded-full border px-3 py-1 text-[.8rem] font-bold" style={{ borderColor: 'var(--glass-b)' }} onClick={onRefresh}>{t.refresh}</button>}
          {todoAll.length > 0 && <button type="button" className="rounded-full border px-3 py-1 text-[.8rem] font-bold" style={{ borderColor: 'rgba(143,178,255,.55)', background: 'rgba(61,123,255,.2)' }} onClick={() => onAdd(todoAll)}>{t.all} ({todoAll.length})</button>}
          {onUnaddAll && players.length > 0 && <button type="button" className="rounded-full border px-3 py-1 text-[.8rem] font-bold" style={{ borderColor: 'rgba(255,176,46,.55)', background: 'rgba(255,176,46,.14)' }} onClick={() => { if (window.confirm(t.outAllAsk)) onUnaddAll(manualIn); }}>{t.outAll}</button>}
        </span>
      </div>
      {onAuto && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-[.85rem] font-semibold">{t.autoLbl}</span>
          <button type="button" role="switch" aria-checked={autoOn} aria-label={t.autoLbl} className={`st-sw ${autoOn ? 'on' : ''}`} onClick={() => onAuto(!autoOn)}><i /></button>
        </div>
      )}
      {onAuto ? <p className="text-[.78rem]" style={{ color: 'var(--muted)' }}>{autoOn ? t.autoNote : t.autoOffNote}</p> : onDelete && regs.length > 0 && <p className="text-[.78rem]" style={{ color: 'var(--muted)' }}>{t.autoNote}</p>}
      {all.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} aria-label={t.search} className="min-w-0 flex-1 rounded-xl border bg-transparent px-3 py-1.5 text-[.85rem] outline-none focus:border-[#3d7bff]" style={{ borderColor: 'var(--glass-b)', color: 'var(--text)' }} />
          <button type="button" aria-pressed={az} className="rounded-full border px-3 py-1 text-[.8rem] font-bold" style={{ borderColor: az ? 'rgba(143,178,255,.55)' : 'var(--glass-b)', background: az ? 'rgba(61,123,255,.2)' : 'transparent' }} onClick={() => setAz((v) => !v)}>{t.az}</button>
        </div>
      )}
      {all.length === 0 ? <p className="text-[.85rem]" style={{ color: 'var(--muted)' }}>{t.none}</p> : shown.length === 0 ? <p className="text-[.85rem]" style={{ color: 'var(--muted)' }}>{t.noMatch}</p> : (
        <ul ref={ulRef} className="grid gap-1.5">
          {shown.map((r, i) => {
            const n = regName(r), done = have.has(nameKey(n)), canDrag = !!onReorder && done && !needle && !az;
            return (
              <li key={`${r.src ?? ''}-${r.id}`} data-nk={nameKey(n)} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-2 text-[.88rem]${canDrag ? ' reg-dr' : ''}`}
                onPointerDown={(e) => { if (e.pointerType !== 'touch' || !canDrag || (e.target as HTMLElement).closest('button,input,textarea,a,.reg-grip')) return; const k = nameKey(n); lpP.current = { x: e.clientX, y: e.clientY }; window.clearTimeout(lpT.current); lpT.current = window.setTimeout(() => { lpP.current = null; dragRef.current = k; setDragging(k); setOver(null); try { navigator.vibrate?.(12); } catch { /* no vibration */ } }, 380); }}
                onPointerMove={(e) => { if (e.pointerType !== 'touch') return; if (lpP.current && Math.hypot(e.clientX - lpP.current.x, e.clientY - lpP.current.y) > 8) { window.clearTimeout(lpT.current); lpP.current = null; } if (dragRef.current === nameKey(n)) setOver(rowAt(e.clientX, e.clientY)); }}
                onPointerUp={(e) => { if (e.pointerType !== 'touch') return; window.clearTimeout(lpT.current); lpP.current = null; if (dragRef.current === nameKey(n)) endDrag(dragRef.current, e.clientX, e.clientY); }}
                onPointerCancel={() => { window.clearTimeout(lpT.current); lpP.current = null; if (dragRef.current) { dragRef.current = null; setDragging(null); setOver(null); } }}
                onContextMenu={(e) => { if (canDrag && dragRef.current) e.preventDefault(); }} style={{ borderColor: over === nameKey(n) && dragging && dragging !== nameKey(n) ? '#3d7bff' : 'var(--glass-b)', opacity: dragging === nameKey(n) ? 0.5 : done && !onUnadd ? 0.6 : 1, background: over === nameKey(n) && dragging && dragging !== nameKey(n) ? 'rgba(61,123,255,.14)' : undefined }}>
                <div className="flex min-w-0 items-center gap-2">{onReorder && done && !needle && !az && <span className="reg-grip" role="button" aria-label={lang === 'ar' ? 'اسحب لتغيير المكان' : 'Drag to change the place'} title={lang === 'ar' ? 'اسحب لتغيير المكان' : 'Drag to change the place'} onPointerDown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setDragging(nameKey(n)); setOver(null); }} onPointerMove={(e) => { if (dragging === nameKey(n)) setOver(rowAt(e.clientX, e.clientY)); }} onPointerUp={(e) => { const to = rowAt(e.clientX, e.clientY); const from = dragging; setDragging(null); setOver(null); if (from && to && to !== from) { const a = players.find((p) => nameKey(p) === from), b = players.find((p) => nameKey(p) === to); if (a && b) onReorder(a, b); } }} onPointerCancel={() => { setDragging(null); setOver(null); }}>⠿</span>}<div className="min-w-0">{ed?.k === rk(r) ? (<div className="grid gap-1"><span className="flex items-center gap-1.5"><input autoFocus dir="auto" value={ed.v} maxLength={40} aria-label={t.rename} className="min-w-0 flex-1 rounded-lg border bg-transparent px-2 py-1 text-[.88rem] outline-none focus:border-[#3d7bff]" style={{ borderColor: 'var(--glass-b)', color: 'var(--text)' }} onChange={(e) => setEd({ ...ed, v: e.target.value, err: '' })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void saveEd(r); } else if (e.key === 'Escape') setEd(null); }} /><button type="button" className={btn} style={{ borderColor: 'rgba(46,204,140,.6)', background: 'rgba(46,204,140,.15)', color: 'var(--text)' }} aria-label={t.renSave} title={t.renSave} onClick={() => { void saveEd(r); }}>✓</button><button type="button" className={btn} style={{ borderColor: 'var(--glass-b)', color: 'var(--text)' }} aria-label={t.renCancel} title={t.renCancel} onClick={() => setEd(null)}>×</button></span>{ed.err && <small role="alert" style={{ color: '#ff6b7a' }}>{ed.err}</small>}</div>) : <b className="flex items-baseline gap-1.5">{done && onUnadd && <span style={{ color: '#2ecc8c' }}>✓</span>}{done && <span dir="ltr" className="min-w-[1.4em] text-center tabular-nums" style={{ color: 'var(--muted)' }}>{(seat.get(nameKey(n)) ?? i) + 1}</span>}<span dir="auto" className="min-w-0">{n}</span></b>}{r.rname && ed?.k !== rk(r) && <div dir="auto" className="truncate" style={{ color: 'var(--muted)', fontSize: '.74rem' }}>{t.renOrig}: {regBase(r)}</div>}{r.created_at && <small dir={lang === 'ar' ? 'rtl' : 'ltr'} className="ms-2 text-[.74rem] font-normal" style={{ color: 'var(--muted)' }}>{regTime(r.created_at, lang)}</small>}{r.mode === 'team' && <div dir="auto" className="truncate" style={{ color: 'var(--muted)', fontSize: '.78rem' }}>{t.captain}: {r.plato_id}{r.members ? ` · ${r.members.replace(/\n/g, '، ')}` : ''}</div>}</div></div>
                <div className="flex shrink-0 items-center gap-2">
                  
                  {onRename && ed?.k !== rk(r) && <button type="button" className={btn} style={{ borderColor: 'var(--glass-b)', color: 'var(--text)' }} aria-label={t.rename} title={t.rename} onClick={() => (r.mode === 'team' && onReplace && r.src !== 'manual' ? setRp(rp?.k === rk(r) && rp.edit ? null : { k: rk(r), edit: true, platoId: '', teamName: '', members: [r.plato_id, ...(r.members ?? '').split(/[\n,،;]+/)].map((v) => v.trim()).filter(Boolean).join('\n'), err: '', busy: false }) : setEd({ k: rk(r), v: n, err: '' }))}><PencilIcon className="h-4 w-4" /></button>}
                  {done ? (onUnadd
                    ? <button type="button" className={btn} style={{ borderColor: 'rgba(255,176,46,.55)', background: 'rgba(255,176,46,.14)', color: 'var(--text)' }} aria-label={t.unadd} title={t.unadd} onClick={() => onUnadd(n, r.src === 'manual')}>−</button>
                    : <span className="text-[.78rem] font-bold" style={{ color: '#2ecc8c' }}>✓ {t.added}</span>)
                    : <button type="button" className={btn} style={{ borderColor: 'rgba(143,178,255,.55)', background: 'rgba(61,123,255,.2)', color: 'var(--text)' }} aria-label={t.add} title={t.add} onClick={() => onAdd([n])}>+</button>}
                  {(onDelete || r.src === 'manual') && <button type="button" className={btn} style={{ borderColor: 'rgba(255,120,120,.5)', background: 'rgba(255,90,90,.14)', color: 'var(--text)' }} aria-label={t.del} title={t.del} onClick={() => { if (r.src === 'manual') { if (window.confirm(t.delManualAsk)) onUnadd?.(n, false); } else if (window.confirm(t.delAsk)) { onDelete?.(r); if (done) onUnadd?.(n); } }}>×</button>}
                </div>
                {rp?.k === rk(r) && (
                  <div className="grid basis-full gap-2 rounded-xl border p-2.5" style={{ borderColor: 'rgba(143,178,255,.4)', background: 'rgba(61,123,255,.07)' }}>
                    <small style={{ color: 'var(--muted)' }}>{rp.edit ? t.edNote : t.repNote}</small>
                    
                    
                    {r.mode === 'team' && <textarea dir="ltr" value={rp.members} maxLength={600} autoFocus={!!rp.edit} rows={rp.edit ? 5 : 3} placeholder={rp.edit ? t.edMem : t.repMem} aria-label={rp.edit ? t.edMem : t.repMem} className="rounded-lg border bg-transparent px-2 py-1.5 text-[.85rem] outline-none focus:border-[#3d7bff]" style={{ borderColor: 'var(--glass-b)', color: 'var(--text)' }} onChange={(e) => setRp({ ...rp, members: e.target.value, err: '' })} />}
                    {rp.err && <small role="alert" style={{ color: '#ff6b7a' }}>{rp.err}</small>}
                    <span className="flex gap-2"><button type="button" disabled={rp.busy} className="rounded-full border px-3 py-1 text-[.8rem] font-bold" style={{ borderColor: 'rgba(143,178,255,.55)', background: 'rgba(61,123,255,.2)' }} onClick={() => { void doReplace(r); }}>{rp.edit ? t.renSave : t.repGo}</button><button type="button" className="rounded-full border px-3 py-1 text-[.8rem] font-bold" style={{ borderColor: 'var(--glass-b)' }} onClick={() => setRp(null)}>{t.renCancel}</button></span>
                  </div>
                )}
                {r.answers && qs.some((q) => r.answers?.[q.id] !== undefined) && (
                  <details className="basis-full border-t pt-1.5 text-[.78rem]" style={{ borderColor: 'var(--glass-b)', color: 'var(--muted)' }}>
                    <summary className="cursor-pointer font-semibold">{lang === 'ar' ? 'الإجابات' : 'Answers'} ({qs.filter((q) => r.answers?.[q.id] !== undefined).length})</summary>
                    <dl className="m-0 mt-1 grid gap-0.5">
                      {qs.filter((q) => r.answers?.[q.id] !== undefined).map((q) => <div key={q.id} className="flex flex-wrap gap-x-1.5"><dt dir="auto" className="font-semibold">{q.t}:</dt><dd dir="auto" className="m-0" style={{ color: 'var(--text)', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{[r.answers?.[q.id]].flat().join('، ')}</dd></div>)}
                    </dl>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function DraftBox({ lang, players, onRemove }: { lang: 'ar' | 'en'; players: string[]; onRemove?: (i: number) => void }) {
  const t = T[lang];
  return (
    <div className="grid gap-2 rounded-xl border border-dashed p-4" style={{ borderColor: 'var(--glass-b)' }}>
      <b>{t.draftTitle}</b>
      <p className="text-[.85rem]" style={{ color: 'var(--muted)' }}>{t.draftBody}</p>
      {players.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {players.map((p, i) => <li key={`${p}-${i}`} dir="auto" className="rounded-full px-2.5 py-1 text-[.82rem]" style={{ background: 'var(--tc-pill, rgba(255,255,255,.08))' }}>{p}{onRemove && <button type="button" aria-label={t.remove} className="ms-1.5 opacity-70" onClick={() => onRemove(i)}>×</button>}</li>)}
        </ul>
      )}
    </div>
  );
}
