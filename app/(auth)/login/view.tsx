'use client';

import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, updateProfile } from 'firebase/auth';
import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import Logo from '@/components/layout/Logo';
import Button, { IconButton } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { authMessage } from '@/lib/authErrors';
import { auth, googleProvider } from '@/lib/firebase';

/** The layout sends signed-in visitors on to where they were going. */
export default function LoginView({ expired, signup: startSignup }: { expired: boolean; signup: boolean }) {
  const [mode, setMode] = useState<'signin' | 'signup'>(startSignup ? 'signup' : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);
  const [error, setError] = useState<string>();
  const signup = mode === 'signup';

  const run = async (kind: 'google' | 'email', action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(kind);
    setError(undefined);
    try {
      await action();
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (signup && !name.trim()) return setError('Enter your name.');
    if (!email.trim() || !password) return setError('Enter your email and password.');
    if (signup && password.length < 6) return setError('Use at least 6 characters for the password.');
    void run('email', async () => {
      if (!signup) return signInWithEmailAndPassword(auth, email.trim(), password);
      const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
      // The account works without a name, so failing here is not a failed sign-up.
      await updateProfile(user, { displayName: name.trim() }).catch(() => {});
    });
  };

  return (
    <div className="card w-full max-w-[400px] p-6">
      <Logo />
      <h1 className="mt-6 text-title">{signup ? 'Create your account' : 'Sign in'}</h1>
      {expired && (
        <p role="status" className="mt-3 rounded-field bg-warning-bg px-3 py-2 text-meta text-warning-text">
          You&apos;ve been signed out. Sign in to continue.
        </p>
      )}
      <Button
        type="button"
        variant="secondary"
        onClick={() => void run('google', () => signInWithPopup(auth, googleProvider))}
        loading={busy === 'google'}
        disabled={busy !== null}
        id="google-signin-btn"
        className="mt-5 h-11 w-full"
      >
        {busy !== 'google' && (
          <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
        )}
        Continue with Google
      </Button>

      <div className="my-5 flex items-center gap-3 text-caption text-text-secondary">
        <span className="h-px flex-1 bg-border-light" />
        or
        <span className="h-px flex-1 bg-border-light" />
      </div>

      <form noValidate onSubmit={submit} className="space-y-3.5">
        {signup && <Input id="auth-name" label="Full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
        <Input id="auth-email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div className="relative">
          <Input
            id="auth-password"
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete={signup ? 'new-password' : 'current-password'}
            hint={signup ? 'At least 6 characters.' : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <span className="absolute right-1 top-7">
            <IconButton label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((s) => !s)}>
              {showPassword ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
            </IconButton>
          </span>
        </div>
        <p role="alert" className="text-meta text-expense-red empty:hidden">{error}</p>
        <Button type="submit" loading={busy === 'email'} disabled={busy !== null} id="auth-submit-btn" className="h-11 w-full">
          {signup ? 'Create account' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-5 text-center text-text-secondary">
        {signup ? 'Already have an account?' : "Don't have an account?"}{' '}
        <button
          type="button"
          onClick={() => {
            setMode(signup ? 'signin' : 'signup');
            setError(undefined);
          }}
          className="tap font-medium text-link hover:underline"
          id="auth-toggle-mode-btn"
        >
          {signup ? 'Sign in' : 'Sign up'}
        </button>
      </p>
    </div>
  );
}
