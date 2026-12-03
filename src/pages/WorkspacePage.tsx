import BrandLogo from '../components/BrandLogo';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import RewardConfig from '../components/RewardConfig';
import { useSession } from '../hooks/useSession';

type Org = { id: string; name: string };
type Survey = { id: string; organization_id: string; title: string; description: string; question: string; status: 'draft' | 'active' | 'paused' | 'closed' | 'archived'; max_participants: number | null; created_at: string; discoverable: boolean };
type Response = { id: string; answer: string; status: 'draft' | 'submitted'; submitted_at: string | null };
const input = 'w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm focus:outline-olive';
const button = 'rounded-lg bg-olive px-4 py-2.5 text-sm font-semibold text-white hover:bg-olive-light disabled:opacity-50';
const transitions: Record<Survey['status'], { status: Survey['status']; label: string }[]> = {
  draft: [{ status: 'active', label: 'Activate' }, { status: 'archived', label: 'Archive' }],
  active: [{ status: 'paused', label: 'Pause' }, { status: 'closed', label: 'Close' }],
  paused: [{ status: 'active', label: 'Resume' }, { status: 'closed', label: 'Close' }],
  closed: [{ status: 'active', label: 'Reopen' }, { status: 'archived', label: 'Archive' }],
  archived: [{ status: 'closed', label: 'Restore' }],
};

export default function WorkspacePage() {
  const { session, loading } = useSession();
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [orgId, setOrgId] = useState('');
  const [orgName, setOrgName] = useState('');
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [question, setQuestion] = useState('');
  const [maximum, setMaximum] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<Survey | null>(null);
  const [responses, setResponses] = useState<Response[]>([]);

  const loadOrgs = useCallback(async () => {
    if (!supabase) return;
    const result = await supabase.from('hi_organizations').select('id,name').order('created_at');
    if (result.error) { setError(result.error.message); return; }
    const list = result.data as Org[];
    setOrgs(list); setOrgId(current => list.some(o => o.id === current) ? current : list[0]?.id || '');
  }, []);
  const loadSurveys = useCallback(async (id: string) => {
    if (!supabase || !id) { setSurveys([]); return; }
    const result = await supabase.from('hi_surveys').select('id,organization_id,title,description,question,status,max_participants,created_at,discoverable').eq('organization_id', id).order('created_at', { ascending: false });
    if (result.error) setError(result.error.message); else setSurveys(result.data as Survey[]);
  }, []);
  useEffect(() => { if (session?.user.id) void loadOrgs(); else { setOrgs([]); setOrgId(''); setSurveys([]); } }, [session?.user.id, loadOrgs]);
  useEffect(() => { setSelected(null); setResponses([]); void loadSurveys(orgId); }, [orgId, loadSurveys]);

  async function createOrg(e: FormEvent) {
    e.preventDefault(); if (!supabase) return;
    setBusy(true); setError(''); setNotice('');
    const result = await supabase.rpc('hi_create_organization', { p_name: orgName.trim() });
    if (result.error) setError(result.error.message); else { setOrgName(''); await loadOrgs(); setOrgId(result.data as string); setNotice('Organization created.'); }
    setBusy(false);
  }
  async function createSurvey(e: FormEvent) {
    e.preventDefault(); if (!supabase || !orgId) return;
    setBusy(true); setError(''); setNotice('');
    const result = await supabase.rpc('hi_create_survey', { p_org: orgId, p_title: title, p_description: description, p_question: question, p_max: maximum ? Number(maximum) : null });
    if (result.error) setError(result.error.message); else { setTitle(''); setDescription(''); setQuestion(''); setMaximum(''); await loadSurveys(orgId); setNotice('Survey created as a draft.'); }
    setBusy(false);
  }
  async function changeStatus(s: Survey, status: Survey['status']) {
    if (!supabase) return;
    setBusy(true); setError(''); setNotice('');
    const result = await supabase.rpc('hi_set_survey_status', { p_survey: s.id, p_status: status });
    if (result.error) setError(result.error.message); else { await loadSurveys(orgId); setNotice(`${s.title}: ${status}.`); }
    setBusy(false);
  }
  async function changeVisibility(s: Survey) {
    if (!supabase) return;
    setBusy(true); setError(''); setNotice('');
    const result = await supabase.rpc('hi_set_survey_visibility', { p_survey: s.id, p_visible: !s.discoverable });
    if (result.error) setError(result.error.message); else { await loadSurveys(orgId); setNotice(s.discoverable ? 'Removed from public directory.' : 'Listed publicly while active.'); }
    setBusy(false);
  }
  async function viewResponses(s: Survey) {
    if (!supabase) return;
    setBusy(true); setError(''); setSelected(s); setResponses([]);
    const result = await supabase.from('hi_submissions').select('id,answer,status,submitted_at').eq('survey_id', s.id).order('created_at', { ascending: false });
    if (result.error) setError(result.error.message); else setResponses(result.data as Response[]);
    setBusy(false);
  }
  async function copyLink(s: Survey) {
    try { await navigator.clipboard.writeText(new URL(`participate/${s.id}`, new URL(import.meta.env.BASE_URL, window.location.origin)).href); setNotice('Survey link copied. The recipient must sign in and agree to the current consent.'); }
    catch { setError('Copy failed. Open the survey and copy its URL from the address bar.'); }
  }

  return <main className="min-h-screen bg-[#f7f6f5] text-charcoal"><div className="mx-auto max-w-6xl px-4 py-8 sm:px-7 sm:py-12">
    <header className="flex flex-wrap items-center justify-between gap-5 border-b border-border pb-7"><div><BrandLogo/><h1 className="mt-2 font-serif text-4xl sm:text-5xl">Survey workspace</h1><p className="mt-2 text-sm text-muted">Create thoughtful research. Keep your work organized.</p></div><nav className="flex flex-wrap gap-4 text-sm"><Link className="text-olive underline underline-offset-4" to="/admin">Admin area</Link><Link className="text-olive underline underline-offset-4" to="/payments">Payments</Link><Link className="text-olive underline underline-offset-4" to="/account">Account &amp; consent</Link><Link className="text-muted underline underline-offset-4" to="/settings/legal">Legal settings</Link></nav></header>
    <div className="my-5 rounded-xl border border-border bg-white px-4 py-3 text-sm text-muted">This workspace currently supports text-response surveys. Configure rewards on a draft and list it publicly when ready.</div>
    {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}{notice && <div role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">{notice}</div>}
    {loading ? <p className="text-muted">Loading workspace…</p> : !supabase ? <p>Configure Supabase to continue.</p> : !session ? <section className="rounded-2xl border border-border bg-white p-8"><h2 className="font-serif text-3xl">Welcome to your workspace</h2><p className="mt-2 text-sm text-muted">Sign in to manage surveys.</p><Link to="/account" className={`${button} mt-6 inline-block`}>Sign in</Link></section> :
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <aside className="space-y-5"><section className="rounded-2xl border border-border bg-white p-5"><p className="text-xs font-bold uppercase tracking-wider text-muted">Organization</p>{orgs.length > 0 ? <label className="mt-3 block text-sm">Current workspace<select className={`${input} mt-1`} value={orgId} onChange={e => setOrgId(e.target.value)}>{orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label> : <p className="mt-3 text-sm text-muted">Create your first organization to begin.</p>}<form onSubmit={createOrg} className="mt-5 space-y-3 border-t border-border pt-5"><label className="block text-sm font-medium">New organization<input className={`${input} mt-1.5`} value={orgName} onChange={e => setOrgName(e.target.value)} maxLength={120} required placeholder="Organization name" /></label><button disabled={busy} className={button}>Create organization</button></form></section><section className="rounded-2xl border border-border bg-white p-5"><p className="text-xs font-bold uppercase tracking-wider text-muted">This release</p><p className="mt-3 text-sm leading-6 text-muted">One text question per survey. Drafts can be listed in the shared directory. Drafts and final responses are stored in Supabase.</p></section></aside>
      <div className="space-y-6"><section className="rounded-2xl border border-border bg-white p-6"><div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-olive">Survey builder</p><h2 className="mt-2 font-serif text-3xl">Create a survey</h2></div><span className="self-start rounded-full bg-[#f7f6f5] px-3 py-1 text-xs text-muted">Starts as draft</span></div><form onSubmit={createSurvey} className="mt-5 grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium sm:col-span-2">Survey title<input className={`${input} mt-1.5`} value={title} onChange={e => setTitle(e.target.value)} maxLength={160} required placeholder="e.g. Your family stories" /></label><label className="block text-sm font-medium sm:col-span-2">Description <span className="font-normal text-muted">(optional)</span><textarea className={`${input} mt-1.5`} value={description} onChange={e => setDescription(e.target.value)} maxLength={2000} rows={2} /></label><label className="block text-sm font-medium sm:col-span-2">Question<textarea className={`${input} mt-1.5`} value={question} onChange={e => setQuestion(e.target.value)} maxLength={1000} required rows={2} placeholder="What would you like participants to tell you?" /></label><label className="block text-sm font-medium">Maximum participants <span className="font-normal text-muted">(optional)</span><input className={`${input} mt-1.5`} type="number" min={1} max={100000} value={maximum} onChange={e => setMaximum(e.target.value)} placeholder="No limit" /></label><div className="flex items-end"><button className={button} disabled={busy || !orgId}>Create draft</button></div></form></section>
      <section className="rounded-2xl border border-border bg-white p-6"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-olive">Your research</p><h2 className="mt-2 font-serif text-3xl">Surveys</h2></div><span className="text-sm text-muted">{surveys.length} total</span></div>{surveys.length === 0 ? <p className="mt-5 rounded-lg bg-[#f8f7f6] p-5 text-sm text-muted">No surveys yet. Create a draft to get started.</p> : <div className="mt-5 divide-y divide-border">{surveys.map(s => <article key={s.id} className="py-5 first:pt-0 last:pb-0"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold">{s.title}</h3><p className="mt-1 text-sm text-muted">{s.question}</p></div><span className="rounded-full bg-olive-pale px-3 py-1 text-xs font-semibold capitalize text-olive">{s.status}</span></div><p className="mt-2 text-xs text-muted">Limit: {s.max_participants ?? 'No limit'} · Created {new Date(s.created_at).toLocaleDateString()}</p><div className="mt-4 flex flex-wrap gap-2">{transitions[s.status].map(t => <button key={t.status} disabled={busy} onClick={() => void changeStatus(s,t.status)} className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold hover:bg-ivory-deep disabled:opacity-50">{t.label}</button>)}<button disabled={busy} onClick={() => void changeVisibility(s)} className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold">{s.discoverable ? 'Unlist from directory' : 'List in directory'}</button><button disabled={busy} onClick={() => void copyLink(s)} className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold">Copy link</button><button disabled={busy} onClick={() => void viewResponses(s)} className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold">View responses</button><Link className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold" to={`/participate/${s.id}`}>Open survey</Link></div>{s.status === 'draft' && <RewardConfig surveyId={s.id} discoverable={s.discoverable} onSaved={() => void loadSurveys(orgId)}/>}</article>)}</div>}</section>
      {selected && <section className="rounded-2xl border border-border bg-white p-6"><div className="flex justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-olive">Responses</p><h2 className="mt-2 font-serif text-3xl">{selected.title}</h2></div><button onClick={() => setSelected(null)} className="text-sm text-muted underline">Close</button></div><p className="mt-3 text-sm text-muted">{responses.length} draft or submitted response{responses.length === 1 ? '' : 's'}.</p><div className="mt-4 space-y-3">{responses.map(r => <article key={r.id} className="rounded-lg bg-[#f8f7f6] p-4"><p className="text-xs font-semibold uppercase text-muted">{r.status}{r.submitted_at && ` · ${new Date(r.submitted_at).toLocaleString()}`}</p><p className="mt-2 whitespace-pre-wrap text-sm">{r.answer || '(empty draft)'}</p></article>)}</div></section>}</div>
    </div>}
  </div></main>;
}
