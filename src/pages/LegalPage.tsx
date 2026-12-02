import { useEffect,useState } from 'react';
import { Link,useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
type Doc = {title:string;body:string;version:string;published_at:string};
export default function LegalPage() {
  const { kind } = useParams(); const [doc,setDoc]=useState<Doc|null>(null); const [loading,setLoading]=useState(true); const [error,setError]=useState('');
  useEffect(()=>{ let mounted=true; async function load(){ if (!supabase || (kind !== 'privacy' && kind !== 'terms')) {setLoading(false);return;} const r=await supabase.from('hi_legal_documents').select('title,body,version,published_at').eq('kind',kind).order('published_at',{ascending:false}).limit(1).maybeSingle(); if(mounted){if(r.error)setError(r.error.message);else setDoc(r.data);setLoading(false);}} void load(); return ()=>{mounted=false;};},[kind]);
  return <main className="min-h-screen bg-ivory-deep px-4 py-12"><article className="mx-auto max-w-3xl rounded-xl border border-border bg-white p-8"><Link to="/account" className="text-sm text-olive underline">Back to account</Link>{loading ? <p className="mt-5">Loading…</p> : error ? <p role="alert" className="mt-5 text-red-800">{error}</p> : doc ? <><h1 className="mt-6 font-serif text-4xl">{doc.title}</h1><p className="mt-2 text-xs text-muted">Version {doc.version} · {new Date(doc.published_at).toLocaleDateString()}</p><p className="mt-6 whitespace-pre-wrap text-sm leading-7">{doc.body}</p></> : <h1 className="mt-6 font-serif text-3xl">Document not available</h1>}</article></main>;
}
