import BrandLogo from '../components/BrandLogo';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import AuthForm from '../components/auth/AuthForm';
import { passwordRequirements, validNewPassword } from '../lib/password-policy';
import '../components/auth/auth.css';

type ConsentVersion = { id: string; version: string; title: string; body: string; published_at: string };
type ConsentEvent = { id: number; version_id: string; decision: 'agreed' | 'declined' | 'withdrawn'; recorded_at: string };
type Profile = { full_name: string; phone: string; gender: string; date_of_birth: string; country: string; state: string; city: string; address: string };
const emptyProfile: Profile = { full_name: '', phone: '', gender: '', date_of_birth: '', country: '', state: '', city: '', address: '' };
const inputClass = 'w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-charcoal focus:outline-olive';
const buttonClass = 'rounded-lg bg-olive px-5 py-2.5 text-sm font-semibold text-white hover:bg-olive-light disabled:opacity-50';

export default function AccountPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const requestedReturn = searchParams.get('returnTo') || '';
  const returnTo = /^\/participate\/[0-9a-f-]{36}$/i.test(requestedReturn) || ['/earnings', '/payments', '/workspace', '/my-projects', '/admin'].includes(requestedReturn) ? requestedReturn : '/';
  const [session, setSession] = useState<Session | null>(null);
  const sessionUserId = useRef<string | undefined>(undefined);
  sessionUserId.current = session?.user.id;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [recovery, setRecovery] = useState(searchParams.get('mode') === 'recovery');
  const [version, setVersion] = useState<ConsentVersion | null>(null);
  const [events, setEvents] = useState<ConsentEvent[]>([]);
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [profileExists, setProfileExists] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let mounted = true;
    void supabase.auth.getSession().then(({ data, error: authError }) => { if (mounted) { setSession(data.session); setError(authError?.message || ''); setLoading(false); } });
    const { data } = supabase.auth.onAuthStateChange((event, value) => { if (mounted) { setSession(value); if (event === 'PASSWORD_RECOVERY') setRecovery(true); } });
    return () => { mounted = false; data.subscription.unsubscribe(); };
  }, []);

  const refresh = useCallback(async (userId: string) => {
    if (!supabase) return;
    setReady(false);
    setError('');
    const [v, e, p] = await Promise.all([
      supabase.from('hi_consent_versions').select('id,version,title,body,published_at').not('published_at', 'is', null).lte('published_at', new Date().toISOString()).order('published_at', { ascending: false }).order('id', { ascending: false }).limit(1).maybeSingle(),
      supabase.from('hi_consent_events').select('id,version_id,decision,recorded_at').order('id', { ascending: false }).limit(50),
      supabase.from('hi_profiles').select('full_name,phone,gender,date_of_birth,country,state,city,address').eq('user_id', userId).maybeSingle(),
    ]);
    if (sessionUserId.current !== userId) return;
    const failure = v.error || e.error || p.error;
    if (failure) { setError(`Could not load your account: ${failure.message}`); setVersion(null); setEvents([]); setProfile(emptyProfile); return; }
    setVersion(v.data as ConsentVersion | null);
    setEvents((e.data || []) as ConsentEvent[]);
    setProfile(p.data ? { ...p.data, date_of_birth: p.data.date_of_birth || '' } : emptyProfile);
    setProfileExists(!!p.data);
    setReady(true);
  }, []);

  useEffect(() => {
    if (session?.user.id) { void refresh(session.user.id); }
    else { setReady(false); setVersion(null); setEvents([]); setProfile(emptyProfile); }
  }, [session?.user.id, refresh]);

  const agreed = !!version && events[0]?.version_id === version.id && events[0]?.decision === 'agreed';
  const fields = [profile.full_name, session?.user.email || '', profile.phone, profile.gender, profile.date_of_birth, profile.country, profile.state, profile.city, profile.address];
  const completion = Math.round(fields.filter(value => value.trim()).length / fields.length * 100);

  async function updatePassword(event: FormEvent) {
    event.preventDefault(); if (!supabase) return;
    setError(''); setMessage('');
    if (!validNewPassword(newPassword)) { setError(passwordRequirements); return; }
    setBusy(true);
    const { error: failure } = await supabase.auth.updateUser({ password: newPassword });
    if (failure) setError(failure.message); else { setNewPassword(''); setRecovery(false); setSearchParams(params => { params.delete('mode'); return params; }, { replace: true }); setMessage('Password updated.'); }
    setBusy(false);
  }

  async function signOut() {
    if (!supabase || signingOut) return;
    const client = supabase;
    setSigningOut(true); setError('');
    const reportFailure = async () => {
      try {
        const { data, error: sessionError } = await client.auth.getSession();
        if (!sessionError && !data.session) {
          setError('Signed out on this device, but the server could not confirm that your session was revoked. If you are concerned about security, reset your password.');
          return;
        }
      } catch { /* A session check failure cannot confirm local sign-out. */ }
      setError('Could not confirm sign-out. Please check your connection and try again.');
    };
    try {
      const { error: failure } = await client.auth.signOut({ scope: 'local' });
      if (failure) { await reportFailure(); return; }
      navigate('/', { replace: true });
    } catch { await reportFailure(); }
    finally { setSigningOut(false); }
  }

  async function recordDecision(decision: ConsentEvent['decision']) {
    if (!supabase || !version || !session) return;
    setBusy(true); setError(''); setMessage('');
    const result = await supabase.rpc('hi_record_consent', { p_version_id: version.id, p_decision: decision });
    if (result.error) setError(result.error.message);
    else { await refresh(session.user.id); setMessage(decision === 'agreed' ? 'Your choice has been recorded.' : 'Your choice has been recorded. Profile changes are unavailable.'); }
    setBusy(false);
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !session || !agreed) return;
    setBusy(true); setError(''); setMessage('');
    const values = { ...profile, date_of_birth: profile.date_of_birth || null };
    const result = profileExists
      ? await supabase.from('hi_profiles').update(values).eq('user_id', session.user.id).select('user_id').maybeSingle()
      : await supabase.from('hi_profiles').insert({ ...values, user_id: session.user.id }).select('user_id').maybeSingle();
    if (result.error) setError(result.error.message);
    else if (!result.data) setError('Profile was not saved. Your consent may have changed; refresh and try again.');
    else { setProfileExists(true); setMessage('Profile saved to your account.'); }
    setBusy(false);
  }

  if (!loading && !session && supabase) return <div className="auth-page"><header className="auth-header"><BrandLogo/><Link className="auth-home-link" to="/">← Back to home</Link></header><main className="auth-main">{error && <p role="alert" className="auth-card auth-alert-error">{error}</p>}<AuthForm returnTo={returnTo} initialMode={searchParams.get('mode') === 'register' ? 'register' : 'login'} /></main><footer className="auth-footer"><Link to="/legal/privacy">Privacy</Link><span>·</span><Link to="/legal/terms">Terms</Link></footer></div>;

  return <main className="min-h-screen bg-ivory-deep px-4 py-10 sm:py-16">
    <div className="mx-auto max-w-3xl">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div><BrandLogo/><h1 className="mt-2 font-serif text-4xl">Participant account</h1><p className="mt-2 text-sm text-muted">Manage your details, consent and participation.</p></div>
        {session && <button disabled={signingOut} className="text-sm font-semibold text-olive underline underline-offset-4 disabled:opacity-50" onClick={() => void signOut()}>{signingOut ? 'Signing out…' : 'Sign out'}</button>}
      </div>
      <p className="mb-5 text-sm"><Link to={returnTo} className="text-olive underline underline-offset-4">{returnTo === '/' ? '← Back to home' : returnTo.startsWith('/participate/') ? 'Return to survey' : 'Continue'}</Link></p>
      {session && !recovery && <section className="account-welcome"><div className="account-label">YOUR ACCOUNT</div><h2>Welcome back.</h2><p>Signed in as {session.user.email}</p><nav aria-label="Account links"><Link to="/my-projects">My projects →</Link><Link to="/earnings">Earnings →</Link><Link to="/workspace">Research workspace →</Link><Link to="/admin">Administration →</Link></nav></section>}
      <p className="mb-5 flex gap-4 text-xs text-muted"><Link className="underline" to="/legal/privacy">Privacy policy</Link><Link className="underline" to="/legal/terms">Terms and conditions</Link></p>
      
      {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
      {message && <div role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">{message}</div>}
      {loading ? <p className="text-muted">Loading account…</p> : !supabase ? <section className="rounded-xl border border-border bg-white p-7"><h2 className="text-xl font-semibold">Backend configuration needed</h2><p className="mt-2 text-sm text-muted">Set the public Supabase URL and publishable key, then rebuild the application.</p></section> : !session ?
        <AuthForm returnTo={returnTo} initialMode={searchParams.get('mode') === 'register' ? 'register' : 'login'} /> : recovery ? <section className="rounded-xl border border-border bg-white p-7"><h2 className="font-serif text-3xl">Choose a new password</h2><form onSubmit={updatePassword} className="mt-5 space-y-4"><label className="block text-sm font-medium">New password<input className={`${inputClass} mt-1.5`} type="password" minLength={6} required autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} /><span className="mt-1 block text-xs text-muted">{passwordRequirements}</span></label><button disabled={busy} className={buttonClass}>Update password</button></form></section> : !ready ? <section className="rounded-xl border border-border bg-white p-7"><p className="text-sm text-muted">{error ? 'Account data could not be loaded.' : 'Loading account data…'}</p>{error && <button className={`${buttonClass} mt-4`} onClick={() => void refresh(session.user.id)}>Try again</button>}</section> : !version ?
        <section className="rounded-xl border border-border bg-white p-7"><h2 className="text-xl font-semibold">Your account is ready.</h2><p className="mt-2 text-sm leading-6 text-muted">Research consent information is not available yet. You can explore your account, but you won’t be asked for profile details or be able to participate until it is published.</p></section> :
        <div className="space-y-5">
          <section className="rounded-xl border border-border bg-white p-6 shadow-sm sm:p-8"><p className="text-xs font-semibold uppercase tracking-[.15em] text-olive">Consent · version {version.version}</p><h2 className="mt-2 font-serif text-3xl">{version.title}</h2><p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-charcoal-soft">{version.body}</p>
            {agreed ? <div className="mt-5 flex flex-wrap items-center gap-3"><span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-800">Agreed</span><button disabled={busy} type="button" onClick={() => void recordDecision('withdrawn')} className="text-sm text-olive underline underline-offset-4 disabled:opacity-50">Withdraw consent</button></div> : <div className="mt-6 flex flex-wrap gap-3"><button disabled={busy} className={buttonClass} onClick={() => void recordDecision('agreed')}>I agree</button><button disabled={busy} className="rounded-lg border border-border px-5 py-2.5 text-sm font-semibold disabled:opacity-50" onClick={() => void recordDecision('declined')}>I do not agree</button></div>}
            {events.length > 0 && <details className="mt-6 border-t border-border pt-4 text-sm"><summary className="cursor-pointer font-medium">Consent history</summary><ul className="mt-3 space-y-2 text-muted">{events.map(e => <li key={e.id}>{e.decision} · {new Date(e.recorded_at).toLocaleString()} · version ID {e.version_id}</li>)}</ul></details>}
          </section>
          {agreed && <section className="rounded-xl border border-border bg-white p-6 shadow-sm sm:p-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.15em] text-olive">Your information</p><h2 className="mt-2 font-serif text-3xl">Participant profile</h2></div><span className="rounded-full bg-olive-pale px-3 py-1 text-xs font-semibold text-olive">{completion}% complete</span></div><p className="mt-2 text-sm text-muted">Only you can edit this profile. Completion is informational; verification is not available yet.</p>
            <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={saveProfile}>
              <label className="text-sm font-medium">Full name<input className={`${inputClass} mt-1.5`} maxLength={200} autoComplete="name" value={profile.full_name} onChange={e => setProfile({ ...profile, full_name: e.target.value })} /></label>
              <label className="text-sm font-medium">Email<input className={`${inputClass} mt-1.5 bg-gray-50`} type="email" value={session.user.email || ''} disabled /></label>
              <label className="text-sm font-medium">Phone number<input className={`${inputClass} mt-1.5`} type="tel" maxLength={40} autoComplete="tel" value={profile.phone} onChange={e => setProfile({ ...profile, phone: e.target.value })} /></label>
              <label className="text-sm font-medium">Gender<input className={`${inputClass} mt-1.5`} maxLength={100} value={profile.gender} onChange={e => setProfile({ ...profile, gender: e.target.value })} /></label>
              <label className="text-sm font-medium">Date of birth<input className={`${inputClass} mt-1.5`} type="date" autoComplete="bday" value={profile.date_of_birth} onChange={e => setProfile({ ...profile, date_of_birth: e.target.value })} /></label>
              <label className="text-sm font-medium">Country<input className={`${inputClass} mt-1.5`} maxLength={100} autoComplete="country-name" value={profile.country} onChange={e => setProfile({ ...profile, country: e.target.value })} /></label>
              <label className="text-sm font-medium">State or region<input className={`${inputClass} mt-1.5`} maxLength={100} autoComplete="address-level1" value={profile.state} onChange={e => setProfile({ ...profile, state: e.target.value })} /></label>
              <label className="text-sm font-medium">City<input className={`${inputClass} mt-1.5`} maxLength={100} autoComplete="address-level2" value={profile.city} onChange={e => setProfile({ ...profile, city: e.target.value })} /></label>
              <label className="text-sm font-medium sm:col-span-2">Address<input className={`${inputClass} mt-1.5`} maxLength={500} autoComplete="street-address" value={profile.address} onChange={e => setProfile({ ...profile, address: e.target.value })} /></label>
              <div className="sm:col-span-2"><button disabled={busy} className={buttonClass}>{busy ? 'Saving…' : 'Save profile'}</button></div>
            </form>
          </section>}
        </div>}
    </div>
  </main>;
}
