import { useEffect, useState, type ReactNode } from 'react';
import { BarChart3, Check, ChevronDown, Download, EyeOff, KeyRound, LockKeyhole, Sparkles, Trash2, TriangleAlert, UserRound } from 'lucide-react';
import { KeyRevealModal, PrivateKeyStart, SignedInSecurity } from '../components/PrivateKey';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import type { Consent } from '../types';
import { Alert, LoadingScreen, Modal, PageHeader } from '../components/ui';

type Choice = 'analytics' | 'learning';

/** A section with an icon, a title and one line saying what it is for. */
function Section({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children: ReactNode }) {
  return (
    <section className="panel-strong p-5 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">{icon}</span>
        <div className="min-w-0">
          <h2 className="font-display text-xl text-navy-900 sm:text-2xl">{title}</h2>
          <p className="mt-0.5 text-sm leading-relaxed text-navy-600">{text}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

/** One on/off choice. It saves as soon as it is switched. */
function ChoiceRow({
  icon,
  label,
  text,
  checked,
  busy,
  saved,
  onToggle,
  children
}: {
  icon: ReactNode;
  label: string;
  text: string;
  checked: boolean;
  busy: boolean;
  saved: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div className="rounded-2xl border border-blue-100 bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0 text-blue-600" aria-hidden="true">{icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-navy-900">{label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-navy-600">{text}</p>
          {saved && (
            <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-green-800" role="status">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {t('choiceSaved')}
            </p>
          )}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          disabled={busy}
          onClick={onToggle}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition focus-ring disabled:opacity-60 ${
            checked ? 'bg-green-600' : 'bg-slate-300'
          }`}
        >
          <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>
      {children}
    </div>
  );
}

export function SettingsPage() {
  const { t, language } = useLanguage();
  const { user, loading: authLoading, refresh } = useAuth();
  const [consent, setConsent] = useState<Consent | null>(null);
  const [consentLoading, setConsentLoading] = useState(true);
  const [analytics, setAnalytics] = useState(false);
  const [learning, setLearning] = useState(false);
  const [savingChoice, setSavingChoice] = useState<Choice | null>(null);
  const [savedChoice, setSavedChoice] = useState<Choice | null>(null);
  const [showDelete, setShowDelete] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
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

  const showNotice = (message: string) => {
    setError('');
    setNotice(message);
  };

  /** Flip one choice and save both at once; put it back if saving fails. */
  const toggleChoice = async (choice: Choice) => {
    const next = { analytics, learning, [choice]: !(choice === 'analytics' ? analytics : learning) };
    if (choice === 'analytics') setAnalytics(next.analytics);
    else setLearning(next.learning);
    setSavingChoice(choice);
    setSavedChoice(null);
    setError('');
    setNotice('');
    try {
      const { consent: savedConsent, removedSamples } = await api.privacy.saveConsent({
        version: consent?.version || '2026-12-04',
        analyticsOptIn: next.analytics,
        learningOptIn: next.learning,
        emergencyUnderstanding: consent?.emergencyUnderstanding ?? true
      });
      setConsent(savedConsent);
      setSavedChoice(choice);
      if (removedSamples) setNotice(t('learningRemoved').replace('{count}', String(removedSamples)));
    } catch {
      if (choice === 'analytics') setAnalytics(!next.analytics);
      else setLearning(!next.learning);
      setError(t('errorGeneric'));
    } finally {
      setSavingChoice(null);
    }
  };

  const exportData = async (format: 'readable' | 'json') => {
    setExporting(true);
    setError('');
    setNotice('');
    try {
      await api.privacy.exportData(format, language);
      setNotice(t('exportStarted'));
    } catch {
      setError(t('errorGeneric'));
    } finally {
      setExporting(false);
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
      setSavedChoice(null);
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

  const points = [
    { icon: EyeOff, text: t('privacyPointNoName') },
    { icon: LockKeyhole, text: t('privacyPointOptIn') },
    { icon: Trash2, text: t('privacyPointDelete') }
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow={t('navSettings')} title={t('settingsTitle')} subtitle={t('settingsSubtitle')} />

      {/* Three promises, so the page is understood before anything is read in detail. */}
      <ul className="mb-5 grid gap-2 sm:grid-cols-3">
        {points.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-2 rounded-xl border border-green-100 bg-green-50/70 px-3 py-2.5 text-sm font-medium text-navy-800">
            <Icon className="h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
            {text}
          </li>
        ))}
      </ul>

      <div aria-live="polite" className="space-y-2 empty:hidden">
        {notice && <Alert tone="info">{notice}</Alert>}
        {error && !showDelete && <Alert tone="danger">{error}</Alert>}
      </div>

      <div className="mt-5 space-y-5">
        {/* 1. Keep the history: private key and PIN, no name or email. */}
        <Section icon={<KeyRound className="h-5 w-5" />} title={t('keySectionTitle')} text={t('keySectionText')}>
          {user && !user.anonymous ? (
            <SignedInSecurity onNotice={showNotice} />
          ) : (
            <>
              <div className="mb-4 flex items-start gap-2 rounded-xl bg-blue-50/70 px-4 py-3 text-sm text-navy-800">
                <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                <p>
                  <span className="font-semibold">{t('anonymousAccount')}.</span> {t('anonymousText')}
                </p>
              </div>
              <PrivateKeyStart
                onCreated={(key) => {
                  showNotice(t('historySaved'));
                  setRevealedKey(key);
                }}
                onRestored={showNotice}
              />
            </>
          )}
        </Section>

        {/* 2. The two optional choices, each saved the moment it is switched. */}
        <Section icon={<LockKeyhole className="h-5 w-5" />} title={t('choicesTitle')} text={t('choicesText')}>
          <div className="space-y-3">
            <ChoiceRow
              icon={<BarChart3 className="h-5 w-5" />}
              label={t('analyticsOptIn')}
              text={t('analyticsText')}
              checked={analytics}
              busy={savingChoice !== null}
              saved={savedChoice === 'analytics'}
              onToggle={() => void toggleChoice('analytics')}
            />
            <ChoiceRow
              icon={<Sparkles className="h-5 w-5" />}
              label={t('learningOptIn')}
              text={t('learningOptInText')}
              checked={learning}
              busy={savingChoice !== null}
              saved={savedChoice === 'learning'}
              onToggle={() => void toggleChoice('learning')}
            >
              <details className="group mt-3 border-t border-blue-50 pt-3">
                <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-blue-700">
                  {t('learningDetails')}
                  <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" aria-hidden="true" />
                </summary>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-navy-600">
                  <li className="flex gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-700" aria-hidden="true" />
                    {t('learningKept')}
                  </li>
                  <li className="flex gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-700" aria-hidden="true" />
                    {t('learningNotKept')}
                  </li>
                </ul>
              </details>
              {learning && <p className="mt-2 text-xs leading-relaxed text-navy-600">{t('learningOffNote')}</p>}
            </ChoiceRow>
          </div>
        </Section>

        {/* 3. Take a copy, or remove everything. */}
        <Section icon={<Download className="h-5 w-5" />} title={t('privacySection')} text={t('dataActionsText')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col rounded-2xl border border-blue-100 bg-white p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                <Download className="h-4 w-4 text-blue-600" aria-hidden="true" />
                {t('exportData')}
              </p>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-navy-600">{t('exportText')}</p>
              <button className="btn-secondary mt-3 w-full" onClick={() => void exportData('readable')} disabled={exporting}>
                <Download className="h-4 w-4" aria-hidden="true" />
                {exporting ? t('loading') : t('exportAction')}
              </button>
              <button
                type="button"
                className="mt-2 self-center text-xs font-semibold text-blue-700 underline underline-offset-2 disabled:opacity-60"
                onClick={() => void exportData('json')}
                disabled={exporting}
              >
                {t('exportJson')}
              </button>
            </div>
            <div className="flex flex-col rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-rose-800">
                <Trash2 className="h-4 w-4 text-rose-700" aria-hidden="true" />
                {t('deleteData')}
              </p>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-rose-900">{t('deleteText')}</p>
              <button
                className="btn-danger mt-3 w-full"
                onClick={() => {
                  setError('');
                  setShowDelete(true);
                }}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t('deleteAction')}
              </button>
            </div>
          </div>
        </Section>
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
