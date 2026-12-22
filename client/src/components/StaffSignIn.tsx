import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { HeartHandshake, LogIn } from 'lucide-react';
import { Alert } from './ui';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getApiError } from '../services/api';
import type { AuthUser } from '../types';

/** Email + password sign-in shown in place of a staff page, for the roles that may open it. */
export function StaffSignIn({
  title,
  text,
  hint,
  roles,
  wrongAccount
}: {
  title: string;
  text: string;
  hint: string;
  roles: Array<AuthUser['role']>;
  /** Shown when someone signs in with an account that may not open this page. */
  wrongAccount: string;
}) {
  const { t } = useLanguage();
  const { user, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(user && !user.anonymous ? wrongAccount : '');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const signedIn = await login(email.trim(), password);
      if (!roles.includes(signedIn.role)) setError(wrongAccount);
      setPassword('');
    } catch (loginError) {
      setError(getApiError(loginError, t('errorGeneric')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="panel-strong p-5 sm:p-7">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <LogIn className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-2xl text-navy-900">{title}</h1>
        <p className="muted mt-1">{text}</p>
        <form className="mt-5 space-y-4" onSubmit={submit}>
          <div>
            <label className="label" htmlFor="staff-signin-email">{t('email')}</label>
            <input
              id="staff-signin-email"
              className="input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="staff-signin-password">{t('password')}</label>
            <input
              id="staff-signin-password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
          <button className="btn-primary w-full" disabled={busy}>
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {t('login')}
          </button>
        </form>
        <p className="mt-4 text-xs leading-relaxed text-navy-600">{hint}</p>
      </div>
      {/* Someone who needs help and lands here by mistake gets a clear way back. */}
      <Link
        to="/counselling"
        className="mt-3 flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm text-navy-800 transition hover:bg-violet-100 focus-ring"
      >
        <HeartHandshake className="h-4 w-4 shrink-0 text-violet-700" aria-hidden="true" />
        <span>
          {t('staffWrongPlace')} <strong className="text-violet-800">{t('talkToCounsellor')}</strong>
        </span>
      </Link>
    </div>
  );
}
