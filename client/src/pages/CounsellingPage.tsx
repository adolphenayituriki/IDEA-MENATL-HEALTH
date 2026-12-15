import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Clock, HeartHandshake, Languages, LifeBuoy, Send, ShieldCheck } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { CounselingRequest, Counselor, CrisisContact, RiskInfo } from '../types';
import { Alert, EmptyState, LoadingCards, Modal, PageHeader, RiskBadge } from '../components/ui';
import { CrisisContactCards } from '../components/CrisisContactCards';

const statusTone: Record<CounselingRequest['status'], string> = {
  pending: 'chip risk-moderate',
  accepted: 'chip risk-low',
  declined: 'chip risk-high',
  completed: 'chip bg-sage-100 text-sage-900'
};

export function CounsellingPage() {
  const { t, language, locale } = useLanguage();
  const { openCrisis } = useOutletContext<{ openCrisis: () => void }>();
  const [counselors, setCounselors] = useState<Counselor[]>([]);
  const [requests, setRequests] = useState<CounselingRequest[]>([]);
  const [selected, setSelected] = useState<Counselor | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [urgency, setUrgency] = useState<'low' | 'medium' | 'high'>('medium');
  const [contactPreference, setContactPreference] = useState<'in_app' | 'email'>('in_app');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [risk, setRisk] = useState<RiskInfo | null>(null);
  const [contacts, setContacts] = useState<CrisisContact[]>([]);
  const [followUps, setFollowUps] = useState<Record<string, string>>({});
  const [followUpBusy, setFollowUpBusy] = useState('');
  const [threadRisk, setThreadRisk] = useState<{ risk: RiskInfo; contacts: CrisisContact[] } | null>(null);

  const load = useCallback(async () => {
    try {
      const [counselorList, requestList] = await Promise.all([
        api.counseling.counselors(language),
        api.counseling.requests()
      ]);
      setCounselors(counselorList);
      setRequests(requestList);
    } catch {
      setError(t('errorGeneric'));
    } finally {
      setLoading(false);
    }
  }, [language, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const statusLabel = useMemo<Record<CounselingRequest['status'], string>>(
    () => ({
      pending: t('statusPending'),
      accepted: t('statusAccepted'),
      declined: t('statusDeclined'),
      completed: t('statusCompleted')
    }),
    [t]
  );

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!message.trim() || sending) return;
    setSending(true);
    setError('');
    setNotice('');
    try {
      const result = await api.counseling.request({
        counselorId: selected?.id,
        message,
        language,
        urgency,
        contactPreference,
        email: contactPreference === 'email' ? email.trim() || undefined : undefined
      });
      setRequests((current) => [result.request, ...current]);
      setMessage('');
      setEmail('');
      setRisk(result.risk);
      setContacts(result.crisisContacts || []);
      setNotice(`${t('requestSent')} ${t('matchedWith')} ${result.counselor.displayName}.`);
      void api.research.track({ event: 'counsellor_requested', feature: 'counseling', language, riskLevel: result.risk.level });
    } catch (submitError) {
      setError(getApiError(submitError, t('errorGeneric')));
    } finally {
      setSending(false);
    }
  };

  const sendFollowUp = async (event: React.FormEvent, id: string) => {
    event.preventDefault();
    const text = (followUps[id] || '').trim();
    if (!text) return;
    setFollowUpBusy(id);
    setError('');
    try {
      const result = await api.counseling.followUp(id, text);
      setRequests((current) => current.map((item) => (item.id === id ? result.request : item)));
      setFollowUps((current) => ({ ...current, [id]: '' }));
      setThreadRisk(
        result.risk.level === 'high' || result.risk.level === 'crisis'
          ? { risk: result.risk, contacts: result.crisisContacts || [] }
          : null
      );
    } catch (sendError) {
      setError(getApiError(sendError, t('errorGeneric')));
    } finally {
      setFollowUpBusy('');
    }
  };

  const closeModal = () => {
    setRequestOpen(false);
    setSelected(null);
    setRisk(null);
    setContacts([]);
    setNotice('');
    setError('');
  };

  return (
    <div>
      <PageHeader eyebrow={t('navCounselling')} title={t('counsellingTitle')} subtitle={t('counsellingSubtitle')} />

      {loading ? (
        <LoadingCards count={6} label={t('loading')} />
      ) : (
        <div className="space-y-10">
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl">{t('counsellors')}</h2>
              <div className="flex items-center gap-2">
                <button
                  className="btn-primary"
                  aria-haspopup="dialog"
                  onClick={() => {
                    setSelected(null);
                    setRequestOpen(true);
                  }}
                >
                  <HeartHandshake className="h-4 w-4" />
                  {t('autoMatch')}
                </button>
                <span className="chip"><ShieldCheck className="h-3.5 w-3.5" />{t('verified')}</span>
              </div>
            </div>
            {counselors.length === 0 ? (
              <EmptyState title={t('counsellors')} text={t('noRequests')} />
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {counselors.map((counselor) => (
                  <article key={counselor.id} className="panel flex flex-col p-4">
                    <div className="mb-4 flex items-start gap-3">
                      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-sage-100 font-display text-xl text-sage-800">
                        {counselor.displayName.charAt(0)}
                      </span>
                      <div>
                        <h3 className="font-semibold">{counselor.displayName}</h3>
                        <p className="text-sm text-dusk">{counselor.title}</p>
                      </div>
                    </div>
                    <p className="flex-1 text-sm leading-relaxed text-dusk">{counselor.bio}</p>
                    <div className="mt-4 space-y-2 text-xs text-dusk">
                      <p className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-sage-700" />
                        {t('responseTime')} {counselor.responseTimeHours}h
                      </p>
                      <p className="flex items-center gap-2">
                        <Languages className="h-3.5 w-3.5 text-sage-700" />
                        {counselor.languages.map((code) => (code === 'rw' ? t('kinyarwanda') : t('english'))).join(' · ')}
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {counselor.specialties.map((specialty) => (
                        <span key={specialty} className="chip bg-white">{specialty}</span>
                      ))}
                    </div>
                    <button
                      className="btn-primary mt-5"
                      onClick={() => {
                        setSelected(counselor);
                        setRequestOpen(true);
                      }}
                    >
                      <HeartHandshake className="h-4 w-4" />
                      {t('requestSession')}
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-4 font-display text-2xl">{t('myRequests')}</h2>
            {!requestOpen && error && <div className="mb-4"><Alert tone="danger">{error}</Alert></div>}
            {threadRisk && (
              <div className="mb-4 space-y-3">
                <Alert tone="danger" title={t('safetyNote')}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p>{threadRisk.risk.level === 'crisis' ? t('riskBannerCrisis') : t('riskBannerHigh')}</p>
                    <button type="button" className="btn-danger shrink-0" onClick={openCrisis}>
                      <LifeBuoy className="h-4 w-4" />
                      {t('showCrisisContacts')}
                    </button>
                  </div>
                </Alert>
                {threadRisk.contacts.length > 0 && <CrisisContactCards contacts={threadRisk.contacts} compact />}
              </div>
            )}
            {requests.length === 0 ? (
              <EmptyState title={t('myRequests')} text={t('noRequests')} />
            ) : (
              <div className="space-y-3">
                {requests.map((request) => (
                  <article key={request.id} className="panel p-4 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={statusTone[request.status]}>{statusLabel[request.status]}</span>
                          {request.risk.level !== 'low' && <RiskBadge level={request.risk.level} />}
                          <span className="chip bg-white">{t('urgencyLabel')}: {request.urgency}</span>
                        </div>
                        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink">{request.message}</p>
                      </div>
                      <p className="shrink-0 text-xs text-dusk">
                        {request.createdAt ? new Date(request.createdAt).toLocaleDateString(locale, { dateStyle: 'medium' }) : ''}
                      </p>
                    </div>
                    {(request.thread || []).length > 0 && (
                      <div className="mt-3 space-y-2">
                        {request.thread.map((item) => (
                          <div
                            key={item.id}
                            className={`rounded-lg p-3 ${item.author === 'counsellor' ? 'bg-sage-50' : 'ml-6 bg-blue-50'}`}
                          >
                            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-sage-800">
                              {item.author === 'counsellor' ? t('counsellorLabel') : t('youLabel')}
                              {item.createdAt && (
                                <span className="ml-2 font-normal normal-case tracking-normal text-dusk">
                                  {new Date(item.createdAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })}
                                </span>
                              )}
                            </p>
                            <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{item.text}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    {request.status === 'pending' || request.status === 'accepted' ? (
                      <>
                        {request.awaitingReplyFrom === 'counsellor' && (
                          <p className="mt-3 text-xs text-dusk">{t('noResponseYet')}</p>
                        )}
                        <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => void sendFollowUp(event, request.id)}>
                          <textarea
                            className="input min-h-16 flex-1 resize-y"
                            maxLength={5000}
                            aria-label={t('followUpPlaceholder')}
                            placeholder={t('followUpPlaceholder')}
                            value={followUps[request.id] || ''}
                            onChange={(event) => setFollowUps((current) => ({ ...current, [request.id]: event.target.value }))}
                          />
                          <button
                            className="btn-secondary shrink-0 self-end"
                            disabled={followUpBusy === request.id || !(followUps[request.id] || '').trim()}
                          >
                            <Send className="h-4 w-4" />
                            {followUpBusy === request.id ? t('loading') : t('sendFollowUp')}
                          </button>
                        </form>
                      </>
                    ) : (
                      <p className="mt-3 text-xs text-dusk">{t('conversationClosed')}</p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <Modal open={requestOpen} onClose={closeModal} title={t('requestTitle')} wide>
        {requestOpen && (
          <form className="space-y-4" onSubmit={submit}>
            <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm leading-relaxed text-blue-900">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm shadow-blue-600/25">
                <HeartHandshake className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-navy-900">{selected ? selected.displayName : t('autoMatch')}</p>
                {selected && <p className="text-xs font-medium text-blue-500">{selected.title}</p>}
                <p className="mt-1">{selected ? t('requestIntro') : t('autoMatchIntro')}</p>
              </div>
            </div>

            <div>
              <label className="label" htmlFor="counsel-message">{t('messageLabel')}</label>
              <textarea
                id="counsel-message"
                className="input min-h-28 resize-y"
                maxLength={5000}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={t('requestIntro')}
              />
              <p className="mt-1 text-right text-[11px] font-medium text-blue-400">{message.length}/5000</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="urgency">{t('urgencyLabel')}</label>
                <select id="urgency" className="input" value={urgency} onChange={(event) => setUrgency(event.target.value as typeof urgency)}>
                  <option value="low">{t('urgencyLow')}</option>
                  <option value="medium">{t('urgencyMedium')}</option>
                  <option value="high">{t('urgencyHigh')}</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="contact-preference">{t('contactPreference')}</label>
                <select
                  id="contact-preference"
                  className="input"
                  value={contactPreference}
                  onChange={(event) => setContactPreference(event.target.value as typeof contactPreference)}
                >
                  <option value="in_app">{t('inApp')}</option>
                  <option value="email">{t('emailOptional')}</option>
                </select>
              </div>
            </div>

            {contactPreference === 'email' && (
              <div>
                <label className="label" htmlFor="counsel-email">{t('emailOptional')}</label>
                <input
                  id="counsel-email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
            )}

            {notice && <Alert tone="info">{notice}</Alert>}
            {error && <p className="text-sm font-medium text-clay-700">{error}</p>}
            {risk && (risk.level === 'high' || risk.level === 'crisis') && (
              <div className="space-y-3">
                <Alert tone="danger" title={t('safetyNote')}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p>{risk.level === 'crisis' ? t('riskBannerCrisis') : t('riskBannerHigh')}</p>
                    <button type="button" className="btn-danger shrink-0" onClick={openCrisis}>
                      <LifeBuoy className="h-4 w-4" />
                      {t('showCrisisContacts')}
                    </button>
                  </div>
                </Alert>
                {contacts.length > 0 && <CrisisContactCards contacts={contacts} compact />}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-blue-100 pt-3 sm:flex-row sm:justify-end">
              <button type="button" className="btn-secondary w-full sm:w-auto" onClick={closeModal}>{t('close')}</button>
              <button className="btn-primary w-full sm:w-auto" disabled={sending || !message.trim()}>
                <Send className="h-4 w-4" />
                {sending ? t('loading') : t('sendRequest')}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
