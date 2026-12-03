import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminIcon from '../components/AdminIcon';
import BrandLogo from '../components/BrandLogo';
import PlatformControls from '../components/PlatformControls';
import { useSession } from '../hooks/useSession';
import { supabase } from '../lib/supabase';

type Access = 'checking' | 'allowed' | 'denied' | 'error';
const card = 'rounded-2xl border border-[#e9e5e1] bg-white p-6 shadow-[0_8px_32px_rgba(40,27,20,0.035)] sm:p-7';
const link = 'mt-5 inline-flex items-center gap-2 rounded-lg bg-[#b9252d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#941c23]';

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

  return <main className="min-h-screen bg-[#f7f6f4] text-[#282421]"><a href="#admin-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to administration content</a>
    <header className="border-b border-[#e8e3df] bg-white"><div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8"><BrandLogo/><div className="flex items-center gap-4 sm:gap-6"><span className="hidden border-l border-[#e9e5e1] pl-5 text-xs font-semibold text-[#766f69] sm:block">Platform administration</span><nav aria-label="Administration navigation" className="flex items-center gap-4 text-sm font-medium"><Link className="text-[#625c57] hover:text-[#b9252d]" to="/">Home</Link><Link className="rounded-lg border border-[#e5dfda] px-3 py-2 text-[#3a3531] hover:bg-[#faf8f6]" to="/account">My account</Link></nav></div></div></header>
    <div id="admin-content" className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-8"><div className="flex flex-wrap items-end justify-between gap-4 py-8 sm:py-10"><div><p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.18em] text-[#b9252d]"><span className="h-1.5 w-1.5 rounded-full bg-[#b9252d]"/>Fieldwork Africa · Administration</p><h1 className="mt-2 text-3xl font-semibold tracking-[-.035em] sm:text-4xl">Your administration area</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#746d67]">A clear view of your platform, research and governance tools.</p></div>{session && access==='allowed' && <span className="inline-flex items-center gap-2 rounded-full border border-[#e8e1db] bg-white px-3 py-1.5 text-xs font-semibold text-[#615a53]"><AdminIcon name="shield" className="h-4 w-4 text-[#b9252d]"/>Administrator access verified</span>}</div>
    {loading ? <p role="status">Checking your session…</p> : !supabase ? <section className={card}><h2 className="font-semibold">Connection needed</h2><p className="mt-2 text-sm text-muted">The service is not configured in this environment.</p></section> : !session ? <section className={`${card} max-w-2xl`}><p className="text-xs font-bold uppercase tracking-widest text-[#b9252d]">Secure access</p><h2 className="mt-3 text-2xl font-semibold">Administrator sign in</h2><p className="mt-2 text-sm leading-6 text-muted">Sign in with an account that has been granted platform administrator access. Creating an account does not grant access.</p><Link className={link} to="/account?returnTo=%2Fadmin">Sign in <AdminIcon name="arrow"/></Link></section> : access === 'checking' ? <p role="status">Checking administrator access…</p> : access === 'error' ? <section className={`${card} max-w-2xl`}><h2 className="font-semibold">Unable to check access</h2><p role="alert" className="mt-2 text-sm text-muted">Please try again. No administrative controls are available until access is verified.</p><button type="button" className={link} onClick={() => setRetry(n => n + 1)}>Try again</button></section> : access === 'denied' ? <section className={`${card} max-w-2xl`}><h2 className="text-2xl font-semibold">Access restricted</h2><p className="mt-2 text-sm leading-6 text-muted">This account is not a platform administrator. Ask an existing administrator to arrange access. Organization managers can use the research workspace.</p><Link className={link} to="/workspace">Go to research workspace <AdminIcon name="arrow"/></Link></section> : <>
      <nav aria-label="Administration sections" className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-[#e9e5e1] bg-white p-1.5 text-sm font-semibold text-[#625c57]">{([['#overview','overview','Overview'],['#surveys','projects','Surveys'],['#activity','activity','Activity'],['#admin-tools','tools','Tools']] as const).map(([href,icon,label])=><a key={href} href={href} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 hover:bg-[#f8f5f3] hover:text-[#b9252d]"><AdminIcon name={icon}/>{label}</a>)}</nav>
      <PlatformControls key={session.user.id} />
      <section id="admin-tools" className="scroll-mt-4 pt-8"><div className="mb-4 flex items-end justify-between gap-4"><div><p className="text-[11px] font-bold uppercase tracking-[.16em] text-[#b9252d]">Quick access</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Administration tools</h2></div><p className="hidden text-xs text-[#827a73] sm:block">Access depends on your role</p></div><div className="grid gap-4 md:grid-cols-3">
        <section className={`${card} flex flex-col`}><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fbefed] text-[#b9252d]"><AdminIcon name="projects" className="h-5 w-5"/></span><h3 className="mt-5 text-lg font-semibold">Surveys &amp; responses</h3><p className="mt-2 flex-1 text-sm leading-6 text-muted">Manage your organization’s projects and review responses. Organization permissions still apply.</p><Link className="mt-5 inline-flex items-center gap-2 self-start text-sm font-semibold text-[#a32128] hover:underline" to="/workspace">Open workspace <AdminIcon name="arrow"/></Link></section>
        <section className={`${card} flex flex-col`}><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3f0ec] text-[#6a5d52]"><AdminIcon name="tools" className="h-5 w-5"/></span><h3 className="mt-5 text-lg font-semibold">Consent &amp; legal</h3><p className="mt-2 flex-1 text-sm leading-6 text-muted">Manage versioned consent, privacy and terms. Review the wording before publishing.</p><Link className="mt-5 inline-flex items-center gap-2 self-start text-sm font-semibold text-[#a32128] hover:underline" to="/settings/legal">Manage documents <AdminIcon name="arrow"/></Link></section>
        <section className={`${card} flex flex-col`}><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3f0ec] text-[#6a5d52]"><AdminIcon name="activity" className="h-5 w-5"/></span><h3 className="mt-5 text-lg font-semibold">Payment review</h3><p className="mt-2 flex-1 text-sm leading-6 text-muted">Review reward records for organizations you manage. Payments happen outside this site.</p><Link className="mt-5 inline-flex items-center gap-2 self-start text-sm font-semibold text-[#a32128] hover:underline" to="/payments">Review rewards <AdminIcon name="arrow"/></Link></section>
      </div></section>
      <section className="mt-6 rounded-xl border border-[#eadfd1] bg-[#fffaf4] p-5"><h2 className="text-sm font-semibold text-[#6e4f31]">Still being built</h2><p className="mt-1 text-sm leading-6 text-[#806a55]">Question-by-question photo collection and AI checks are not live. This area does not yet provide user management, automated payments, or unrestricted access to every organization’s participant data.</p></section>
    </>}
  </div></main>;
}
