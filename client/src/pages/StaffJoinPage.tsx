import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, PageHeader, Spinner } from '../components/ui';
import { ProfileFields, splitTopics, type ProfileForm } from '../components/StaffProfileFields';
import { PasswordInput } from '../components/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { api, getApiError, getApiErrorCode } from '../services/api';
import type { TranslationKey } from '../i18n/translations';
import type { StaffLink } from '../types';

/** Kept for this tab only, so a refresh still works after the secret leaves the address bar. */
const TOKEN_KEY = 'nzigira.staffLink';

const LINK_ERRORS: Record<string, TranslationKey> = {
  link_invalid: 'linkInvalid',
  link_used: 'linkUsed',
  link_replaced: 'linkReplaced',
  link_expired: 'linkExpired'
};

/**
 * The secret comes in the path (/staff/join/<secret>); older emails put it after "#". It is
 * then taken out of the address bar, so it does not stay in history or show in a screenshot.
 */
function readToken(param: string | undefined): { token: string; fresh: boolean } {
  const fromAddress = (param ?? '').trim() || window.location.hash.replace(/^#/, '').trim();
  try {
    if (fromAddress) sessionStorage.setItem(TOKEN_KEY, fromAddress);
    const token = fromAddress || sessionStorage.getItem(TOKEN_KEY) || '';
    if (fromAddress) {
      const clean = window.location.pathname.replace(/\/staff\/join\/[^/]+\/?$/, '/staff/join');
      window.history.replaceState(window.history.state, '', clean);
    }
    // "fresh": just opened from the email or a shared link, not after a refresh or a language switch.
    return { token, fresh: Boolean(fromAddress) };
  } catch {
    return { token: fromAddress, fresh: Boolean(fromAddress) };
  }
}

function forgetToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Private mode without storage: nothing was kept.
  }
}

export function StaffJoinPage() {
  const { t, language, setLanguage } = useLanguage();
  const { refresh } = useAuth();
  const params = useParams<{ token?: string }>();
  const [{ token, fresh }] = useState(() => readToken(params.token));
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
    let switching = false;
    api.staff
      .link(token)
      .then((data) => {
        // Continue in the invitation's language, e.g. when an English address was shared for a
        // Kinyarwanda invitation. Only on first opening, so the counsellor can still switch.
        if (fresh && data.language && data.language !== language) {
          switching = true;
          setLanguage(data.language);
          return;
        }
        setLink(data);
        setForm((current) => ({ ...current, displayName: data.displayName, languages: data.languages }));
      })
      .catch((linkError) => {
        const known = LINK_ERRORS[getApiErrorCode(linkError) ?? ''];
        // A link that can never work again is not kept for a refresh.
        if (known) forgetToken();
        setError(known ? t(known) : getApiError(linkError, t('errorGeneric')));
      })
      // While the page reloads in the other language, keep showing the spinner.
      .finally(() => {
        if (!switching) setLoading(false);
      });
    // Only when the link is first read; a language change reloads the page anyway.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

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
      // The link is used up: forget it.
      forgetToken();
      setPassword('');
      setConfirm('');
      setDone(true);
      await refresh();
    } catch (submitError) {
      const known = LINK_ERRORS[getApiErrorCode(submitError) ?? ''];
      setError(known ? t(known) : getApiError(submitError, t('errorGeneric')));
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
        <Alert tone="danger">
          <p>{error || t('errorGeneric')}</p>
          <Link to="/dashboard" className="btn-secondary mt-3">{t('counsellorSignIn')}</Link>
        </Alert>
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
        <PasswordInput id="staff-password" autoComplete="new-password" minLength={6} value={password} onChange={setPassword} />
        <p className="mt-1 text-xs text-navy-600">{t('passwordRules')}</p>
      </div>
      <div>
        <label className="label" htmlFor="staff-confirm">{t('confirmPassword')}</label>
        <PasswordInput id="staff-confirm" autoComplete="new-password" minLength={6} value={confirm} onChange={setConfirm} />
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
