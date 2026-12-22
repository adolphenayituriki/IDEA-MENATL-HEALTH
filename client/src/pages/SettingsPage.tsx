import { useEffect, useState, type FormEvent } from 'react';
import { Check, Download, Languages, LockKeyhole, Mail, ShieldCheck, Trash2, TriangleAlert, UserRound } from 'lucide-react';
import { KeyRevealModal, PrivateKeyStart, SignedInSecurity } from '../components/PrivateKey';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import type { Consent, Language } from '../types';
import { Alert, LoadingScreen, Modal, PageHeader } from '../components/ui';

export function SettingsPage() {
  const { t, language, setLanguage } = useLanguage();
  const { user, loading: authLoading, login, refresh } = useAuth();
  const [consent, setConsent] = useState<Consent | null>(null);
  const [consentLoading, setConsentLoading] = useState(true);
  const [analytics, setAnalytics] = useState(false);
  const [learning, setLearning] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    api.privacy
      .consent()
      .then(({ consent }) => {
        if (!active) return;
        setConsent(consent);
        setAnalytics(consent?.analyticsOptIn || false);
        setLearning(Boolean(consent?.learningOptIn));
      })
      .catch(() => {
        if (active) setError(t('errorGeneric'));
      })
      .finally(() => {
        if (active) setConsentLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  const saveConsent = async () => {
    setSavingConsent(true);
    setError('');
    setNotice('');
    try {
      const { consent: savedConsent, removedSamples } = await api.privacy.saveConsent({
        version: consent?.version || '2026-12-04',
        analyticsOptIn: analytics,
        learningOptIn: learning,
        emergencyUnderstanding: consent?.emergencyUnderstanding ?? true
      });
      setConsent(savedConsent);
      setNotice(removedSamples ? t('learningRemoved').replace('{count}', String(removedSamples)) : t('consentAccepted'));
    } catch {
      setError(t('errorGeneric'));
    } finally {
      setSavingConsent(false);
    }
  };

  const submitAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await login(email.trim(), password);
      setNotice(t('loggedIn'));
      setEmail('');
      setPassword('');
    } catch (submitError) {
      setError(getApiError(submitError, t('errorGeneric')));
    } finally {
      setBusy(false);
    }
  };


  const exportData = async () => {
    setError('');
    setNotice('');
    try {
      await api.privacy.exportData();
    } catch {
      setError(t('errorGeneric'));
    }
  };

  const deleteAll = async () => {
    setDeleting(true);
    setError('');
    try {
      await api.privacy.deleteAll();
      setConsent(null);
      setAnalytics(false);
      setLearning(false);
      setShowDelete(false);
      setNotice(t('deleteSuccess'));
      await refresh();
    } catch (deleteError) {
      setError(getApiError(deleteError, t('errorGeneric')));
    } finally {
      setDeleting(false);
    }
  };

  if (consentLoading || authLoading) {
    return <LoadingScreen label={t('loading')} />;
  }

  return (
    <div>
      <PageHeader eyebrow={t('navSettings')} title={t('settingsTitle')} subtitle={t('settingsSubtitle')} />

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-5">
          <section className="panel-strong p-5 sm:p-7">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage-100 text-sage-800">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-2xl">{t('privacySection')}</h2>
                <p className="text-xs text-dusk">{t('privacySectionText')}</p>
              </div>
            </div>

            <div className="rounded-lg bg-sage-50 px-4 py-3 text-sm text-sage-900">
              <p className="font-semibold">{t('consentStatus')}</p>
              <p className="text-xs">
                {consent
                  ? `${t('consentAccepted')} · ${new Date(consent.acceptedAt).toLocaleDateString()}`
                  : t('consentNotAccepted')}
              </p>
            </div>

            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-sage-100 bg-white p-4 text-sm leading-relaxed">
              <input
                type="checkbox"
                className="mt-0.5 h-5 w-5 shrink-0 accent-sage-700"
                checked={analytics}
                onChange={(event) => setAnalytics(event.target.checked)}
              />
              <span>
                <span className="block font-medium text-ink">{t('analyticsOptIn')}</span>
                <span className="mt-1 block text-xs text-dusk">{t('analyticsText')}</span>
              </span>
            </label>

            <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-lg border border-sage-100 bg-white p-4 text-sm leading-relaxed">
              <input
                type="checkbox"
                className="mt-0.5 h-5 w-5 shrink-0 accent-sage-700"
                checked={learning}
                onChange={(event) => setLearning(event.target.checked)}
              />
              <span>
                <span className="block font-medium text-ink">{t('learningOptIn')}</span>
                <span className="mt-1 block text-xs text-dusk">{t('learningOptInText')}</span>
                <ul className="mt-2 space-y-1 text-xs text-dusk">
                  <li>✓ {t('learningKept')}</li>
                  <li>✓ {t('learningNotKept')}</li>
                  <li>✓ {t('learningWithdraw')}</li>
                </ul>
              </span>
            </label>

            <button className="btn-secondary mt-3" onClick={() => void saveConsent()} disabled={savingConsent}>
              {savingConsent ? t('loading') : t('save')}
            </button>

            <div className="mt-6 border-t border-sage-100 pt-5">
              <button className="btn-secondary w-full justify-start" onClick={() => void exportData()}>
                <Download className="h-4 w-4" />
                {t('exportData')}
              </button>
              <p className="mt-2 text-xs leading-relaxed text-dusk">{t('exportText')}</p>
            </div>

            <div className="mt-5 rounded-lg border border-clay-200 bg-clay-50/60 p-4">
              <button className="btn-danger w-full justify-start" onClick={() => setShowDelete(true)}>
                <Trash2 className="h-4 w-4" />
                {t('deleteData')}
              </button>
              <p className="mt-2 text-xs leading-relaxed text-clay-900">{t('deleteText')}</p>
            </div>
          </section>

          <section className="panel p-5">
            <div className="mb-4 flex items-center gap-3">
              <Languages className="h-5 w-5 text-sage-700" />
              <h2 className="font-display text-2xl">{t('languageSection')}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(['en', 'rw'] as Language[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`rounded-lg border px-4 py-3 text-sm font-semibold transition ${
                    language === value
                      ? 'border-sage-500 bg-sage-50 text-sage-900'
                      : 'border-sage-100 bg-white text-dusk'
                  }`}
                  onClick={() => setLanguage(value)}
                >
                  {language === value && <Check className="mb-1 h-4 w-4" />}
                  {value === 'en' ? t('english') : t('kinyarwanda')}
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className="panel-strong p-5 sm:p-7">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage-100 text-sage-800">
                <UserRound className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-2xl">{t('keySectionTitle')}</h2>
                <p className="text-xs text-dusk">{t('keySectionText')}</p>
              </div>
            </div>

            {user && !user.anonymous ? (
              <SignedInSecurity
                onNotice={(message) => {
                  setError('');
                  setNotice(message);
                }}
              />
            ) : (
              <>
                <div className="rounded-lg bg-sage-50 p-4 text-sm text-sage-900">
                  <p className="flex items-center gap-2 font-semibold">
                    <LockKeyhole className="h-4 w-4" />
                    {t('anonymousAccount')}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">{t('anonymousText')}</p>
                </div>

                <div className="mt-4">
                  <PrivateKeyStart
                    onCreated={(key) => {
                      setError('');
                      setNotice(t('historySaved'));
                      setRevealedKey(key);
                    }}
                    onRestored={(message) => {
                      setError('');
                      setNotice(message);
                    }}
                  />
                </div>

                {/* Staff only. People using Urumuri never need an email account. */}
                <details className="group mt-6 rounded-xl border border-blue-100">
                  <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-navy-700">
                    <Mail className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    {t('counsellorSignIn')}
                  </summary>
                  <form className="space-y-3 border-t border-blue-100 px-4 py-4" onSubmit={submitAccount}>
                    <p className="text-xs leading-relaxed text-dusk">{t('counsellorSignInText')}</p>
                    <div>
                      <label className="label" htmlFor="account-email">
                        {t('email')}
                      </label>
                      <input
                        id="account-email"
                        type="email"
                        className="input"
                        autoComplete="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="account-password">
                        {t('password')}
                      </label>
                      <input
                        id="account-password"
                        type="password"
                        className="input"
                        autoComplete="current-password"
                        minLength={8}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        required
                      />
                    </div>
                    <button className="btn-secondary w-full" disabled={busy}>
                      {busy ? t('loading') : t('login')}
                    </button>
                  </form>
                </details>
              </>
            )}

            {notice && (
              <div className="mt-4">
                <Alert tone="info">{notice}</Alert>
              </div>
            )}
            {error && (
              <div className="mt-4">
                <Alert tone="danger">{error}</Alert>
              </div>
            )}
          </section>

          <section className="panel p-5">
            <h2 className="font-display text-2xl">{t('crisisTitle')}</h2>
            <p className="muted mt-2">{t('footerDisclaimer')}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href="tel:112" className="btn-danger">
                112
              </a>
              <a href="tel:114" className="btn-secondary">
                114
              </a>
            </div>
          </section>
        </div>
      </div>

      <KeyRevealModal privateKey={revealedKey} onClose={() => setRevealedKey(null)} />

      <Modal open={showDelete} onClose={() => setShowDelete(false)} title={t('deleteConfirmTitle')}>
        <div className="space-y-4">
          <Alert tone="danger" title={t('deleteData')}>
            <p>{t('deleteConfirmText')}</p>
          </Alert>
          <div className="flex items-start gap-2 text-xs leading-relaxed text-dusk">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-clay-700" />
            {t('deleteText')}
          </div>
          {error && <p className="text-sm font-medium text-clay-700">{error}</p>}
          <div className="flex flex-col-reverse gap-2 border-t border-blue-100 pt-3 sm:flex-row sm:justify-end">
            <button className="btn-secondary w-full sm:w-auto" onClick={() => setShowDelete(false)}>
              {t('cancel')}
            </button>
            <button className="btn-danger w-full sm:w-auto" onClick={() => void deleteAll()} disabled={deleting}>
              <Trash2 className="h-4 w-4" />
              {deleting ? t('loading') : t('deleteConfirmButton')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
