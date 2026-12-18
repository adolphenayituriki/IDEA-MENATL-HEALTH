import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  BadgeCheck,
  Clock,
  HeartHandshake,
  Inbox,
  LifeBuoy,
  Lock,
  MessageSquareText,
  PenLine,
  Send,
  Smartphone,
  Sparkles,
  Trash2
} from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { CounselingRequest, Counselor, CrisisContact, RiskInfo } from '../types';
import { Alert, LoadingCards, Modal, PageHeader, RiskBadge } from '../components/ui';
import { RiskReason } from '../components/RiskReason';
import { CrisisContactCards } from '../components/CrisisContactCards';
import { Flag } from '../components/LanguageToggle';
import { SaveHistoryButton, useSaveHistory } from '../context/SaveHistoryContext';

type Urgency = 'low' | 'medium' | 'high';

const STATUS_STYLE: Record<CounselingRequest['status'], string> = {
  pending: 'border-gold-200 bg-gold-50 text-gold-800',
  accepted: 'border-green-200 bg-green-50 text-green-800',
  declined: 'border-rose-200 bg-rose-50 text-rose-700',
  completed: 'border-blue-100 bg-blue-50 text-blue-700'
};

const STATUS_DOT: Record<CounselingRequest['status'], string> = {
  pending: 'bg-gold-500',
  accepted: 'bg-green-500',
  declined: 'bg-rose-500',
  completed: 'bg-blue-500'
};

// A calm, stable colour per counsellor, picked from their name.
const AVATAR_TONES = [
  'from-blue-500 to-blue-700',
  'from-green-500 to-green-700',
  'from-gold-500 to-gold-700',
  'from-violet-500 to-violet-700'
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

function toneFor(name: string) {
  let sum = 0;
  for (const char of name) sum += char.charCodeAt(0);
  return AVATAR_TONES[sum % AVATAR_TONES.length];
}

function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-16 w-16 text-xl' : size === 'sm' ? 'h-8 w-8 text-xs' : 'h-12 w-12 text-base';
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-white shadow-sm ${box} ${toneFor(name)}`}
    >
      {initials(name) || '•'}
    </span>
  );
}

/** One choice in a group of option cards (urgency, contact). */
function OptionCard({
  selected,
  onSelect,
  title,
  hint,
  icon,
  tone = 'blue'
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  hint: string;
  icon?: React.ReactNode;
  tone?: 'blue' | 'gold' | 'rose';
}) {
  const ring = {
    blue: 'border-blue-500 bg-blue-50 ring-blue-500/20',
    gold: 'border-gold-500 bg-gold-50 ring-gold-500/25',
    rose: 'border-rose-500 bg-rose-50 ring-rose-500/20'
  }[tone];
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition focus-ring ${
        selected ? `${ring} ring-4` : 'border-blue-100 bg-white hover:border-blue-200 hover:bg-blue-50/40'
      }`}
    >
      {icon}
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-navy-900">{title}</span>
        <span className="mt-0.5 block text-xs leading-snug text-navy-600">{hint}</span>
      </span>
    </button>
  );
}

export function CounsellingPage() {
  const { t, language, locale } = useLanguage();
  const { openCrisis } = useOutletContext<{ openCrisis: () => void }>();
  const [counselors, setCounselors] = useState<Counselor[]>([]);
  const [requests, setRequests] = useState<CounselingRequest[]>([]);
  const [selected, setSelected] = useState<Counselor | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [urgency, setUrgency] = useState<Urgency>('medium');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [risk, setRisk] = useState<RiskInfo | null>(null);
  const [contacts, setContacts] = useState<CrisisContact[]>([]);
  const [followUps, setFollowUps] = useState<Record<string, string>>({});
  const [followUpBusy, setFollowUpBusy] = useState('');
  const [threadRisk, setThreadRisk] = useState<{ risk: RiskInfo; contacts: CrisisContact[] } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CounselingRequest | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [listNotice, setListNotice] = useState('');
  const { saved, openSaveHistory } = useSaveHistory();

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

  const urgencyLabel: Record<Urgency, string> = {
    low: t('urgencyLow'),
    medium: t('urgencyMedium'),
    high: t('urgencyHigh')
  };

  const openRequest = (counselor: Counselor | null) => {
    setSelected(counselor);
    setRequestOpen(true);
  };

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
        urgency
      });
      setRequests((current) => [result.request, ...current]);
      setMessage('');
      setRisk(result.risk);
      setContacts(result.crisisContacts || []);
      const name = result.counselor.displayName;
      setNotice(`${t('requestSent')} ${t('matchedWith')} ${name}${name.endsWith('.') ? '' : '.'}`);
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

  const confirmDelete = async () => {
    const target = pendingDelete;
    if (!target) return;
    setDeleting(true);
    setError('');
    try {
      await api.counseling.remove(target.id);
      setRequests((current) => current.filter((item) => item.id !== target.id));
      setListNotice(t('conversationDeleted'));
      setPendingDelete(null);
    } catch (deleteError) {
      setError(getApiError(deleteError, t('errorGeneric')));
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const counsellorName = (request: CounselingRequest) =>
    counselors.find((item) => item.id === request.counselorId)?.displayName;

  const howSteps = [
    { icon: PenLine, title: t('counselHow1'), text: t('counselHow1Text') },
    { icon: Lock, title: t('counselHow2'), text: t('counselHow2Text') },
    { icon: MessageSquareText, title: t('counselHow3'), text: t('counselHow3Text') }
  ];

  return (
    <div>
      <PageHeader eyebrow={t('navCounselling')} title={t('counsellingTitle')} subtitle={t('counsellingSubtitle')} action={<SaveHistoryButton />} />

      {/* How it works */}
      <section aria-labelledby="counsel-how" className="mb-10">
        <h2 id="counsel-how" className="sr-only">{t('counselHowTitle')}</h2>
        <ol className="grid gap-px overflow-hidden rounded-2xl border border-blue-100 bg-blue-100 md:grid-cols-3">
          {howSteps.map((step, index) => (
            <li key={step.title} className="flex gap-4 bg-white p-5">
              <span className="relative shrink-0">
                <step.icon className="h-7 w-7 text-blue-600" aria-hidden="true" />
                <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white">
                  {index + 1}
                </span>
              </span>
              <span>
                <span className="block font-semibold text-navy-900">{step.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-navy-600">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
        <Link
          to="/crisis"
          className="mt-3 flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50/70 px-4 py-3 text-sm font-medium text-rose-800 transition hover:bg-rose-50 focus-ring"
        >
          <LifeBuoy className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          {t('counselNotEmergency')}
        </Link>
      </section>

      {loading ? (
        <LoadingCards count={6} label={t('loading')} />
      ) : (
        <div className="space-y-12">
          {/* Counsellors */}
          <section aria-labelledby="counsel-list">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <h2 id="counsel-list" className="flex items-center gap-2 font-display text-2xl font-semibold text-navy-900">
                {t('counsellors')}
                <BadgeCheck className="h-6 w-6 text-green-600" aria-label={t('verified')} />
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {/* Auto-match card comes first: the easiest choice for someone unsure. */}
              <article className="relative flex flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 to-navy-800 p-6 text-white shadow-lg shadow-blue-900/20">
                <Sparkles className="h-8 w-8 text-gold-300" aria-hidden="true" />
                <h3 className="mt-4 font-display text-xl font-semibold">{t('counselMatchTitle')}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-blue-50">{t('counselMatchText')}</p>
                <button
                  type="button"
                  className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50 focus-ring"
                  aria-haspopup="dialog"
                  onClick={() => openRequest(null)}
                >
                  <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                  {t('autoMatch')}
                </button>
              </article>

              {counselors.map((counselor) => (
                <article
                  key={counselor.id}
                  className="flex flex-col rounded-2xl border border-blue-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-start gap-3">
                    <Avatar name={counselor.displayName} size="lg" />
                    <div className="min-w-0">
                      <h3 className="flex items-center gap-1.5 font-semibold text-navy-900">
                        <span className="truncate">{counselor.displayName}</span>
                        <BadgeCheck className="h-4 w-4 shrink-0 text-green-600" aria-label={t('verified')} />
                      </h3>
                      <p className="text-sm text-navy-600">{counselor.title}</p>
                    </div>
                  </div>

                  <p className="mt-4 line-clamp-3 flex-1 text-sm leading-relaxed text-navy-700">{counselor.bio}</p>

                  <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-blue-50/70 px-3 py-2">
                      <dt className="flex items-center gap-1 font-medium text-navy-600">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('responseTime')}
                      </dt>
                      <dd className="mt-0.5 font-bold text-navy-900">~{counselor.responseTimeHours}h</dd>
                    </div>
                    <div className="rounded-lg bg-blue-50/70 px-3 py-2">
                      <dt className="font-medium text-navy-600">{t('counselSpeaks')}</dt>
                      <dd className="mt-1 flex items-center gap-1.5">
                        {counselor.languages.map((code) => (
                          <span key={code} title={code === 'rw' ? t('kinyarwanda') : t('english')}>
                            <Flag code={code} className="h-5 w-5" />
                          </span>
                        ))}
                      </dd>
                    </div>
                  </dl>

                  {counselor.specialties.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Specialties">
                      {counselor.specialties.map((specialty) => (
                        <li key={specialty} className="rounded-full border border-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700">
                          {specialty}
                        </li>
                      ))}
                    </ul>
                  )}

                  <button
                    type="button"
                    className="btn-primary mt-5 justify-center"
                    aria-haspopup="dialog"
                    onClick={() => openRequest(counselor)}
                  >
                    <PenLine className="h-4 w-4" aria-hidden="true" />
                    {t('requestSession')}
                  </button>
                </article>
              ))}
            </div>
          </section>

          {/* My conversations */}
          <section aria-labelledby="counsel-mine">
            <h2 id="counsel-mine" className="mb-5 font-display text-2xl font-semibold text-navy-900">{t('myRequests')}</h2>
            {!requestOpen && error && <div className="mb-4"><Alert tone="danger">{error}</Alert></div>}
            {listNotice && <div className="mb-4" aria-live="polite"><Alert tone="info">{listNotice}</Alert></div>}
            {!saved && requests.length > 0 && (
              <div className="mb-4 flex flex-col gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-start gap-2 text-sm leading-relaxed text-navy-700">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                  {t('counselSaveHint')}
                </p>
                <button type="button" className="btn-secondary shrink-0" onClick={openSaveHistory}>
                  {t('saveHistory')}
                </button>
              </div>
            )}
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
                  <RiskReason risk={threadRisk.risk} />
                </Alert>
                {threadRisk.contacts.length > 0 && <CrisisContactCards contacts={threadRisk.contacts} compact />}
              </div>
            )}

            {requests.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-blue-200 bg-white px-6 py-12 text-center">
                <Inbox className="h-10 w-10 text-blue-300" aria-hidden="true" />
                <p className="mt-3 font-semibold text-navy-900">{t('noRequests')}</p>
                <button type="button" className="btn-primary mt-5" onClick={() => openRequest(null)}>
                  <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                  {t('autoMatch')}
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {requests.map((request) => {
                  const open = request.status === 'pending' || request.status === 'accepted';
                  const name = counsellorName(request);
                  return (
                    <article key={request.id} className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
                      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 bg-blue-50/50 px-5 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          {name ? <Avatar name={name} size="sm" /> : <HeartHandshake className="h-6 w-6 text-blue-600" aria-hidden="true" />}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-navy-900">{name || t('counsellorLabel')}</p>
                            <p className="text-xs text-navy-600">
                              {t('counselStarted')}{' '}
                              {request.createdAt ? new Date(request.createdAt).toLocaleDateString(locale, { dateStyle: 'medium' }) : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[request.status]}`}>
                            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[request.status]}`} />
                            {statusLabel[request.status]}
                          </span>
                          {request.risk.level !== 'low' && <RiskBadge level={request.risk.level} />}
                          <span className="rounded-full border border-blue-100 bg-white px-2.5 py-1 text-xs font-medium text-navy-700">
                            {t('urgencyLabel')}: {urgencyLabel[request.urgency]}
                          </span>
                          <button
                            type="button"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-navy-500 transition hover:bg-rose-50 hover:text-rose-700 focus-ring"
                            onClick={() => {
                              setListNotice('');
                              setPendingDelete(request);
                            }}
                            aria-label={`${t('deleteConversation')}${name ? `: ${name}` : ''}`}
                            title={t('deleteConversation')}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </header>

                      <div className="space-y-3 px-5 py-5">
                        {/* The first message, then the conversation, as chat bubbles. */}
                        <Bubble mine text={request.message} label={t('youLabel')} />
                        {(request.thread || []).map((item) => (
                          <Bubble
                            key={item.id}
                            mine={item.author !== 'counsellor'}
                            text={item.text}
                            label={item.author === 'counsellor' ? name || t('counsellorLabel') : t('youLabel')}
                            time={item.createdAt ? new Date(item.createdAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }) : undefined}
                          />
                        ))}
                        {open && request.awaitingReplyFrom === 'counsellor' && (
                          <p className="flex items-center gap-2 text-xs font-medium text-navy-600">
                            <span aria-hidden="true" className="loader-bars flex h-3 items-end gap-[3px]">
                              {[0, 1, 2].map((bar) => (
                                <span key={bar} className="block h-full w-[3px] rounded-full bg-blue-400" />
                              ))}
                            </span>
                            {t('noResponseYet')}
                          </p>
                        )}
                      </div>

                      {open ? (
                        <form
                          className="flex items-end gap-2 border-t border-blue-100 bg-blue-50/30 px-4 py-3"
                          onSubmit={(event) => void sendFollowUp(event, request.id)}
                        >
                          <textarea
                            className="input min-h-[44px] flex-1 resize-y bg-white"
                            rows={1}
                            maxLength={5000}
                            aria-label={t('followUpPlaceholder')}
                            placeholder={t('followUpPlaceholder')}
                            value={followUps[request.id] || ''}
                            onChange={(event) => setFollowUps((current) => ({ ...current, [request.id]: event.target.value }))}
                          />
                          <button
                            className="btn-primary h-11 shrink-0 px-4"
                            disabled={followUpBusy === request.id || !(followUps[request.id] || '').trim()}
                            aria-label={t('sendFollowUp')}
                          >
                            <Send className="h-4 w-4" aria-hidden="true" />
                            <span className="hidden sm:inline">{followUpBusy === request.id ? t('loading') : t('sendFollowUp')}</span>
                          </button>
                        </form>
                      ) : (
                        <p className="border-t border-blue-100 bg-blue-50/30 px-5 py-3 text-xs font-medium text-navy-600">
                          {t('conversationClosed')}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <Modal open={requestOpen} onClose={closeModal} title={t('requestTitle')} wide>
        {requestOpen && (
          <form className="space-y-5" onSubmit={submit}>
            <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3">
              {selected ? (
                <Avatar name={selected.displayName} />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-navy-800 text-gold-300">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium text-navy-600">{t('counselWriting')}</p>
                <p className="font-semibold text-navy-900">{selected ? selected.displayName : t('autoMatch')}</p>
                <p className="mt-0.5 text-xs leading-snug text-navy-600">{selected ? selected.title : t('autoMatchIntro')}</p>
              </div>
            </div>

            <div>
              <label className="label" htmlFor="counsel-message">{t('messageLabel')}</label>
              <textarea
                id="counsel-message"
                className="input min-h-32 resize-y"
                maxLength={5000}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder={t('requestIntro')}
              />
              <p className="mt-1 flex items-center justify-between text-xs font-medium text-navy-500">
                <span className="inline-flex items-center gap-1">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  {t('counselHow2Text')}
                </span>
                <span>{message.length}/5000</span>
              </p>
            </div>

            <fieldset>
              <legend className="label">{t('urgencyLabel')}</legend>
              <div role="radiogroup" aria-label={t('urgencyLabel')} className="grid gap-2 sm:grid-cols-3">
                <OptionCard selected={urgency === 'low'} onSelect={() => setUrgency('low')} title={t('urgencyLow')} hint={t('counselUrgencyLowHint')} />
                <OptionCard selected={urgency === 'medium'} onSelect={() => setUrgency('medium')} title={t('urgencyMedium')} hint={t('counselUrgencyMediumHint')} tone="gold" />
                <OptionCard selected={urgency === 'high'} onSelect={() => setUrgency('high')} title={t('urgencyHigh')} hint={t('counselUrgencyHighHint')} tone="rose" />
              </div>
            </fieldset>

            {/* Replies only ever arrive in the app: we never ask for an email or phone number. */}
            <p className="flex items-start gap-2.5 border border-blue-100 bg-blue-50/60 p-3 text-sm leading-relaxed text-navy-700">
              <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
              {t('counselReplyHere')}
            </p>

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
                  <RiskReason risk={risk} />
                </Alert>
                {contacts.length > 0 && <CrisisContactCards contacts={contacts} compact />}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-blue-100 pt-4 sm:flex-row sm:justify-end">
              <button type="button" className="btn-secondary w-full sm:w-auto" onClick={closeModal}>{t('close')}</button>
              <button className="btn-primary w-full sm:w-auto" disabled={sending || !message.trim()}>
                <Send className="h-4 w-4" />
                {sending ? t('loading') : t('sendRequest')}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={pendingDelete !== null} onClose={() => setPendingDelete(null)} title={t('deleteConversation')}>
        {pendingDelete && (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-navy-800">{t('confirmDeleteConversation')}</p>
            <p className="text-sm font-semibold text-navy-900">
              {counsellorName(pendingDelete) || t('counsellorLabel')}
              {pendingDelete.createdAt ? ` · ${new Date(pendingDelete.createdAt).toLocaleDateString(locale, { dateStyle: 'medium' })}` : ''}
            </p>
            {(pendingDelete.status === 'pending' || pendingDelete.status === 'accepted') && (
              <Alert tone="warning">{t('counselDeleteOpenNote')}</Alert>
            )}
            <p className="text-sm text-navy-600">{t('counselDeleteNote')}</p>
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn-secondary w-full sm:w-auto" onClick={() => setPendingDelete(null)}>
                {t('cancel')}
              </button>
              <button type="button" className="btn-danger w-full sm:w-auto" disabled={deleting} onClick={() => void confirmDelete()}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {deleting ? t('loading') : t('delete')}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Bubble({ mine, text, label, time }: { mine: boolean; text: string; label: string; time?: string }) {
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 sm:max-w-[75%] ${
          mine ? 'rounded-br-md bg-blue-600 text-white' : 'rounded-bl-md border border-blue-100 bg-blue-50 text-navy-900'
        }`}
      >
        <p className={`mb-1 text-xs font-semibold ${mine ? 'text-blue-100' : 'text-blue-700'}`}>
          {label}
          {time && <span className={`ml-2 font-normal ${mine ? 'text-blue-100/80' : 'text-navy-500'}`}>{time}</span>}
        </p>
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{text}</p>
      </div>
    </div>
  );
}
