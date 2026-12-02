import BrandLogo from '../components/BrandLogo';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import './home.css';

type Survey = { id: string; title: string; description: string; amount: number | null; currency: string | null; reward_type: string | null };

const steps = [
  { number: '01', title: 'Create your account', text: 'Sign up, verify your email and review the consent information before taking part.' },
  { number: '02', title: 'Choose a project', text: 'Read what the research involves and decide whether it is right for you.' },
  { number: '03', title: 'Take part', text: 'Answer at your own pace, save a draft and return to your account to see your activity.' },
];
const questions = [
  { q: 'How do I get started?', a: 'Create an account or sign in, review the current consent information, then choose an available project.' },
  { q: 'Who can participate?', a: 'Eligibility can differ between projects. Read each project’s information before you take part.' },
  { q: 'Will I be paid?', a: 'Some projects offer a reward and others do not. Where a reward is offered, its amount and conditions are set by the project. Payments are reviewed and made manually.' },
  { q: 'Can I save my progress?', a: 'Yes. You can save a draft response and return while that survey is still active. A submitted response is final.' },
  { q: 'Can I change my mind?', a: 'Participation is voluntary. You can review or withdraw your consent from your account.' },
];
function Arrow() { return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 12h15m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>; }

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

  return <div className="home">
    <a href="#main" className="home-skip">Skip to content</a>
    <header className="home-header"><div className="home-wrap home-header-inner">
      <BrandLogo/>
      <nav aria-label="Main navigation" className="home-nav">
        <a className="home-nav-desktop" href="#surveys">Projects</a>
        <a className="home-nav-desktop" href="#how-it-works">How it works</a>
        <a className="home-nav-desktop" href="#questions">FAQs</a>
        <Link className="home-nav-signin" to="/account">Sign in <span aria-hidden="true">↗</span></Link>
      </nav>
    </div></header>

    <main id="main">
      <section className="home-hero home-wrap" aria-labelledby="home-title">
        <div className="home-hero-copy">
          <p className="home-kicker"><span aria-hidden="true"/> A FIELDWORK AFRICA RESEARCH PLATFORM</p>
          <h1 id="home-title">Take part.<br/><em>Make it count.</em></h1>
          <p className="home-intro">Discover research projects, learn what’s involved, and take part in the ones that are right for you.</p>
          <div className="home-hero-actions"><a className="home-button home-button-red" href="#surveys">Explore projects <Arrow/></a><Link className="home-button home-button-outline" to="/account?mode=register">Create account <Arrow/></Link></div>
          <div className="home-hero-facts" aria-label="Participation at a glance">
            <div><strong>Online</strong><span>Take part from your device</span></div>
            <div><strong>Your choice</strong><span>Participation is voluntary</span></div>
            <div><strong>Rewards vary</strong><span>See each project’s details</span></div>
          </div>
        </div>
        <figure className="home-hero-figure">
          <div className="home-image-frame"><img src={`${import.meta.env.BASE_URL}images/archive-heritage.jpg`} alt="An archival photograph of two people" fetchPriority="high"/><div className="home-image-overlay"><span>FIELDWORK AFRICA</span><span>HISTORICAL IMAGES</span></div></div>
          <figcaption><span>Research starts with people.</span><span>Illustrative photograph</span></figcaption>
        </figure>
      </section>

      <section id="how-it-works" className="home-section home-wrap home-process" aria-labelledby="process-title">
        <div className="home-section-heading"><div><p className="home-section-label">HOW IT WORKS</p><h2 id="process-title">Three steps to take part<span className="home-red">.</span></h2></div><p>Know what to expect before you begin.</p></div>
        <div className="home-steps">{steps.map(step=><article key={step.number}><span className="home-step-number">{step.number}</span><h3>{step.title}</h3><p>{step.text}</p></article>)}</div>
      </section>

      <section id="surveys" className="home-section home-projects home-wrap" aria-labelledby="projects-title">
        <div className="home-section-heading"><div><p className="home-section-label">AVAILABLE RESEARCH</p><h2 id="projects-title">Find a project<span className="home-red">.</span></h2></div><p>Every project is different. Read the details, then decide if you’d like to take part.</p></div>
        <div className="home-project-list">
          {status==='loading' && <p role="status" className="home-directory-message">Loading projects…</p>}
          {status==='error' && <p role="alert" className="home-directory-message">We couldn’t load the project directory. <button className="home-inline-button" onClick={()=>setRetry(n=>n+1)}>Try again</button></p>}
          {status==='ready' && surveys.length===0 && <div className="home-empty"><div><p className="home-empty-label">PROJECT DIRECTORY</p><h3>No projects are currently listed.</h3><p>If a research team has shared a project link with you, you can open it directly.</p></div><Link to="/account" className="home-empty-link">Go to your account <Arrow/></Link></div>}
          {status==='ready' && surveys.length>0 && surveys.map((survey,index)=><article key={survey.id} className="home-project-row"><span className="home-project-number">{String(index+1).padStart(2,'0')}</span><div><p className="home-empty-label">AVAILABLE PROJECT</p><h3>{survey.title}</h3>{survey.description&&<p className="home-project-description">{survey.description}</p>}<p className="home-reward">{survey.amount!=null && Number(survey.amount)>0 ? `${survey.currency} ${Number(survey.amount).toFixed(2)}${survey.reward_type ? ` · ${survey.reward_type.replaceAll('_',' ')}` : ''}` : 'No reward listed'}</p></div><Link className="home-empty-link" to={`/participate/${survey.id}`}>View project <Arrow/></Link></article>)}
        </div>
      </section>

      <section id="about" className="home-about" aria-labelledby="about-title"><div className="home-wrap home-about-grid">
        <div className="home-about-copy"><p className="home-section-label">ABOUT THE RESEARCH</p><h2 id="about-title">What you’re<br/>taking part in<span className="home-red">.</span></h2><p>Fieldwork Africa connects people with research projects. Each project explains its questions, who can participate and whether a reward is offered.</p><p>Read the project details and consent information before deciding to take part. You can save a draft and return while a project is active.</p><Link to="/account" className="home-underlined-link">Manage your account <Arrow/></Link></div>
        <div className="home-about-image"><img src={`${import.meta.env.BASE_URL}images/archive-hero.jpg`} loading="lazy" alt="An archival group photograph"/><div className="home-image-caption"><span>PEOPLE &amp; PERSPECTIVES</span><span>Illustrative photograph</span></div></div>
      </div></section>

      <section id="questions" className="home-faq"><div className="home-wrap home-faq-grid"><div><p className="home-section-label">GOOD TO KNOW</p><h2>Questions,<br/>answered<span className="home-red">.</span></h2><p className="home-faq-intro">A few things worth knowing before you take part.</p></div><div className="home-questions">{questions.map(item=><details key={item.q}><summary>{item.q}<span aria-hidden="true">+</span></summary><p>{item.a}</p></details>)}</div></div></section>

      <section className="home-cta"><div className="home-wrap home-cta-inner"><div><p>READY TO GET STARTED?</p><h2>Ready to<br/><em>take part?</em></h2></div><div className="home-cta-actions"><Link className="home-button home-button-light" to="/account?mode=register">Create an account <Arrow/></Link><Link to="/account" className="home-cta-signin">Already have an account? Sign in ↗</Link></div></div></section>
    </main>
    <footer className="home-footer"><div className="home-wrap"><div className="home-footer-main"><div><BrandLogo/><p>Research that starts with people.</p></div><div className="home-footer-links"><a href="#surveys">Projects</a><Link to="/my-projects">My projects</Link><Link to="/workspace">Research workspace</Link><Link to="/legal/privacy">Privacy</Link><Link to="/legal/terms">Terms</Link></div></div><div className="home-footer-bottom"><span>FIELDWORK AFRICA</span><span>RESEARCH &amp; PARTICIPATION</span></div></div></footer>
  </div>;
}
