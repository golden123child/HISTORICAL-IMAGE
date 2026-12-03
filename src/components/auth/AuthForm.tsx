import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { authErrorMessage } from '../../lib/auth-errors';
import { passwordRequirements, validNewPassword } from '../../lib/password-policy';

type Mode = 'login' | 'register' | 'reset' | 'magic' | 'resend';
const input = 'auth-input';
const btn = 'auth-submit';
export function authRedirect(recovery = false, returnTo = '/'): string {
  const base = new URL(import.meta.env.BASE_URL, window.location.origin);
  const url = new URL('account', base);
  if (recovery) url.searchParams.set('mode', 'recovery');
  if (returnTo !== '/') url.searchParams.set('returnTo', returnTo);
  return url.href;
}
export default function AuthForm({returnTo, initialMode}: {returnTo: string; initialMode: 'login' | 'register'}) {
  const navigate = useNavigate();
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
      if (mode === 'login' && returnTo !== '/') navigate(returnTo, { replace: true });
    } catch (err) { setError(authErrorMessage(err)); }
    finally { setBusy(false); }
  }
  const labels: Record<Mode,string> = {login:'Sign in',register:'Create account',reset:'Send reset link',magic:'Send sign-in link',resend:'Send confirmation link'};
  const titles: Record<Mode,string> = {login:'Welcome back',register:'Create your account',reset:'Reset your password',magic:'Sign in by email',resend:'Confirm your email'};
  const descriptions: Record<Mode,string> = {login:'Sign in to continue with Fieldwork Africa.',register:'Join Fieldwork Africa. We’ll send a link to verify your email.',reset:'Enter your email and we’ll send a secure link to reset your password.',magic:'Enter your email and we’ll send a secure sign-in link.',resend:'Enter your email and we’ll send another confirmation link if needed.'};
  function switchMode(next: Mode) { setMode(next); setError(''); setMessage(''); setPassword(''); }
  return <section className="auth-card" aria-labelledby="auth-title">
    <p className="auth-eyebrow">YOUR FIELDWORK AFRICA ACCOUNT</p><h1 id="auth-title">{titles[mode]}</h1><p className="auth-description">{descriptions[mode]}</p>
    {error && <p role="alert" className="auth-alert auth-alert-error">{error}</p>}{message && <p role="status" className="auth-alert auth-alert-success">{message}</p>}
    <form onSubmit={submit} className="auth-form">
      <label className="auth-label">Email address<input className={input} type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
      {(mode === 'login' || mode === 'register') && <label className="auth-label">Password<input className={input} type="password" required minLength={mode === 'register' ? 6 : undefined} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} />{mode === 'register' && <span className="auth-hint">{passwordRequirements}</span>}</label>}
      {mode === 'login' && <button type="button" className="auth-text-button auth-forgot" onClick={() => switchMode('reset')}>Forgot password?</button>}
      <button className={btn} disabled={busy}>{busy ? 'Please wait…' : labels[mode]} <span aria-hidden="true">→</span></button>
    </form>
    {(mode === 'login' || mode === 'register') ? <div className="auth-secondary"><p>{mode === 'login' ? 'New to Fieldwork Africa?' : 'Already have an account?'} <button type="button" className="auth-text-button" onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></p><details><summary>Need help signing in?</summary><div><button type="button" className="auth-text-button" onClick={() => switchMode('resend')}>Resend confirmation email</button><button type="button" className="auth-text-button" onClick={() => switchMode('magic')}>Email me a sign-in link</button></div></details></div> : <div className="auth-secondary"><button type="button" className="auth-text-button" onClick={() => switchMode('login')}>← Back to sign in</button></div>}
  </section>;
}
