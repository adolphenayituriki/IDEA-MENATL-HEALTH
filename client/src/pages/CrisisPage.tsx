import { useEffect, useState } from 'react';
import { AlertTriangle, Check, HeartHandshake, LifeBuoy, Phone, ShieldCheck } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { CrisisContact } from '../types';
import { Alert, PageHeader, Spinner } from '../components/ui';
import { CrisisContactCards } from '../components/CrisisContactCards';

const reasons = [
  { value: 'immediate_danger', en: 'I am in immediate danger', rw: 'Ndi mu kaga gahita' },
  { value: 'suicidal_thoughts', en: 'I am having thoughts of ending my life', rw: 'Ntekereza kwiyahura' },
  { value: 'self_harm', en: 'I want to hurt myself', rw: 'Ndashaka kwigirira nabi' },
  { value: 'unsafe_home', en: 'My home is not safe', rw: 'Urugo rwanjye ntiritekanye' },
  { value: 'needs_support', en: 'I need to talk to someone now', rw: 'Nkeneye kuvugana n’umuntu ubu' }
] as const;

export function CrisisPage() {
  const { t, language } = useLanguage();
  const [contacts, setContacts] = useState<CrisisContact[]>([]);
  const [reason, setReason] = useState<(typeof reasons)[number]['value']>('needs_support');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.crisis
      .contacts()
      .then(setContacts)
      .catch(() => setError(t('errorGeneric')))
      .finally(() => setLoading(false));
  }, [t]);

  const sendAlert = async () => {
    setSending(true);
    setError('');
    try {
      const result = await api.crisis.alert(reason, language);
      setMessage(result.message);
      if (result.contacts.length) setContacts(result.contacts);
      void api.research.track({ event: 'crisis_button', feature: 'crisis', language, riskLevel: 'crisis' });
    } catch (alertError) {
      setError(getApiError(alertError, t('errorGeneric')));
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <PageHeader eyebrow={t('navCrisis')} title={t('crisisTitle')} subtitle={t('crisisSubtitle')} />

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="space-y-5">
          <div className="relative overflow-hidden rounded-xl border border-rose-200 bg-rose-50 p-5 sm:p-6">
            <div className="relative">
              <span className="chip border-rose-200 bg-white text-rose-800">
                <AlertTriangle className="h-3.5 w-3.5" />
                {t('immediateDanger')}
              </span>
              <h2 className="mt-4 font-display text-4xl text-rose-950">{t('callNow')}: 112</h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-rose-900">{t('requestRiskNotice')}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a href="tel:112" className="btn-danger px-5 py-2.5">
                  <Phone className="h-4 w-4" />
                  {t('call')} 112
                </a>
                <a href="tel:114" className="btn-secondary border-rose-200 px-5 py-2.5 text-rose-900">
                  <Phone className="h-4 w-4" />
                  {t('call')} 114
                </a>
              </div>
            </div>
          </div>

          <div className="panel-strong p-4 sm:p-5">
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-clay-100 text-clay-800">
                <LifeBuoy className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-2xl">{t('crisisPanelTitle')}</h2>
                <p className="muted mt-1">{t('crisisNoShame')}</p>
              </div>
            </div>

            <div className="grid gap-2">
              {reasons.map((item) => (
                <label
                  key={item.value}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${
                    reason === item.value ? 'border-clay-300 bg-clay-50 text-clay-950' : 'border-sage-100 bg-white text-dusk hover:border-sage-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="crisis-reason"
                    className="mt-0.5 h-5 w-5 shrink-0 accent-clay-700"
                    checked={reason === item.value}
                    onChange={() => setReason(item.value)}
                  />
                  {item[language]}
                </label>
              ))}
            </div>

            {message && (
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-sage-50 px-4 py-3 text-sm text-sage-900">
                <Check className="mt-0.5 h-4 w-4 shrink-0" />
                {message}
              </div>
            )}
            {error && <p className="mt-4 text-sm font-medium text-clay-700">{error}</p>}

            <button className="btn-danger mt-4 w-full" onClick={() => void sendAlert()} disabled={sending}>
              <LifeBuoy className="h-4 w-4" />
              {sending ? t('loading') : t('showCrisisContacts')}
            </button>
            <p className="mt-3 text-xs leading-relaxed text-dusk">{t('alertRecorded')}</p>
          </div>
        </section>

        <aside className="space-y-5">
          <Alert tone="danger" title={t('contactWarning')}>
            {t('emergencyNote')}
          </Alert>

          <div className="panel p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl">{t('contactsTitle')}</h2>
              <span className="chip"><ShieldCheck className="h-3.5 w-3.5" />{t('verified')}</span>
            </div>
            {loading ? <Spinner label={t('loading')} /> : <CrisisContactCards contacts={contacts} compact />}
          </div>

          <div className="rounded-xl border border-sage-100 bg-sage-50/60 p-4 text-sm leading-relaxed text-sage-900">
            <HeartHandshake className="mb-2 h-5 w-5" />
            {t('footerDisclaimer')}
          </div>
        </aside>
      </div>
    </div>
  );
}
