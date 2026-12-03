import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

type Overview = { organizations:number; surveys:number; active_surveys:number; submitted_responses:number };
type Survey = { id:string; organization_name:string; title:string; status:string; created_at:string };
type Audit = { id:number; actor_id:string; action:string; survey_id:string; reason:string; occurred_at:string };
const btn='rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-[#f7f6f5] disabled:opacity-50';

/** Platform-wide metadata and the emergency pause action; the server enforces admin access. */
export default function PlatformControls() {
 const [overview,setOverview]=useState<Overview|null>(null); const [surveys,setSurveys]=useState<Survey[]>([]); const [audit,setAudit]=useState<Audit[]>([]);
 const [more,setMore]=useState(false); const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [message,setMessage]=useState('');
 const [selected,setSelected]=useState<Survey|null>(null); const [reason,setReason]=useState(''); const sequence=useRef(0);
 const refresh=useCallback(async()=>{
  if(!supabase)return;const seq=++sequence.current;setLoading(true);setError('');
  const [o,s,a]=await Promise.all([supabase.rpc('hi_platform_overview'),supabase.rpc('hi_platform_surveys',{p_before:null,p_before_id:null}),supabase.from('hi_platform_control_audit').select('id,actor_id,action,survey_id,reason,occurred_at').order('id',{ascending:false}).limit(10)]);
  if(seq!==sequence.current)return;
  if(o.error||s.error||a.error){setOverview(null);setSurveys([]);setAudit([]);setMore(false);setError('Unable to load platform controls. Please try again.');}
  else {const rows=(s.data||[]) as Survey[];setOverview((o.data?.[0] as Overview|undefined)||null);setSurveys(rows.slice(0,50));setMore(rows.length>50);setAudit((a.data||[]) as Audit[]);}
  setLoading(false);
 },[]);
 useEffect(()=>{void refresh();return()=>{sequence.current++;};},[refresh]);
 async function loadMore(){if(!supabase||!surveys.length||busy)return;const seq=sequence.current;const last=surveys[surveys.length-1];setBusy(true);setError('');const {data,error}=await supabase.rpc('hi_platform_surveys',{p_before:last.created_at,p_before_id:last.id});if(seq!==sequence.current){setBusy(false);return;}if(error)setError('Could not load more surveys. Please try again.');else{const rows=(data||[]) as Survey[];setSurveys(prev=>[...prev,...rows.slice(0,50)]);setMore(rows.length>50);}setBusy(false);}
 async function pause(e:FormEvent){e.preventDefault();if(!supabase||!selected||busy)return;const trimmed=reason.trim();if(trimmed.length<10||trimmed.length>500){setError('Give a reason of 10 to 500 characters.');return;}if(!window.confirm(`Pause “${selected.title}”? New submissions will stop. The organization can resume it in its workspace.`))return;setBusy(true);setError('');setMessage('');try{const {error}=await supabase.rpc('hi_platform_pause_survey',{p_survey:selected.id,p_reason:trimmed});if(error)throw error;setSelected(null);setReason('');setMessage('Survey paused. This action was recorded in the platform audit.');await refresh();}catch{setError('Could not pause this survey. It may no longer be active, or your access may have changed. Refresh and try again.');}finally{setBusy(false);}}
 return <div className="mt-7 space-y-5"><section className="rounded-2xl border border-border bg-white p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-olive">Platform oversight</p><h2 className="mt-2 font-serif text-3xl">At a glance</h2><p className="mt-2 text-sm leading-6 text-muted">Platform totals and survey status. Individual responses and payment details remain restricted to authorized organizations.</p></div><button type="button" className={btn} disabled={loading||busy} onClick={()=>void refresh()}>Refresh</button></div>
 {loading&&<p role="status" className="mt-4 text-sm">Loading platform overview…</p>}{error&&<p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}{message&&<p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
 {overview&&<dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{([['Organizations',overview.organizations],['Surveys',overview.surveys],['Active surveys',overview.active_surveys],['Submitted responses',overview.submitted_responses]] as const).map(([label,value])=><div key={label} className="rounded-xl bg-[#f7f6f5] p-4"><dt className="text-xs text-muted">{label}</dt><dd className="mt-2 text-2xl font-semibold">{Number(value).toLocaleString()}</dd></div>)}</dl>}
 </section>
 <section className="rounded-2xl border border-border bg-white p-6"><h2 className="font-serif text-2xl">Surveys across the platform</h2><p className="mt-2 text-sm text-muted">Pause an active survey in an emergency. The organization retains control of resuming it. Every pause requires a reason and is recorded.</p>
 {!loading&&!error&&surveys.length===0&&<p className="mt-4 text-sm text-muted">No surveys yet.</p>}
 <ul className="mt-4 divide-y divide-border">{surveys.map(s=><li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-semibold">{s.title}</p><p className="mt-1 text-xs text-muted">{s.organization_name} · <span className="capitalize">{s.status}</span></p></div>{s.status==='active'&&<button type="button" className={btn} disabled={busy||loading} onClick={()=>{setSelected(s);setReason('');setError('');setMessage('');}}>Pause survey</button>}</li>)}</ul>
 {more&&<button type="button" className={`${btn} mt-3`} disabled={busy||loading} onClick={()=>void loadMore()}>{busy?'Loading…':'Load more surveys'}</button>}
 {selected&&<form className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4" onSubmit={pause}><h3 className="font-semibold">Pause {selected.title}</h3><label className="mt-3 block text-sm">Reason (recorded in the platform audit)<textarea className="mt-2 block w-full rounded-lg border border-border bg-white p-3" value={reason} onChange={e=>setReason(e.target.value)} minLength={10} maxLength={500} required rows={3}/></label><div className="mt-3 flex flex-wrap gap-2"><button className="rounded-lg bg-olive px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy}>Confirm pause</button><button type="button" className={btn} disabled={busy} onClick={()=>setSelected(null)}>Cancel</button></div></form>}
 </section>
 <section className="rounded-2xl border border-border bg-white p-6"><h2 className="font-serif text-2xl">Recent platform actions</h2><p className="mt-2 text-sm text-muted">Latest 10 emergency pauses. Legal and reward actions are recorded separately.</p>{!loading&&audit.length===0&&<p className="mt-4 text-sm text-muted">No platform pause actions yet.</p>}<ul className="mt-4 divide-y divide-border">{audit.map(a=><li key={a.id} className="py-3 text-sm"><p>Survey paused · {new Date(a.occurred_at).toLocaleString()}</p><p className="mt-1 whitespace-pre-wrap break-words text-muted">{a.reason}</p><p className="mt-1 break-all text-xs text-muted">Actor: {a.actor_id} · Survey: {a.survey_id}</p></li>)}</ul></section>
 </div>;
}
