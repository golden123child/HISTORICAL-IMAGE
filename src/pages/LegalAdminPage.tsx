import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '../hooks/useSession';
import { supabase } from '../lib/supabase';
type Kind = 'consent' | 'privacy' | 'terms';
type Doc = { id:string; kind?:string; version:string; title:string; published_at:string };
const input = 'mt-1.5 w-full rounded-lg border border-border px-3 py-2.5 text-sm';
export default function LegalAdminPage() {
  const { session, loading } = useSession();
  const [allowed,setAllowed] = useState(false); const [checked,setChecked] = useState(false);
  const [kind,setKind] = useState<Kind>('consent'); const [version,setVersion] = useState(''); const [title,setTitle] = useState(''); const [body,setBody] = useState('');
  const [docs,setDocs] = useState<Doc[]>([]); const [busy,setBusy] = useState(false); const [error,setError] = useState(''); const [message,setMessage] = useState('');
  const load = useCallback(async () => {
    if (!supabase) return;
    const [permission, consent, other] = await Promise.all([supabase.rpc('hi_is_platform_admin'),supabase.from('hi_consent_versions').select('id,version,title,published_at').order('published_at',{ascending:false}),supabase.from('hi_legal_documents').select('id,kind,version,title,published_at').order('published_at',{ascending:false})]);
    if (permission.error || consent.error || other.error) setError((permission.error || consent.error || other.error)?.message || 'Could not load documents.');
    else { setAllowed(permission.data === true); setDocs([...(consent.data || []).map(d => ({...d,kind:'consent'})),...(other.data || [])].sort((a,b) => (b.published_at || '').localeCompare(a.published_at || ''))); }
    setChecked(true);
  },[]);
  useEffect(() => { if (session) void load(); else {setAllowed(false);setChecked(false);setDocs([]);} },[session?.user.id,load]);
  async function publish(e:FormEvent) {
    e.preventDefault(); if (!supabase || !allowed) return;
    if (!window.confirm(kind === 'consent' ? 'Publishing requires all participants to agree to this new version. Publish now?' : 'Publish this document version now?')) return;
    setBusy(true); setError(''); setMessage('');
    const result=await supabase.rpc('hi_publish_legal',{p_kind:kind,p_version:version,p_title:title,p_body:body});
    if (result.error) setError(result.error.message); else {setVersion('');setTitle('');setBody('');setMessage('Document published.');await load();}
    setBusy(false);
  }
  return <main className="min-h-screen bg-ivory-deep px-4 py-10"><div className="mx-auto max-w-4xl"><header className="mb-7"><p className="text-xs font-bold uppercase tracking-[.2em] text-olive">Fieldwork Africa</p><h1 className="mt-2 font-serif text-4xl">Legal document administration</h1><Link className="mt-3 inline-block text-sm text-olive underline" to="/workspace">Back to workspace</Link></header>
  {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>}{message && <p role="status" className="mb-4 rounded-lg bg-green-50 p-4 text-sm text-green-800">{message}</p>}
  {loading || (session && !checked) ? <p>Loading…</p> : !session ? <section className="rounded-xl bg-white p-7"><p>Sign in to manage documents.</p><Link className="mt-4 inline-block text-olive underline" to="/account">Sign in</Link></section> : !allowed ? <section className="rounded-xl bg-white p-7"><h2 className="font-serif text-2xl">Access restricted</h2><p className="mt-3 text-sm text-muted">Only a provisioned platform administrator can publish legal documents.</p></section> : <div className="grid gap-5 md:grid-cols-[1fr_300px]"><section className="rounded-xl border border-border bg-white p-6"><h2 className="font-serif text-3xl">Publish a new version</h2><p className="mt-2 text-sm text-muted">Published text is retained as a version. A new consent version requires participants to agree again.</p><form onSubmit={publish} className="mt-6 space-y-4"><label className="block text-sm font-medium">Document<select className={input} value={kind} onChange={e=>setKind(e.target.value as Kind)}><option value="consent">Consent</option><option value="privacy">Privacy policy</option><option value="terms">Terms and conditions</option></select></label><label className="block text-sm font-medium">Version<input className={input} required maxLength={100} value={version} onChange={e=>setVersion(e.target.value)} /></label><label className="block text-sm font-medium">Title<input className={input} required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)} /></label><label className="block text-sm font-medium">Document text<textarea className={input} required maxLength={20000} rows={12} value={body} onChange={e=>setBody(e.target.value)} /></label><button disabled={busy} className="rounded-lg bg-olive px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Publish version</button></form></section><aside className="rounded-xl border border-border bg-white p-6"><h2 className="font-serif text-2xl">Published versions</h2>{docs.length === 0 ? <p className="mt-3 text-sm text-muted">No documents published.</p> : <ul className="mt-4 space-y-4">{docs.map(d=><li key={`${d.kind}-${d.id}`} className="border-b border-border pb-3"><p className="text-xs font-semibold uppercase text-olive">{d.kind} · {d.version}</p><p className="mt-1 text-sm font-semibold">{d.title}</p><p className="mt-1 text-xs text-muted">{d.published_at ? new Date(d.published_at).toLocaleString() : 'Unpublished'}</p></li>)}</ul>}</aside></div>}</div></main>;
}
