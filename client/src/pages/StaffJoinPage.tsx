import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Alert, PageHeader, Spinner } from '../components/ui';
import { ProfileFields, splitTopics, type ProfileForm } from '../components/StaffProfileFields';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { api, getApiError } from '../services/api';
import type { StaffLink } from '../types';

/** The link's secret is after "#", so it is never sent to a server in the address. */
function readToken(): string {
  return window.location.hash.replace(/^#/, '').trim();
}

export function StaffJoinPage() {
  const { t } = useLanguage();
  const { refresh } = useAuth();
  const [token] = useState(readToken);
  const [link, setLink] = useState<StaffLink | null>(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [form, setForm] = useState<ProfileForm>({
    displayName: '',
    title: '',
    bioEn: '',
    bioRw: '',
    specialties: '',
    languages: [],
    responseTimeHours: 48
  });

  useEffect(() => {
    if (!token) return;
    api.staff
      .link(token)
      .then((data) => {
        setLink(data);
        setForm((current) => ({ ...current, displayName: data.displayName, languages: data.languages }));
      })
      .catch((linkError) => setError(getApiError(linkError, t('errorGeneric'))))
      .finally(() => setLoading(false));
  }, [token, t]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (password !== confirm) {
      setError(t('passwordsDiffer'));
      return;
    }
    setBusy(true);
    try {
      await api.staff.accept(
        token,
        link?.kind === 'join'
          ? {
              email: email.trim(),
              password,
              title: form.title.trim(),
              bio: { en: form.bioEn.trim(), rw: form.bioRw.trim() },
              languages: form.languages,
              specialties: splitTopics(form.specialties),
              responseTimeHours: form.responseTimeHours
            }
          : { email: email.trim(), password }
      );
      // The link is used up: take it out of the address bar and the browser history.
      window.history.replaceState(null, '', window.location.pathname);
      setPassword('');
      setConfirm('');
      setDone(true);
      await refresh();
    } catch (submitError) {
      setError(getApiError(submitError, t('errorGeneric')));
    } finally {
      setBusy(false);
    }
  };

  const isReset = link?.kind === 'reset';
  const header = (
    <PageHeader
      eyebrow={t('navDashboard')}
      title={isReset ? t('resetTitle') : t('joinTitle')}
      subtitle={isReset ? t('resetSubtitle') : t('joinSubtitle')}
    />
  );

  if (!token) {
    return (
      <div>
        {header}
        <Alert tone="warning">{t('linkMissing')}</Alert>
      </div>
    );
  }
  if (loading) return <Spinner label={t('loading')} />;

  if (done) {
    return (
      <div>
        {header}
        <Alert title={isReset ? t('resetDone') : undefined}>
          {!isReset && <p>{t('joinDone')}</p>}
          <Link to="/dashboard" className="btn-primary mt-3">{t('goToDesk')}</Link>
        </Alert>
      </div>
    );
  }

  if (!link) {
    return (
      <div>
        {header}
        <Alert tone="danger">{error || t('errorGeneric')}</Alert>
      </div>
    );
  }

  const accountFields = (
    <>
      <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-navy-800">
        {link.displayName && (
          <p>
            {t('invitedAs')}: <strong>{link.displayName}</strong>
          </p>
        )}
        {link.emailHint && (
          <p>
            {t('inviteEmailHint')}: <strong className="inline-block break-all">{link.emailHint}</strong>
          </p>
        )}
      </div>
      <div>
        <label className="label" htmlFor="staff-email">{t('email')}</label>
        <input id="staff-email" className="input" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
      </div>
      <div>
        <label className="label" htmlFor="staff-password">{t('password')}</label>
        <input
          id="staff-password"
          className="input"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        <p className="mt-1 text-xs text-navy-600">{t('passwordRules')}</p>
      </div>
      <div>
        <label className="label" htmlFor="staff-confirm">{t('confirmPassword')}</label>
        <input
          id="staff-confirm"
          className="input"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          required
        />
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
    </>
  );

  return (
    <div className="mx-auto max-w-xl">
      {header}
      <div className="panel p-4 sm:p-6">
        {isReset ? (
          <form className="space-y-4" onSubmit={submit}>
            {accountFields}
            <button className="btn-primary w-full" disabled={busy}>{t('setPassword')}</button>
          </form>
        ) : (
          <ProfileFields form={form} onChange={setForm} onSubmit={submit} busy={busy} submitLabel={t('createMyAccount')}>
            {accountFields}
          </ProfileFields>
        )}
      </div>
    </div>
  );
}
