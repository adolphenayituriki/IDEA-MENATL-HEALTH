import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { Modal } from './ui';

/** Features where Nzigira keeps what the person writes or shares. Everything else is open to browse. */
const CONSENT_ROUTES = ['/chat', '/journal', '/mood', '/counselling', '/career'];

function needsConsent(pathname: string): boolean {
  if (CONSENT_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))) return true;
  // The group list is browsable; inside a group people post.
  return pathname.startsWith('/community/');
}

export function ConsentGate() {
  const { t, language } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const [open, setOpen] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [learning, setLearning] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // A locked account cannot read its consent yet; check again once it is unlocked.
  const waiting = authLoading || Boolean(user?.locked);
  const gated = needsConsent(pathname);

  useEffect(() => {
    if (waiting) {
      setOpen(false);
      return;
    }
    let active = true;
    api.privacy
      .consent()
      .then(({ consent }) => {
        if (!active) return;
        setAccepted(Boolean(consent));
        if (consent) {
          setEmergency(consent.emergencyUnderstanding);
          setAnalytics(consent.analyticsOptIn);
          setLearning(Boolean(consent.learningOptIn));
          setPrivacy(true);
        }
      })
      .catch(() => {
        if (active) setAccepted(false);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [waiting, user?.userId]);

  // Visitors can look around freely; the agreement is only asked for where Nzigira keeps what they share.
  useEffect(() => {
    setOpen(loaded && !waiting && !accepted && gated);
  }, [loaded, waiting, accepted, gated]);

  const notNow = () => {
    setOpen(false);
    setError('');
    navigate('/', { replace: true });
  };

  const submit = async () => {
    if (!emergency || !privacy) {
      setError(t('consentRequired'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.privacy.saveConsent({
        version: '2026-12-04',
        analyticsOptIn: analytics,
        learningOptIn: learning,
        emergencyUnderstanding: emergency
      });
      await api.research.track({ event: 'consent_given', language, meta: { analytics, learning } });
      setAccepted(true);
    } catch {
      setError(t('errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return null;

  return (
    <Modal open={open} onClose={() => undefined} title={t('consentModalTitle')} wide closeable={false}>
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm leading-relaxed text-blue-900">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
          <p>{t('consentModalText')}</p>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-blue-100 bg-white p-3 text-sm leading-relaxed">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600" checked={emergency} onChange={(event) => setEmergency(event.target.checked)} />
          <span>{t('consentEmergency')}</span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-blue-100 bg-white p-3 text-sm leading-relaxed">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600" checked={privacy} onChange={(event) => setPrivacy(event.target.checked)} />
          <span>{t('consentPrivacy')}</span>
        </label>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-blue-100 bg-white p-3 text-sm leading-relaxed">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600" checked={analytics} onChange={(event) => setAnalytics(event.target.checked)} />
          <span>{t('consentAnalytics')}</span>
        </label>

        {/* Optional and off unless chosen: helping the AI learn is never a condition for help. */}
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-blue-100 bg-white p-3 text-sm leading-relaxed">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600" checked={learning} onChange={(event) => setLearning(event.target.checked)} />
          <span>
            <span className="block font-medium text-ink">{t('learningOptIn')}</span>
            <span className="mt-0.5 block text-xs text-dusk">{t('learningOptInShort')}</span>
          </span>
        </label>

        {error && <p className="text-sm font-medium text-clay-700">{error}</p>}

        <div className="flex flex-col-reverse gap-2 border-t border-blue-100 pt-3 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary w-full sm:w-auto" onClick={notNow}>
            {t('consentNotNow')}
          </button>
          <button className="btn-primary w-full sm:w-auto" disabled={saving} onClick={submit}>
            {saving ? t('loading') : t('acceptAndContinue')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
