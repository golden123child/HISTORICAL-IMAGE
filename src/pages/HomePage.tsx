import BrandLogo from '../components/BrandLogo';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';

type Survey = { id: string; title: string; description: string; amount: number | null; currency: string | null; reward_type: string | null };
const steps = [
  { number: '01', title: 'Create an account', text: 'Sign up, verify your email and review the consent information at your own pace.' },
  { number: '02', title: 'Choose a project', text: 'Explore the available surveys and follow the instructions for the project you choose.' },
  { number: '03', title: 'Track your progress', text: 'Return to your account to see your participation and any project rewards.' },
];
const questions = [
  { q: 'How do I get started?', a: 'Create an account or sign in, review the current consent information, then choose an available project.' },
  { q: 'Who can participate?', a: 'Eligibility can differ between projects. Read each project’s information before you take part.' },
  { q: 'Will I be paid?', a: 'Some projects offer a reward and others do not. Where a reward is offered, its amount and conditions are set by the project. Payments are reviewed and made manually.' },
  { q: 'Can I save my progress?', a: 'Yes. You can save a draft response and return while that survey is still active. A submitted response is final.' },
  { q: 'Can I change my mind?', a: 'Participation is voluntary. You can review or withdraw your consent from your account.' },
];
function Arrow() { return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 12h15m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>; }
const label = 'text-[11px] font-bold uppercase tracking-[.16em] text-olive';

export default function HomePage() {
  const location = useLocation();
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, [location.hash]);
  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) { setStatus('error'); return; }
      const { data, error } = await supabase.rpc('hi_public_survey_catalog');
      if (!active) return;
      if (error) setStatus('error'); else { setSurveys((data || []) as Survey[]); setStatus('ready'); }
    }
    setStatus('loading'); void load();
    return () => { active = false; };
  }, [retry]);

  return <div className="overflow-x-hidden bg-[#f8f7f5] text-charcoal">
    <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
    <header className="border-b border-[#e7e3df] bg-[#f8f7f5]"><div className="mx-auto flex h-[70px] max-w-6xl items-center justify-between gap-4 px-5 sm:h-20 sm:px-7">
      <BrandLogo/>
      <nav aria-label="Main navigation" className="flex items-center gap-4 text-sm font-medium sm:gap-7"><a href="#how-it-works" className="hidden text-[#55514e] hover:text-olive md:inline">How it works</a><a href="#about" className="hidden text-[#55514e] hover:text-olive md:inline">About</a><a href="#questions" className="hidden text-[#55514e] hover:text-olive md:inline">FAQs</a><Link to="/my-projects" className="hidden text-[#55514e] hover:text-olive lg:inline">My projects</Link><Link to="/account" className="rounded-full border border-[#d7d2cc] px-4 py-2.5 text-xs font-semibold transition hover:border-charcoal sm:px-5 sm:text-sm">Sign in <span aria-hidden="true" className="ml-1">↗</span></Link></nav>
    </div></header>
    <main id="main">
      <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-14 pt-12 sm:px-7 sm:pb-20 sm:pt-16 md:grid-cols-[1.08fr_.92fr] md:items-center md:gap-12 lg:gap-16">
        <div><p className={`${label} inline-flex items-center gap-2 rounded-full bg-[#f9e7e6] px-3 py-2`}><span className="h-1.5 w-1.5 rounded-full bg-olive"/> A Fieldwork Africa project</p>
          <h1 className="mt-6 max-w-xl font-serif text-[3.55rem] leading-[.93] tracking-[-.04em] sm:text-[5rem] lg:text-[6rem]">Share your story.<br/><em className="text-olive">Make it matter.</em></h1>
          <p className="mt-6 max-w-md text-[15px] leading-7 text-[#625e5b] sm:text-base">Take part in research that makes room for your experiences. Discover a project, understand what’s involved, and decide if it’s right for you.</p>
          <div className="mt-8 flex flex-wrap items-center gap-3"><a href="#surveys" className="inline-flex min-h-12 items-center justify-center gap-9 rounded-full bg-olive px-6 text-sm font-semibold text-white transition hover:bg-olive-light">Participate <Arrow/></a><Link to="/account" className="inline-flex min-h-12 items-center rounded-full border border-[#d7d2cc] px-6 text-sm font-semibold hover:border-charcoal">Sign in</Link></div>
          <div className="mt-10 grid grid-cols-3 gap-3 border-t border-[#e0dbd5] pt-5 sm:mt-12 sm:gap-6"><div><p className="text-sm font-bold sm:text-base">Your choice</p><p className="mt-1 text-xs leading-5 text-[#716b66]">Participation is voluntary</p></div><div><p className="text-sm font-bold sm:text-base">Your device</p><p className="mt-1 text-xs leading-5 text-[#716b66]">Take part online</p></div><div><p className="text-sm font-bold sm:text-base">Rewards vary</p><p className="mt-1 text-xs leading-5 text-[#716b66]">Details on each project</p></div></div>
        </div>
        <div className="relative overflow-hidden rounded-[22px] bg-[#dcd7d2]"><img src={`${import.meta.env.BASE_URL}images/archive-hero.jpg`} alt="A historical group photograph" className="aspect-[1.08/1] w-full object-cover md:aspect-[.93/1]"/><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-6 pb-6 pt-24 text-white sm:px-8 sm:pb-8"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/80">Stories worth preserving</p><p className="mt-2 max-w-xs font-serif text-3xl leading-tight">Every perspective adds to the picture.</p></div></div>
      </section>
      <section id="how-it-works" className="scroll-mt-6 border-y border-[#e7e3df] bg-white"><div className="mx-auto max-w-6xl px-5 py-16 sm:px-7 sm:py-20"><div className="max-w-xl"><p className={label}>The process</p><h2 className="mt-3 font-serif text-4xl tracking-[-.025em] sm:text-5xl">Three steps, start to finish.</h2><p className="mt-4 text-sm leading-6 text-muted sm:text-base">We’ll guide you through the essentials so you know what to expect.</p></div><div className="mt-9 grid gap-4 md:grid-cols-3">{steps.map(step=><article key={step.number} className="rounded-2xl border border-[#e8e4e0] bg-[#faf9f7] p-6 sm:p-7"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#f9e7e6] text-xs font-bold text-olive">{step.number}</span><h3 className="mt-7 text-xl font-semibold tracking-tight">{step.title}</h3><p className="mt-3 text-sm leading-6 text-muted">{step.text}</p></article>)}</div></div></section>
      <section id="about" className="scroll-mt-6 mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-7 sm:py-20 md:grid-cols-2 md:items-center md:gap-16"><div><p className={label}>About the research</p><h2 className="mt-3 max-w-lg font-serif text-4xl leading-[1.05] tracking-[-.025em] sm:text-5xl">What you’re actually doing.</h2><p className="mt-5 max-w-lg text-sm leading-7 text-muted sm:text-base">Fieldwork Africa brings people and research together. Each project explains the questions it asks and what participation involves, so you can make an informed choice.</p><div className="mt-7 space-y-5 border-t border-[#e0dbd5] pt-6"><div><h3 className="text-sm font-bold">Review before you begin</h3><p className="mt-1 text-sm leading-6 text-muted">Read the project information and consent statement before sharing your response.</p></div><div><h3 className="text-sm font-bold">Your participation, on your terms</h3><p className="mt-1 text-sm leading-6 text-muted">Save a draft, submit when you are ready, and manage consent from your account.</p></div></div></div><div className="relative overflow-hidden rounded-[22px] bg-[#e7e2dd]"><img src={`${import.meta.env.BASE_URL}images/archive-heritage.jpg`} loading="lazy" alt="An archival photograph of two people" className="aspect-[1.2/1] w-full object-cover"/><span className="absolute bottom-5 left-5 rounded-full bg-white px-4 py-2 text-[10px] font-bold uppercase tracking-[.15em]">Perspectives matter</span></div></section>
      <section id="surveys" className="scroll-mt-6 bg-[#292322] text-white"><div className="mx-auto max-w-6xl px-5 py-16 sm:px-7 sm:py-20"><div className="flex flex-wrap items-end justify-between gap-6"><div className="max-w-2xl"><p className="text-[11px] font-bold uppercase tracking-[.16em] text-[#ffb6b1]">Explore research</p><h2 className="mt-3 font-serif text-4xl tracking-[-.025em] sm:text-5xl">Find a project.</h2><p className="mt-4 max-w-lg text-sm leading-6 text-white/70 sm:text-base">Explore publicly listed projects below. Sign in to continue a project or manage your account.</p></div><Link to="/account?mode=register" className="inline-flex min-h-12 items-center gap-6 rounded-full bg-white px-6 text-sm font-semibold text-charcoal transition hover:bg-[#f3e5e3]">Create account <Arrow/></Link></div>
        {status==='loading' && <p role="status" className="mt-9 text-sm text-white/70">Loading projects…</p>}
        {status==='error' && <p role="alert" className="mt-9 text-sm text-white/80">We couldn’t load the project directory. <button className="font-semibold underline" onClick={()=>setRetry(n=>n+1)}>Try again</button></p>}
        {status==='ready' && surveys.length===0 && <div className="mt-9 rounded-2xl border border-white/15 p-6"><p className="font-semibold">No projects are currently listed.</p><p className="mt-2 text-sm leading-6 text-white/65">If a research team has shared a project link with you, you can open it directly.</p><Link to="/account" className="mt-4 inline-block text-sm font-semibold text-white underline underline-offset-4">Go to your account</Link></div>}
        {status==='ready' && surveys.length>0 && <div className="mt-9 grid gap-4 sm:grid-cols-2">{surveys.map(survey=><article key={survey.id} className="rounded-2xl bg-white p-6 text-charcoal"><p className={label}>Available project</p><h3 className="mt-3 font-serif text-3xl">{survey.title}</h3>{survey.description&&<p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted">{survey.description}</p>}<p className="mt-4 text-sm font-semibold">{survey.amount!=null && Number(survey.amount)>0 ? `${survey.currency} ${Number(survey.amount).toFixed(2)} · ${survey.reward_type?.replaceAll('_',' ')}` : 'No reward listed'}</p><Link className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-olive underline underline-offset-4" to={`/participate/${survey.id}`}>View project <Arrow/></Link></article>)}</div>}
      </div></section>
      <section id="questions" className="scroll-mt-6 mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-7 sm:py-20 md:grid-cols-[.8fr_1.2fr] md:gap-16"><div><p className={label}>Good to know</p><h2 className="mt-3 font-serif text-4xl tracking-[-.025em] sm:text-5xl">Questions, answered.</h2><p className="mt-4 max-w-xs text-sm leading-6 text-muted">A little more information before you get started.</p></div><div className="border-t border-[#dedad5]">{questions.map(item=><details key={item.q} className="group border-b border-[#dedad5] py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">{item.q}<span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#dedad5] text-xl font-normal text-olive group-open:rotate-45">+</span></summary><p className="max-w-xl pb-1 pt-3 text-sm leading-6 text-muted">{item.a}</p></details>)}</div></section>
      <section className="border-t border-[#e7e3df] bg-[#f2ece7]"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-12 sm:px-7"><div><p className={label}>Ready when you are</p><h2 className="mt-2 font-serif text-3xl sm:text-4xl">Be part of the story.</h2></div><div className="flex flex-wrap gap-3"><Link to="/account?mode=register" className="inline-flex min-h-12 items-center gap-6 rounded-full bg-olive px-6 text-sm font-semibold text-white hover:bg-olive-light">Create account <Arrow/></Link><Link to="/account" className="inline-flex min-h-12 items-center rounded-full border border-[#bcb3ac] px-6 text-sm font-semibold">Sign in</Link></div></div></section>
    </main>
    <footer className="bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-5 py-8 sm:px-7"><div><BrandLogo/><p className="mt-2 text-xs text-muted">Stories worth preserving.</p></div><div className="flex flex-wrap gap-5 text-xs text-muted"><Link to="/legal/privacy" className="hover:text-olive">Privacy</Link><Link to="/legal/terms" className="hover:text-olive">Terms</Link><Link to="/my-projects" className="hover:text-olive">My projects</Link><Link to="/workspace" className="hover:text-olive">Research workspace</Link></div></div></footer>
  </div>;
}
