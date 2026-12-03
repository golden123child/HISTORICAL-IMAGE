import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo';
import PlatformControls from '../components/PlatformControls';
import { useSession } from '../hooks/useSession';
import { supabase } from '../lib/supabase';

type Access = 'checking' | 'allowed' | 'denied' | 'error';
const card = 'rounded-2xl border border-border bg-white p-6 sm:p-7';
const link = 'mt-5 inline-flex rounded-lg bg-olive px-4 py-2.5 text-sm font-semibold text-white hover:bg-olive-light';

export default function AdminPage() {
  const { session, loading } = useSession();
  const [result, setResult] = useState<{ userId: string; access: Access } | null>(null);
  const access: Access = result && result.userId === session?.user.id ? result.access : 'checking';
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setResult(null);
    if (session?.user.id && supabase) {
      const userId = session.user.id;
      void supabase.rpc('hi_is_platform_admin').then(({ data, error }) => {
        if (active) setResult({ userId, access: error ? 'error' : data === true ? 'allowed' : 'denied' });
      }, () => { if (active) setResult({ userId, access: 'error' }); });
    }
    return () => { active = false; };
  }, [session?.user.id, retry]);

  return <main className="min-h-screen bg-[#f7f6f5] px-4 py-8 text-charcoal sm:px-7 sm:py-12"><div className="mx-auto max-w-6xl">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-7"><BrandLogo/><nav aria-label="Administration navigation" className="flex gap-5 text-sm"><Link className="underline underline-offset-4" to="/account">My account</Link><Link className="underline underline-offset-4" to="/">Home</Link></nav></header>
    <div className="py-10 sm:py-14"><p className="text-xs font-bold uppercase tracking-widest text-olive">Fieldwork Africa · Administration</p><h1 className="mt-3 font-serif text-4xl sm:text-5xl">Your administration area</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">A separate place to manage research and platform settings. Access to each tool is controlled by your role.</p></div>
    {loading ? <p role="status">Checking your session…</p> : !supabase ? <section className={card}><h2 className="font-semibold">Connection needed</h2><p className="mt-2 text-sm text-muted">The service is not configured in this environment.</p></section> : !session ? <section className={card}><h2 className="font-serif text-2xl">Administrator sign in</h2><p className="mt-2 text-sm text-muted">Sign in with an account that has been granted platform administrator access. Creating an account does not grant access.</p><Link className={link} to="/account?returnTo=%2Fadmin">Sign in</Link></section> : access === 'checking' ? <p role="status">Checking administrator access…</p> : access === 'error' ? <section className={card}><h2 className="font-semibold">Unable to check access</h2><p role="alert" className="mt-2 text-sm text-muted">Please try again. No administrative controls are available until access is verified.</p><button type="button" className={link} onClick={() => setRetry(n => n + 1)}>Try again</button></section> : access === 'denied' ? <section className={card}><h2 className="font-serif text-2xl">Access restricted</h2><p className="mt-2 text-sm text-muted">This account is not a platform administrator. Ask an existing administrator to arrange access. Organization managers can use the research workspace.</p><Link className={link} to="/workspace">Go to research workspace</Link></section> : <>
      <div className="grid gap-5 md:grid-cols-3">
        <section className={card}><p className="text-xs font-bold uppercase tracking-widest text-olive">01 · Research</p><h2 className="mt-4 font-serif text-2xl">Surveys &amp; responses</h2><p className="mt-3 text-sm leading-6 text-muted">Create surveys, manage your organization’s projects and review responses. Organization permissions still apply.</p><Link className={link} to="/workspace">Open workspace →</Link></section>
        <section className={card}><p className="text-xs font-bold uppercase tracking-widest text-olive">02 · Governance</p><h2 className="mt-4 font-serif text-2xl">Consent &amp; legal</h2><p className="mt-3 text-sm leading-6 text-muted">Publish versioned consent, privacy and terms documents. Review the wording before publishing.</p><Link className={link} to="/settings/legal">Manage documents →</Link></section>
        <section className={card}><p className="text-xs font-bold uppercase tracking-widest text-olive">03 · Rewards</p><h2 className="mt-4 font-serif text-2xl">Payment review</h2><p className="mt-3 text-sm leading-6 text-muted">Review reward records for organizations you manage. Payments are made outside this site.</p><Link className={link} to="/payments">Review rewards →</Link></section>
      </div>
      <PlatformControls key={session.user.id} />
      <section className="mt-6 rounded-2xl border border-border bg-white p-6"><h2 className="font-serif text-2xl">Still being built</h2><p className="mt-2 text-sm leading-6 text-muted">Question-by-question photo collection and AI checks are not live. This area does not yet provide user management, automated payments, or unrestricted access to every organization’s participant data.</p></section>
    </>}
  </div></main>;
}
