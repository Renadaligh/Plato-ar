import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';

type Sponsor = { id: number; name: string; amount: string };
const path = '/admin/servers-tournament/sponsors';
export default function ServersSponsorsPanel({ k, ar, onAuthFail }: { k: string; ar: boolean; onAuthFail: () => void }) {
  const t = ar ? { title:'الرعاة', note:'أضف اسم الراعي ومساهمته كما ستظهر للزوار (بما في ذلك العملة أو الوحدة).', name:'اسم الراعي', amount:'المساهمة', add:'إضافة', edit:'تعديل', save:'حفظ', cancel:'إلغاء', remove:'حذف', empty:'لا يوجد رعاة بعد.', loading:'جارٍ التحميل…', error:'تعذّر تنفيذ العملية. حاول مرة أخرى.', confirm:'حذف هذا الراعي؟', refresh:'تحديث' } : { title:'Sponsors', note:'Enter the sponsor name and contribution as displayed to visitors (including currency or unit).', name:'Sponsor name', amount:'Contribution', add:'Add', edit:'Edit', save:'Save', cancel:'Cancel', remove:'Delete', empty:'No sponsors yet.', loading:'Loading…', error:'Action failed. Please try again.', confirm:'Delete this sponsor?', refresh:'Refresh' };
  const [rows,setRows] = useState<Sponsor[]>([]);
  const [draft,setDraft] = useState({name:'',amount:''});
  const [editing,setEditing] = useState<number|null>(null);
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError(false);
    try { setRows(await api<Sponsor[]>(path,{key:k})); }
    catch (e) { if (e instanceof Error && e.message==='401') onAuthFail(); else setError(true); }
    finally { setLoading(false); }
  },[k,onAuthFail]);
  useEffect(()=>{void load();},[load]);
  const reset = () => {setEditing(null);setDraft({name:'',amount:''});};
  const mutate = async (method:'POST'|'PUT'|'DELETE', payload:object) => {
    setBusy(true);setError(false);
    try {
      const r = await api<{ok:boolean;sponsors:Sponsor[]}>(path,{key:k,method,body:JSON.stringify(payload)});
      setRows(r.sponsors);reset();
    } catch(e) {if(e instanceof Error && e.message==='401') onAuthFail(); else setError(true);}
    finally {setBusy(false);}
  };
  const field='h-10 min-w-0 w-full rounded-xl border border-white/15 bg-white/[.06] px-3 text-[.9rem]';
  return <div className="rounded-2xl border border-white/10 p-4 space-y-3">
    <div className="flex items-center justify-between gap-2"><h3 className="font-extrabold">{t.title}</h3><button type="button" disabled={busy||loading} onClick={()=>void load()} className="rounded-lg border border-white/15 px-3 py-1 text-sm">{t.refresh}</button></div>
    <p className="text-[.85rem] opacity-70">{t.note}</p>
    <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();if(!busy&&!loading&&draft.name.trim()&&draft.amount.trim()) void mutate(editing===null?'POST':'PUT',{...draft,...(editing===null?{}:{id:editing})});}}>
      <label className="flex-1 min-w-[10rem] text-sm">{t.name}<input required maxLength={100} value={draft.name} disabled={busy} onChange={e=>setDraft(d=>({...d,name:e.target.value}))} className={field}/></label>
      <label className="flex-1 min-w-[9rem] text-sm">{t.amount}<input required maxLength={80} value={draft.amount} disabled={busy} onChange={e=>setDraft(d=>({...d,amount:e.target.value}))} placeholder="500 SAR / 1,000 Coins" className={field}/></label>
      <button type="submit" disabled={busy||loading||!draft.name.trim()||!draft.amount.trim()} className="h-10 rounded-xl bg-[#2b3f9e] px-4 font-bold text-white disabled:opacity-50">{editing===null?t.add:t.save}</button>
      {editing!==null&&<button type="button" disabled={busy} onClick={reset} className="h-10 rounded-xl border border-white/20 px-3">{t.cancel}</button>}
    </form>
    {error&&<p role="alert" className="text-sm text-[#ff6b7a]">{t.error}</p>}
    {loading?<p role="status" className="text-center text-sm opacity-60">{t.loading}</p>:<ul className="space-y-2">
      {rows.map(s=><li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 px-3 py-2 text-sm"><span className="min-w-0 break-words"><b dir="auto">{s.name}</b> · <span className="font-bold text-[#d9aa69]" dir="auto">{s.amount}</span></span><div className="flex gap-3"><button type="button" disabled={busy} onClick={()=>{setEditing(s.id);setDraft({name:s.name,amount:s.amount});}} className="font-bold">{t.edit}</button><button type="button" disabled={busy} onClick={()=>{if(window.confirm(t.confirm))void mutate('DELETE',{id:s.id});}} className="font-bold text-[#ff6b7a]">{t.remove}</button></div></li>)}
      {!rows.length&&!error&&<li className="text-center text-sm opacity-60">{t.empty}</li>}
    </ul>}
  </div>;
}
