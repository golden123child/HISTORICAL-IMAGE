import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useSession } from '../hooks/useSession';

type Survey = { id: string; title: string; description: string; question: string };
type Response = { answer: string; status: 'draft' | 'submitted' };
const button = 'rounded-lg bg-olive px-5 py-2.5 text-sm font-semibold text-white hover:bg-olive-light disabled:opacity-50';

export default function ParticipatePage() {
  const { id = '' } = useParams();
  const { session, loading } = useSession();
  const [loadingSurvey, setLoadingSurvey] = useState(true);
  const [consented, setConsented] = useState(false);
  const [survey, setSurvey] = useState<Survey | null>(null);
  const [response, setResponse] = useState<Response | null>(null);
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (!supabase || !session?.user.id) return;
    setLoadingSurvey(true); setError('');
    const consentResult = await supabase.rpc('hi_has_current_consent');
    if (consentResult.error) { setError(consentResult.error.message); setLoadingSurvey(false); return; }
    setConsented(consentResult.data === true);
    if (!consentResult.data) { setSurvey(null); setResponse(null); setLoadingSurvey(false); return; }
    const [s, r] = await Promise.all([
      supabase.rpc('hi_get_active_survey', { p_survey: id }),
      supabase.from('hi_submissions').select('answer,status').eq('survey_id', id).eq('user_id', session.user.id).maybeSingle(),
    ]);
    if (s.error || r.error) setError((s.error || r.error)?.message || 'Unable to load survey.');
    else { setSurvey((s.data?.[0] as Survey | undefined) || null); setResponse(r.data as Response | null); setAnswer(r.data?.answer || ''); }
    setLoadingSurvey(false);
  }, [id, session?.user.id]);
  useEffect(() => { if (session?.user.id) void load(); }, [session?.user.id, load]);

  async function save(submit: boolean) {
    if (!supabase || !survey) return;
    setBusy(true); setError(''); setMessage('');
    const result = await supabase.rpc('hi_save_survey_response', { p_survey: id, p_answer: answer, p_submit: submit });
    if (result.error) setError(result.error.message);
    else { setResponse({ answer, status: submit ? 'submitted' : 'draft' }); setMessage(submit ? 'Thank you. Your response has been submitted.' : 'Draft saved to your account.'); }
    setBusy(false);
  }

  return <main className="min-h-screen bg-[#f7f6f5] px-4 py-10 sm:py-16"><div className="mx-auto max-w-2xl"><header className="mb-8"><p className="text-xs font-bold uppercase tracking-[.2em] text-olive">Fieldwork Africa</p><p className="mt-2 text-sm text-muted">A space for stories that matter.</p></header>
    <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Development feature. Please do not submit real personal or sensitive information.</div>
    {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
    {message && <div role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">{message}</div>}
    <section className="rounded-2xl border border-border bg-white p-6 shadow-sm sm:p-9">
      {loading || (session && loadingSurvey) ? <p className="text-muted">Loading…</p> : !supabase ? <><h1 className="font-serif text-3xl">Configuration needed</h1><p className="mt-3 text-sm text-muted">This environment is not connected to Supabase.</p></> : !session ? <><h1 className="font-serif text-3xl">Sign in to continue</h1><p className="mt-3 text-sm leading-6 text-muted">Your response is linked to your account. Sign in and review consent before opening the survey.</p><Link className={`${button} mt-6 inline-block`} to={`/account?returnTo=${encodeURIComponent(`/participate/${id}`)}`}>Go to account</Link></> : error ? <><h1 className="font-serif text-3xl">Unable to load survey</h1><button className={`${button} mt-5`} onClick={() => void load()}>Try again</button></> : !consented ? <><h1 className="font-serif text-3xl">Your consent comes first</h1><p className="mt-3 text-sm leading-6 text-muted">Please review the current consent statement before viewing or answering a survey. You can decline or withdraw consent in your account.</p><Link className={`${button} mt-6 inline-block`} to={`/account?returnTo=${encodeURIComponent(`/participate/${id}`)}`}>Review consent</Link></> : response?.status === 'submitted' ? <><p className="text-xs font-bold uppercase tracking-wider text-olive">Completed</p><h1 className="mt-2 font-serif text-3xl">Thank you for taking part</h1><p className="mt-3 text-sm text-muted">Your response has been submitted and cannot be edited in this release.</p></> : !survey ? <><h1 className="font-serif text-3xl">Survey unavailable</h1><p className="mt-3 text-sm leading-6 text-muted">This link may be invalid or the survey may be paused, closed or full. Please contact the research team.</p></> : <><p className="text-xs font-bold uppercase tracking-wider text-olive">Survey</p><h1 className="mt-2 font-serif text-4xl">{survey.title}</h1>{survey.description && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-muted">{survey.description}</p>}<div className="mt-8 border-t border-border pt-7"><label htmlFor="answer" className="block font-semibold">{survey.question}</label><textarea id="answer" value={answer} onChange={e => setAnswer(e.target.value)} maxLength={10000} rows={7} className="mt-3 w-full rounded-lg border border-border p-3 text-sm focus:outline-olive" placeholder="Write your response here" /><p className="mt-1 text-right text-xs text-muted">{answer.length} / 10,000</p><div className="mt-5 flex flex-wrap gap-3"><button disabled={busy || !answer.trim()} className={button} onClick={() => void save(true)}>Submit response</button><button disabled={busy} className="rounded-lg border border-border px-5 py-2.5 text-sm font-semibold disabled:opacity-50" onClick={() => void save(false)}>Save draft</button></div><p className="mt-4 text-xs text-muted">You can resume a saved draft while the survey remains active. Submitted responses are final.</p></div></>}
    </section><p className="mt-5 text-sm text-muted"><Link className="underline underline-offset-4" to="/account">Account and consent settings</Link></p>
  </div></main>;
}
