import { useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { authErrorMessage } from '../../lib/auth-errors';
import { passwordRequirements, validNewPassword } from '../../lib/password-policy';

type Mode = 'login' | 'register' | 'reset' | 'magic' | 'resend';
const input = 'mt-1.5 w-full rounded-lg border border-border px-3 py-2.5 text-sm';
const btn = 'rounded-lg bg-olive px-5 py-2.5 text-sm font-semibold text-white hover:bg-olive-light disabled:opacity-50';
export function authRedirect(recovery = false, returnTo = '/'): string {
  const base = new URL(import.meta.env.BASE_URL, window.location.origin);
  const url = new URL('account', base);
  if (recovery) url.searchParams.set('mode', 'recovery');
  if (returnTo !== '/') url.searchParams.set('returnTo', returnTo);
  return url.href;
}
export default function AuthForm({returnTo, initialMode}: {returnTo: string; initialMode: 'login' | 'register'}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); if (!supabase) return;
    setError(''); setMessage('');
    if (mode === 'register' && !validNewPassword(password)) { setError(passwordRequirements); return; }
    setBusy(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else if (mode === 'register') {
        const { error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: authRedirect(false, returnTo) } });
        if (error) throw error;
        setMessage('If your account can be registered, check your inbox and spam folder for a confirmation link. You can request another link below.');
      } else if (mode === 'resend') {
        const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: authRedirect(false, returnTo) } });
        if (error) throw error;
        setMessage('If the address needs confirmation, a new link will be sent. Please check your inbox and spam folder.');
      } else if (mode === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: authRedirect(false, returnTo), shouldCreateUser: false } });
        if (error) throw error;
        setMessage('If an account exists, a sign-in link has been sent.');
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: authRedirect(true, returnTo) });
        if (error) throw error;
        setMessage('If an account exists, a password reset link has been sent.');
      }
      setPassword('');
    } catch (err) { setError(authErrorMessage(err)); }
    finally { setBusy(false); }
  }
  const labels: Record<Mode,string> = {login:'Sign in',register:'Create account',reset:'Reset password',magic:'Email me a sign-in link',resend:'Resend confirmation email'};
  return <section className="rounded-xl border border-border bg-white p-7 shadow-sm"><h2 className="font-serif text-3xl">{labels[mode]}</h2><p className="mt-2 text-sm text-muted">{mode === 'register' ? 'Verify your email to activate your account.' : mode === 'reset' || mode === 'magic' || mode === 'resend' ? 'We’ll send a secure link to your email.' : 'Access your account and surveys.'}</p>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}{message && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
    <form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-sm font-medium">Email<input className={input} type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>{(mode === 'login' || mode === 'register') && <label className="block text-sm font-medium">Password<input className={input} type="password" required minLength={mode === 'register' ? 6 : undefined} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} />{mode === 'register' && <span className="mt-1 block text-xs text-muted">{passwordRequirements}</span>}</label>}<button className={btn} disabled={busy}>{busy ? 'Please wait…' : labels[mode]}</button></form>
    <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-5 text-sm">{(['login','register','resend','magic','reset'] as Mode[]).filter(m => m !== mode).map(m => <button key={m} type="button" onClick={() => {setMode(m);setError('');setMessage('');setPassword('');}} className="text-olive underline underline-offset-4">{labels[m]}</button>)}</div>
  </section>;
}
