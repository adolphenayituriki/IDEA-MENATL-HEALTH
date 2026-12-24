import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, PageHeader, Spinner } from '../components/ui';
import { BadgeCheck, Check, Clock, Mail, ShieldCheck, Tags, X } from 'lucide-react';
import { splitTopics, type ProfileForm } from '../components/StaffProfileFields';
import { FormSection, IconInput, LanguageCards } from '../components/FormBits';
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

const RW_MONTHS = ['Mutarama', 'Gashyantare', 'Werurwe', 'Mata', 'Gicurasi', 'Kamena', 'Nyakanga', 'Kanama', 'Nzeri', 'Ukwakira', 'Ugushyingo', 'Ukuboza'];

/**
 * "31 December 2026" / "31 Ukuboza 2026", as in the email. Browsers have no Kinyarwanda date
 * format (they fall back to "Dec 31, 2026"), so Kinyarwanda is written out by hand.
 */
function linkDate(value: string, language: string, locale: string): string {
  const date = new Date(value);
  if (language === 'rw') return `${date.getDate()} ${RW_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

function forgetToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Private mode without storage: nothing was kept.
  }
}

export function StaffJoinPage() {
  const { t, language, setLanguage, locale } = useLanguage();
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

  const isJoin = link.kind === 'join';
  const topics = splitTopics(form.specialties);
  const hasBio = Boolean(form.bioEn.trim() || form.bioRw.trim());
  const passwordsMatch = confirm.length > 0 && confirm === password;
  const expires = linkDate(link.expiresAt, language, locale);
  const field = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => setForm((current) => ({ ...current, [key]: value }));
  // Common choices; a value set earlier by the admin stays in the list.
  const hourChoices = Array.from(new Set([12, 24, 48, 72, 168, form.responseTimeHours])).sort((a, b) => a - b);
  const steps: Array<{ title: string; text: string }> = isJoin
    ? [
        { title: t('joinStepAccount'), text: t('joinStepAccountText') },
        { title: t('joinStepProfile'), text: t('joinStepProfileText') },
        { title: t('joinStepApproval'), text: t('joinStepApprovalText') }
      ]
    : [];

  return (
    <div className="mx-auto max-w-5xl">
      {header}
      <div className={`grid gap-5 ${isJoin ? 'lg:grid-cols-[300px_minmax(0,1fr)]' : 'mx-auto max-w-2xl'} lg:items-start`}>
        {/* Who the link is for, and what happens next. */}
        <aside className="panel space-y-4 p-4 sm:p-5 lg:sticky lg:top-28">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-lg font-bold text-white" aria-hidden="true">
              {(link.displayName || '?').trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-600">{t('invitedAs')}</p>
              <p className="truncate font-display text-lg font-semibold text-navy-900">{link.displayName || t('counsellorSignIn')}</p>
            </div>
          </div>
          <dl className="grid gap-2 rounded-xl bg-blue-50/80 p-3 text-sm sm:grid-cols-2 lg:grid-cols-1">
            {link.emailHint && (
              <div className="flex items-start gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="text-xs text-navy-600">{t('inviteEmailHint')}</dt>
                  <dd className="break-all font-semibold text-navy-900">{link.emailHint}</dd>
                </div>
              </div>
            )}
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              <div>
                <dt className="text-xs text-navy-600">{t('linkValidUntil')}</dt>
                <dd className="font-semibold text-navy-900">{expires}</dd>
              </div>
            </div>
          </dl>
          {steps.length > 0 && (
            // On phones the form's own numbered sections show the steps, so the card stays short.
            <ol className="hidden space-y-3 lg:block">
              {steps.map((step, index) => (
                <li key={step.title} className="flex gap-3">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      index < 2 ? 'bg-blue-600 text-white' : 'border border-blue-200 bg-white text-navy-600'
                    }`}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-navy-900">{step.title}</p>
                    <p className="text-xs leading-relaxed text-navy-600">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <p className="flex items-start gap-2 text-xs leading-relaxed text-navy-600 lg:border-t lg:border-blue-100 lg:pt-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
            {t('joinPrivacyNote')}
          </p>
        </aside>

        <form className="panel space-y-7 p-4 sm:p-6" onSubmit={submit}>
          <FormSection step={1} title={t('joinStepAccount')} text={t('joinStepAccountText')}>
            <div>
              <label className="label" htmlFor="staff-email">{t('email')}</label>
              <IconInput
                id="staff-email"
                icon={<Mail className="h-4 w-4" />}
                type="email"
                inputMode="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={link.emailHint || 'name@example.org'}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="staff-password">{t('password')}</label>
                <PasswordInput id="staff-password" autoComplete="new-password" minLength={6} value={password} onChange={setPassword} />
              </div>
              <div>
                <label className="label" htmlFor="staff-confirm">{t('confirmPassword')}</label>
                <PasswordInput id="staff-confirm" autoComplete="new-password" minLength={6} value={confirm} onChange={setConfirm} />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
              <p className="text-navy-600">{t('passwordRules')}</p>
              {confirm.length > 0 && (
                <p className={`flex items-center gap-1 font-semibold ${passwordsMatch ? 'text-green-800' : 'text-rose-700'}`} aria-live="polite">
                  {passwordsMatch ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <X className="h-3.5 w-3.5" aria-hidden="true" />}
                  {passwordsMatch ? t('passwordsMatch') : t('passwordsDiffer')}
                </p>
              )}
            </div>
          </FormSection>

          {isJoin && (
            <FormSection step={2} title={t('joinStepProfile')} text={t('joinStepProfileText')}>
              <div>
                <label className="label" htmlFor="profile-title">{t('profileTitle')}</label>
                <IconInput
                  id="profile-title"
                  icon={<BadgeCheck className="h-4 w-4" />}
                  value={form.title}
                  onChange={(event) => field('title', event.target.value)}
                  aria-describedby="profile-title-hint"
                  minLength={2}
                  maxLength={80}
                  required
                />
                <p id="profile-title-hint" className="mt-1 text-xs text-navy-600">{t('profileTitleHint')}</p>
              </div>
              <fieldset>
                <legend className="label">{t('joinLanguages')}</legend>
                <div className="sm:max-w-md">
                  <LanguageCards name="profile-languages" value={form.languages} onChange={(next) => field('languages', next)} />
                </div>
                {form.languages.length === 0 && <p className="mt-1 text-xs font-semibold text-rose-700">{t('inviteLanguagesNeeded')}</p>}
              </fieldset>
              <div>
                <p className="mb-2 text-xs text-navy-600">{t('bioHint')}</p>
                <div className="grid gap-4 md:grid-cols-2">
                  {(
                    [
                      ['bioRw', 'profile-bio-rw', t('bioRw'), 'rw'],
                      ['bioEn', 'profile-bio-en', t('bioEn'), 'en']
                    ] as const
                  ).map(([key, id, label, lang]) => (
                    <div key={key}>
                      <div className="flex items-baseline justify-between gap-2">
                        <label className="label" htmlFor={id}>{label}</label>
                        <span className="text-[11px] tabular-nums text-navy-600" aria-hidden="true">{form[key].length}/600</span>
                      </div>
                      <textarea id={id} lang={lang} className="input min-h-[120px]" value={form[key]} onChange={(event) => field(key, event.target.value)} maxLength={600} />
                    </div>
                  ))}
                </div>
                {!hasBio && <p className="mt-1 text-xs font-semibold text-navy-700">{t('bioNeeded')}</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
                <div>
                  <label className="label" htmlFor="profile-topics">{t('specialtiesLabel')}</label>
                  <IconInput
                    id="profile-topics"
                    icon={<Tags className="h-4 w-4" />}
                    value={form.specialties}
                    onChange={(event) => field('specialties', event.target.value)}
                    placeholder={t('specialtiesHint')}
                  />
                  {topics.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t('specialtiesLabel')}>
                      {topics.map((topic) => (
                        <li key={topic} className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">{topic}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <label className="label" htmlFor="profile-hours">{t('joinReplyTime')}</label>
                  <select id="profile-hours" className="input" value={form.responseTimeHours} onChange={(event) => field('responseTimeHours', Number(event.target.value))}>
                    {hourChoices.map((hours) => (
                      <option key={hours} value={hours}>
                        {hours === 168 ? t('withinWeek') : t('withinHours').replace('{count}', String(hours))}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </FormSection>
          )}

          {error && <Alert tone="danger">{error}</Alert>}
          <div className="flex flex-col gap-3 border-t border-blue-100 pt-5 sm:flex-row sm:items-center sm:justify-end">
            <button
              className="btn-primary w-full sm:w-auto sm:px-8"
              disabled={busy || (isJoin && (form.languages.length === 0 || !hasBio))}
            >
              {busy ? t('loading') : isJoin ? t('createMyAccount') : t('setPassword')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}