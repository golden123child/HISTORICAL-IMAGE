import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo';
import { supabase } from '../lib/supabase';
import './home.css';

type Survey = { id: string; title: string; description: string; amount: number | null; currency: string | null; reward_type: string | null };

export default function ProjectsPage() {
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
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
    <header className="home-header"><div className="home-wrap home-header-inner"><BrandLogo/><nav className="home-nav" aria-label="Main navigation"><Link to="/">Home</Link><Link className="home-nav-signin" to="/account">Sign in ↗</Link></nav></div></header>
    <main id="main" className="home-wrap home-section home-directory-page">
      <div className="home-section-heading"><div><p className="home-section-label">AVAILABLE RESEARCH</p><h1>Find a project<span className="home-red">.</span></h1></div><p>Every project is different. Read the details, then decide if you’d like to take part.</p></div>
      <div className="home-project-list">
        {status === 'loading' && <p role="status" className="home-directory-message">Loading projects…</p>}
        {status === 'error' && <p role="alert" className="home-directory-message">We couldn’t load the project directory. <button className="home-inline-button" onClick={() => setRetry(n => n + 1)}>Try again</button></p>}
        {status === 'ready' && surveys.length === 0 && <div className="home-empty"><div><p className="home-empty-label">PROJECT DIRECTORY</p><h3>No projects are currently listed.</h3><p>If a research team has shared a project link with you, you can open it directly.</p></div><Link to="/account" className="home-empty-link">Go to your account ↗</Link></div>}
        {status === 'ready' && surveys.map((survey, index) => <article key={survey.id} className="home-project-row"><span className="home-project-number">{String(index + 1).padStart(2, '0')}</span><div><p className="home-empty-label">AVAILABLE PROJECT</p><h3>{survey.title}</h3>{survey.description && <p className="home-project-description">{survey.description}</p>}<p className="home-reward">{survey.amount != null && Number(survey.amount) > 0 ? `${survey.currency} ${Number(survey.amount).toFixed(2)}${survey.reward_type ? ` · ${survey.reward_type.replaceAll('_', ' ')}` : ''}` : 'No reward listed'}</p></div><Link className="home-empty-link" to={`/participate/${survey.id}`}>View project ↗</Link></article>)}
      </div>
    </main>
  </div>;
}
