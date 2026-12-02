import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';

type Survey = { id: string; title: string; description: string; amount: number | null; currency: string | null; reward_type: string | null };

const steps = [
  { number: '01', title: 'Create your account', text: 'Sign up and take a moment to review the consent information before you begin.' },
  { number: '02', title: 'Take part', text: 'Explore the available research and follow the instructions for the project you choose.' },
  { number: '03', title: 'Track your reward', text: 'When a project offers a reward, follow its review and payment status in your account.' },
];
const questions = [
  { q: 'How do I get started?', a: 'Create an account or sign in, then review the consent information and choose an available survey.' },
  { q: 'Who can participate?', a: 'Each project may have its own eligibility requirements. Read its information before taking part.' },
  { q: 'How do rewards work?', a: 'Rewards vary by project. When offered, they are reviewed and paid manually by the research team; no automatic transfers are made.' },
  { q: 'Can I change my mind about consent?', a: 'Yes. You can review or withdraw your consent in your account.' },
];

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={diagonal ? 'M7 17 17 7M8 7h9v9' : 'M4 12h15M13 6l6 6-6 6'} strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export default function HomePage() {
  const location = useLocation();
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (location.hash === '#surveys') document.getElementById('surveys')?.scrollIntoView();
  }, [location.hash]);
  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) { setLoadError(true); return; }
      const { data, error } = await supabase.rpc('hi_public_survey_catalog');
      if (!active) return;
      if (error) setLoadError(true);
      else { setLoadError(false); setSurveys(data as Survey[]); }
    }
    void load();
    return () => { active = false; };
  }, [retry]);

  return <div className="overflow-x-hidden bg-[#faf9f7] text-charcoal">
    <header className="border-b border-[#e9e6e2] bg-[#faf9f7]">
      <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-5 sm:h-[76px] sm:px-7">
        <Link to="/" aria-label="Fieldwork Africa home" className="flex items-center gap-2.5">
          <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-olive text-xs font-bold tracking-tight text-white">F</span>
          <span className="text-[12px] font-bold uppercase leading-[1.1] tracking-[.14em] sm:text-[13px]">Fieldwork<br/><span className="text-olive">Africa</span></span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-4 text-sm font-medium sm:gap-8">
          <a href="#how-it-works" className="hidden text-charcoal-soft transition hover:text-olive md:inline">How it works</a>
          <a href="#about" className="hidden text-charcoal-soft transition hover:text-olive md:inline">About</a>
          <a href="#questions" className="hidden text-charcoal-soft transition hover:text-olive md:inline">FAQs</a>
          <Link to="/account" className="inline-flex min-h-10 items-center justify-center rounded-full border border-[#d6d0cb] px-5 text-xs font-semibold transition hover:border-charcoal hover:bg-white sm:px-6 sm:text-sm">Sign in <span className="ml-2" aria-hidden="true">↗</span></Link>
        </nav>
      </div>
    </header>

    <main>
      <section className="mx-auto grid max-w-6xl gap-8 px-5 pb-14 pt-6 sm:px-7 sm:pb-20 sm:pt-8 md:grid-cols-[1.03fr_.97fr] md:gap-12 lg:gap-16">
        <div className="md:pt-3 lg:pt-5">
          <p className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[.18em] text-olive"><span className="h-1.5 w-1.5 rounded-full bg-olive"/> A Fieldwork Africa project</p>
          <h1 className="mt-5 max-w-[620px] font-serif text-[3.4rem] leading-[.96] tracking-[-.035em] sm:text-[4.4rem] lg:text-[5.4rem]">Every story is <span className="italic text-olive">worth</span> remembering.</h1>
          <p className="mt-6 max-w-[470px] text-[15px] leading-7 text-[#625e5b] sm:text-base">The past lives in the stories we share. Take part in research that brings perspectives and memories into focus.</p>
          <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-8">
            <a href="#surveys" className="inline-flex min-h-12 items-center gap-8 rounded-full bg-olive px-6 text-sm font-semibold text-white transition hover:bg-olive-light">Participate <Arrow /></a>
            <a href="#how-it-works" className="inline-flex min-h-12 items-center gap-2 rounded-full px-4 text-sm font-semibold text-charcoal transition hover:text-olive">See how it works <span aria-hidden="true">↓</span></a>
          </div>
          <div className="mt-9 flex items-center gap-3 border-t border-[#e6e1dc] pt-5 text-xs leading-5 text-[#77706b] sm:mt-11"><span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#ddd6d0] text-olive">✳</span><p>Thoughtful research.<br/><span className="font-semibold text-charcoal">Stories that matter.</span></p></div>
        </div>
        <div className="relative overflow-hidden rounded-[18px] bg-[#e7e2dd] sm:rounded-[24px]">
          <img src={`${import.meta.env.BASE_URL}images/archive-hero.jpg`} alt="An archival group photograph" className="aspect-[1.12/1] h-full w-full object-cover object-center md:aspect-[.96/1]" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent px-6 pb-6 pt-20 text-white sm:px-8 sm:pb-8"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/80">A window into the past</p><p className="mt-2 max-w-xs font-serif text-2xl leading-tight sm:text-3xl">Moments become memories.<br/>Memories become history.</p></div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-6 bg-[#22201f] text-white"><div className="mx-auto max-w-6xl px-5 py-16 sm:px-7 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#ed9994]">The process</p><h2 className="mt-3 font-serif text-4xl tracking-[-.02em] sm:text-5xl">Taking part is simple.</h2></div><p className="max-w-xs text-sm leading-6 text-white/60">A few thoughtful steps to make your perspective part of the conversation.</p></div>
        <div className="mt-10 grid gap-7 md:grid-cols-3 md:gap-10">{steps.map(step => <article key={step.number} className="border-t border-white/25 pt-5"><div className="flex items-start justify-between"><span className="text-xs font-semibold tracking-wider text-[#ed9994]">{step.number} / 03</span><span aria-hidden="true" className="text-white/35"><Arrow diagonal /></span></div><h3 className="mt-8 font-serif text-[28px]">{step.title}</h3><p className="mt-2 max-w-xs text-sm leading-6 text-white/65">{step.text}</p></article>)}</div>
      </div></section>

      <section id="about" className="scroll-mt-6 mx-auto grid max-w-6xl items-center gap-8 px-5 py-16 sm:px-7 sm:py-20 md:grid-cols-2 md:gap-16"><div className="relative overflow-hidden rounded-[20px] bg-[#e9e4de]"><img src={`${import.meta.env.BASE_URL}images/archive-heritage.jpg`} loading="lazy" alt="An archival photograph of two people" className="aspect-[1.3/1] w-full object-cover"/><div className="absolute bottom-4 left-4 rounded-full bg-white/90 px-4 py-2 text-[10px] font-bold uppercase tracking-[.17em] text-charcoal">Past &amp; present</div></div><div><p className="text-[11px] font-bold uppercase tracking-[.2em] text-olive">Why it matters</p><h2 className="mt-4 max-w-lg font-serif text-4xl leading-[1.05] tracking-[-.02em] sm:text-5xl">History is made of <em className="text-olive">many voices.</em></h2><p className="mt-5 max-w-lg text-sm leading-7 text-[#625e5b] sm:text-base">Every perspective adds something to the bigger picture. Fieldwork Africa connects people and research, making space for stories and experiences that deserve to be heard.</p><a href="#surveys" className="mt-6 inline-flex items-center gap-3 border-b border-olive pb-1 text-sm font-semibold text-olive">Be part of it <Arrow /></a></div></section>

      <section id="surveys" className="scroll-mt-6 bg-[#f1ebe5]"><div className="mx-auto max-w-6xl px-5 py-16 sm:px-7 sm:py-20"><div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-end"><div><p className="text-[11px] font-bold uppercase tracking-[.2em] text-olive">Your story starts here</p><h2 className="mt-4 max-w-2xl font-serif text-4xl leading-[1.03] tracking-[-.025em] sm:text-5xl lg:text-6xl">Ready to be part of the story?</h2><p className="mt-5 max-w-xl text-sm leading-7 text-[#625e5b] sm:text-base">Create your account to get started, or sign in to continue where you left off. You can review project details and consent before taking part.</p></div><div className="flex flex-wrap gap-3"><Link to="/account?mode=register" className="inline-flex min-h-12 items-center gap-6 rounded-full bg-olive px-6 text-sm font-semibold text-white transition hover:bg-olive-light">Create account <Arrow /></Link><Link to="/account" className="inline-flex min-h-12 items-center rounded-full border border-[#a7a09a] px-6 text-sm font-semibold transition hover:border-charcoal hover:bg-white">Sign in</Link></div></div>
        {loadError && <p role="alert" className="mt-8 text-sm text-[#8e2424]">We couldn’t check the survey directory. <button className="font-semibold underline" onClick={() => setRetry(n => n + 1)}>Try again</button></p>}
        {surveys.length > 0 && <div className="mt-10 grid gap-4 border-t border-[#d9d0c7] pt-8 sm:grid-cols-2">{surveys.map(survey => <article key={survey.id} className="rounded-2xl bg-white p-6"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-olive">Available project</p><h3 className="mt-3 font-serif text-3xl">{survey.title}</h3>{survey.description && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted">{survey.description}</p>}{survey.amount != null && Number(survey.amount) > 0 && <p className="mt-4 text-sm font-semibold">{survey.currency} {Number(survey.amount).toFixed(2)} · {survey.reward_type?.replaceAll('_', ' ')}</p>}<Link className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-olive underline underline-offset-4" to={`/participate/${survey.id}`}>View project <Arrow /></Link></article>)}</div>}
      </div></section>

      <section id="questions" className="scroll-mt-6 mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-7 sm:py-20 md:grid-cols-[.8fr_1.2fr] md:gap-16"><div><p className="text-[11px] font-bold uppercase tracking-[.2em] text-olive">Good to know</p><h2 className="mt-4 font-serif text-4xl leading-tight tracking-[-.02em] sm:text-5xl">Questions,<br/><em className="text-olive">answered.</em></h2><p className="mt-4 max-w-xs text-sm leading-6 text-muted">A little more information before you get started.</p></div><div className="border-t border-[#dedad5]">{questions.map(item => <details key={item.q} className="group border-b border-[#dedad5] py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">{item.q}<span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#dedad5] text-xl font-normal text-olive group-open:rotate-45">+</span></summary><p className="max-w-xl pb-1 pt-3 text-sm leading-6 text-muted">{item.a}</p></details>)}</div></section>
    </main>
    <footer className="border-t border-[#e9e6e2] bg-white"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-5 py-8 sm:px-7"><div><p className="text-xs font-bold uppercase tracking-[.16em]">Fieldwork <span className="text-olive">Africa</span></p><p className="mt-2 text-xs text-muted">Stories worth preserving.</p></div><div className="flex flex-wrap gap-5 text-xs text-muted"><Link to="/legal/privacy" className="hover:text-olive">Privacy</Link><Link to="/legal/terms" className="hover:text-olive">Terms</Link><Link to="/workspace" className="hover:text-olive">Research workspace</Link></div></div></footer>
  </div>;
}
