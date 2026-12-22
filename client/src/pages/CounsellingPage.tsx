import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  LifeBuoy,
  Lock,
  PenLine,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../i18n/translations';
import type { CounselingRequest, Counselor, CrisisContact, MatchTopic, RiskInfo } from '../types';
import { Alert, LoadingCards, Modal, PageHeader } from '../components/ui';
import { RiskReason } from '../components/RiskReason';
import { CrisisContactCards } from '../components/CrisisContactCards';
import { Flag } from '../components/LanguageToggle';
import { SaveHistoryButton, useSaveHistory } from '../context/SaveHistoryContext';

type Urgency = 'low' | 'medium' | 'high';

const REFRESH_MS = 60_000;
/** A bio longer than this (about two lines on a card) gets "Read more". */
const BIO_PREVIEW_CHARS = 110;
const SPECIALTIES_SHOWN = 4;

const STATUS_STYLE: Record<CounselingRequest['status'], string> = {
  pending: 'border-gold-200 bg-gold-50 text-gold-800',
  accepted: 'border-green-200 bg-green-50 text-green-800',
  declined: 'border-rose-200 bg-rose-50 text-rose-700',
  completed: 'border-blue-100 bg-blue-50 text-blue-700'
};

type CounsellorSuggestion = Awaited<ReturnType<typeof api.counseling.suggest>>;

/** Label for each topic the server can recognise in what someone wrote. */
const TOPIC_LABEL: Record<MatchTopic, TranslationKey> = {
  stress: 'matchTopicStress',
  anxiety: 'matchTopicAnxiety',
  depression: 'matchTopicDepression',
  trauma: 'matchTopicTrauma',
  grief: 'matchTopicGrief',
  family: 'matchTopicFamily',
  relationships: 'matchTopicRelationships',
  school: 'matchTopicSchool',
  work: 'matchTopicWork',
  addiction: 'matchTopicAddiction',
  abuse: 'matchTopicAbuse',
  sleep: 'matchTopicSleep',
  selfesteem: 'matchTopicSelfesteem'
};

/** Example requests: one tap fills the "find a counsellor" box. */
const STARTERS: TranslationKey[] = ['counselStarterExams', 'counselStarterLow', 'counselStarterSleep', 'counselStarterFamily', 'counselStarterLoss'];

/** Short topics that help someone start writing. Tapping one adds it to the message. */
const TOPICS: TranslationKey[] = ['topicStress', 'topicSadness', 'topicFamily', 'topicRelationships', 'topicSchoolWork', 'topicGrief'];

// A calm, stable colour per counsellor, picked from their name.
const AVATAR_TONES = ['from-blue-500 to-blue-700', 'from-green-500 to-green-700', 'from-gold-500 to-gold-700', 'from-violet-500 to-violet-700'];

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
  const box = size === 'lg' ? 'h-14 w-14 text-lg' : size === 'sm' ? 'h-10 w-10 text-sm' : 'h-12 w-12 text-base';
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold text-white shadow-sm ${box} ${toneFor(name)}`}>
      {initials(name) || '•'}
    </span>
  );
}

const isOpen = (request: CounselingRequest) => request.status === 'pending' || request.status === 'accepted';
/** The counsellor wrote last and the person has not answered yet. */
const hasNewReply = (request: CounselingRequest) => isOpen(request) && request.awaitingReplyFrom === 'user';

export function CounsellingPage() {
  const { t, language, locale } = useLanguage();
  const { openCrisis } = useOutletContext<{ openCrisis: () => void }>();
  const { saved, openSaveHistory } = useSaveHistory();

  const [counselors, setCounselors] = useState<Counselor[]>([]);
  const [requests, setRequests] = useState<CounselingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [listNotice, setListNotice] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  // Writing a new request
  const [selected, setSelected] = useState<Counselor | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [urgency, setUrgency] = useState<Urgency>('medium');
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [sent, setSent] = useState<{ name: string; risk: RiskInfo; contacts: CrisisContact[] } | null>(null);

  // Finding a counsellor for what the person describes
  const [issue, setIssue] = useState('');
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState('');
  const [suggestion, setSuggestion] = useState<CounsellorSuggestion | null>(null);
  const issueRef = useRef<HTMLTextAreaElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // Counsellor cards opened with "Read more"
  const [openProfiles, setOpenProfiles] = useState<Set<string>>(() => new Set());
  const toggleProfile = (id: string) =>
    setOpenProfiles((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Follow-ups and deleting
  const [followUps, setFollowUps] = useState<Record<string, string>>({});
  const [followUpBusy, setFollowUpBusy] = useState('');
  const [threadRisk, setThreadRisk] = useState<{ risk: RiskInfo; contacts: CrisisContact[] } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CounselingRequest | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      try {
        const [counselorList, requestList] = await Promise.all([api.counseling.counselors(language), api.counseling.requests()]);
        setCounselors(counselorList);
        setRequests(requestList);
        if (!quiet) setError('');
      } catch {
        if (!quiet) setError(t('errorGeneric'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [language, t]
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Replies arrive without reloading: check quietly every minute while the page is on screen.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  // Open the most useful conversation first: one with a new reply, otherwise the only one.
  // Done once only, so closing every conversation keeps them closed.
  const autoOpened = useRef(false);
  useEffect(() => {
    if (autoOpened.current || requests.length === 0) return;
    autoOpened.current = true;
    const withReply = requests.find(hasNewReply);
    if (withReply) setExpanded(withReply.id);
    else if (requests.length === 1) setExpanded(requests[0].id);
  }, [requests]);

  const statusLabel = useMemo<Record<CounselingRequest['status'], string>>(
    () => ({ pending: t('statusPending'), accepted: t('statusAccepted'), declined: t('statusDeclined'), completed: t('statusCompleted') }),
    [t]
  );

  const counsellorName = (request: CounselingRequest) => counselors.find((item) => item.id === request.counselorId)?.displayName;
  const formatDate = (value?: string) => (value ? new Date(value).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) : '');
  const formatTime = (value?: string) => (value ? new Date(value).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' }) : undefined);

  const available = counselors.length > 0;
  const newReplies = requests.filter(hasNewReply).length;

  const suggest = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = issue.trim();
    if (suggesting) return;
    if (text.length < 3) {
      // Nothing typed yet: point to the box and the examples instead of doing nothing.
      setSuggestError(t('counselFindEmpty'));
      issueRef.current?.focus();
      return;
    }
    setSuggesting(true);
    setSuggestError('');
    try {
      const result = await api.counseling.suggest({ text, language });
      if (result.suggestions.length === 0) {
        setSuggestion(null);
        setSuggestError(t('counselNoMatch'));
      } else {
        setSuggestion(result);
        // On phones the results are below the fold: bring them into view.
        window.requestAnimationFrame(() =>
          resultsRef.current?.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
            block: 'start'
          })
        );
      }
    } catch (suggestFailure) {
      setSuggestion(null);
      setSuggestError(getApiError(suggestFailure, t('errorGeneric')));
    } finally {
      setSuggesting(false);
    }
  };

  /** Open the writing box; what the person already typed in "find a counsellor" becomes the start of the message. */
  const openRequest = (counselor: Counselor | null, prefill = '') => {
    if (prefill.trim()) setMessage((current) => (current.trim() ? current : prefill.trim()));
    setSelected(counselor);
    setSent(null);
    setFormError('');
    setRequestOpen(true);
  };

  const closeModal = () => {
    setRequestOpen(false);
    setSelected(null);
    setSent(null);
    setFormError('');
  };

  const addTopic = (topic: string) => {
    setMessage((current) => (current.toLowerCase().includes(topic.toLowerCase()) ? current : current.trim() ? `${topic}. ${current}` : `${topic}. `));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!message.trim() || sending) return;
    setSending(true);
    setFormError('');
    try {
      const result = await api.counseling.request({ counselorId: selected?.id, message, language, urgency });
      setRequests((current) => [result.request, ...current]);
      setExpanded(result.request.id);
      setMessage('');
      setUrgency('medium');
      setSent({ name: result.counselor.displayName, risk: result.risk, contacts: result.crisisContacts || [] });
      void api.research.track({ event: 'counsellor_requested', feature: 'counseling', language, riskLevel: result.risk.level });
    } catch (submitError) {
      setFormError(getApiError(submitError, t('errorGeneric')));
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
      setThreadRisk(result.risk.level === 'high' || result.risk.level === 'crisis' ? { risk: result.risk, contacts: result.crisisContacts || [] } : null);
    } catch (sendError) {
      setError(getApiError(sendError, t('errorGeneric')));
    } finally {
      setFollowUpBusy('');
    }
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
    } catch (deleteError) {
      setError(getApiError(deleteError, t('errorGeneric')));
    } finally {
      setPendingDelete(null);
      setDeleting(false);
    }
  };

  const sentIsUrgent = sent && (sent.risk.level === 'high' || sent.risk.level === 'crisis');

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow={t('navCounselling')} title={t('counsellingTitle')} subtitle={t('counselShortSubtitle')} action={<SaveHistoryButton />} />

      {/* Start: short steps, one question, a search-style box, and the privacy promise.
          Starts at blue-700, not blue-600: white and light-blue text on blue-600 is below the 4.5:1 contrast for small text. */}
      <section aria-labelledby="counsel-start" className="overflow-hidden rounded-2xl bg-gradient-to-br from-blue-700 to-navy-800 text-white shadow-lg shadow-blue-900/20">
        {/* Phones: one column (question, box, examples). Wide screens: question and examples left, box right. */}
        <div className="grid gap-3 p-4 sm:p-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-6 lg:gap-y-2.5">
          <div className="lg:col-start-1 lg:row-start-1">
            {/* Where the person is in the process. */}
            <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-semibold" aria-label={t('counselStepsLabel')}>
              {[t('counselStep1'), t('counselStep2'), t('counselStep3')].map((step, index) => {
                const current = (suggestion ? 1 : 0) === index;
                return (
                  <li key={step} className="flex items-center gap-1.5 whitespace-nowrap" aria-current={current ? 'step' : undefined}>
                    {index > 0 && <span aria-hidden="true" className="h-px w-3 bg-white/30 sm:w-4" />}
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                        current ? 'bg-gold-400 text-navy-900' : 'bg-white/15 text-white'
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className={current ? 'text-white' : 'text-blue-100'}>{step}</span>
                  </li>
                );
              })}
            </ol>

            <h2 id="counsel-start" className="mt-2.5 font-display text-lg font-semibold leading-tight sm:text-xl">
              {t('counselFindTitle')}
            </h2>
            <p className="mt-0.5 text-sm text-white/90">{t('counselFindLabel')}</p>
          </div>

          {loading ? null : available ? (
            // Describe the issue, get counsellors suggested for it.
            <form className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center" onSubmit={(event) => void suggest(event)}>
              {/* Search-style box: the button sits inside, so the next step is obvious. */}
              <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-md ring-gold-300/70 transition focus-within:ring-4 sm:flex-row sm:items-end">
                <label htmlFor="counsel-issue" className="sr-only">
                  {t('counselFindTitle')}
                </label>
                <textarea
                  ref={issueRef}
                  id="counsel-issue"
                  className="block min-w-0 flex-1 resize-none border-0 bg-transparent px-2 py-1.5 text-base text-navy-900 placeholder:text-navy-400 focus:outline-none focus:ring-0"
                  rows={2}
                  maxLength={1000}
                  value={issue}
                  onChange={(event) => {
                    setIssue(event.target.value);
                    if (suggestError) setSuggestError('');
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder={t('counselFindPlaceholder')}
                />
                <button
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-gold-400 px-4 text-sm font-bold text-navy-900 shadow-sm transition hover:bg-gold-300 focus-ring disabled:cursor-wait sm:text-base"
                  disabled={suggesting}
                >
                  <Sparkles className={`h-4 w-4 ${suggesting ? 'animate-spin' : ''}`} aria-hidden="true" />
                  {suggesting ? t('counselFinding') : t('counselFindButton')}
                  {!suggesting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>

              <button
                type="button"
                className="mt-2 inline-flex items-center gap-1.5 rounded py-1 text-xs font-semibold text-white underline decoration-white/50 underline-offset-4 transition hover:decoration-white focus-ring"
                aria-haspopup="dialog"
                onClick={() => openRequest(null, issue)}
              >
                <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                {t('counselWriteWithoutChoosing')}
              </button>
            </form>
          ) : (
            <p className="rounded-xl bg-white/10 px-4 py-3 text-sm leading-relaxed text-white lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
              {t('counselNoneAvailable')}
            </p>
          )}

          {/* One tap fills the box: helps people who do not know how to start. */}
          {!loading && available && (
            <div className="flex flex-wrap items-center gap-1 lg:col-start-1 lg:row-start-2">
              <span className="mr-0.5 text-xs font-semibold text-blue-100">{t('counselTry')}</span>
              {STARTERS.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-controls="counsel-issue"
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition focus-ring ${
                    issue === t(key) ? 'border-gold-300 bg-gold-400 text-navy-900' : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  }`}
                  onClick={() => {
                    setIssue(t(key));
                    setSuggestError('');
                    issueRef.current?.focus();
                  }}
                >
                  {t(key)}
                </button>
              ))}
            </div>
          )}
        </div>
        <p className="flex items-center gap-2 border-t border-white/15 bg-navy-900/40 px-4 py-2 text-xs font-medium text-white sm:px-5 sm:text-sm">
          <Lock className="h-4 w-4 shrink-0 text-gold-300" aria-hidden="true" />
          {t('counselPrivateShort')}
        </p>
      </section>

      {/* Suggested counsellors for what the person described. */}
      <div aria-live="polite" ref={resultsRef} className="scroll-mt-20">
        {suggestError && (
          <div className="mt-4">
            <Alert tone={suggestError === t('counselFindEmpty') ? 'info' : 'danger'}>{suggestError}</Alert>
          </div>
        )}
        {suggestion && (
          <section aria-labelledby="counsel-suggested" className="mt-4 rounded-2xl border border-blue-200 bg-white p-3 shadow-sm sm:p-4">
            {(suggestion.risk.level === 'high' || suggestion.risk.level === 'crisis') && (
              <div className="mb-4 space-y-3">
                <Alert tone="danger" title={t('safetyNote')}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p>{suggestion.risk.level === 'crisis' ? t('riskBannerCrisis') : t('riskBannerHigh')}</p>
                    <button type="button" className="btn-danger shrink-0" onClick={openCrisis}>
                      <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                      {t('showCrisisContacts')}
                    </button>
                  </div>
                </Alert>
                {suggestion.crisisContacts.length > 0 && <CrisisContactCards contacts={suggestion.crisisContacts} compact />}
              </div>
            )}

            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="counsel-suggested" className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
                  <Sparkles className="h-5 w-5 text-gold-500" aria-hidden="true" />
                  {t('counselSuggestedTitle')}
                </h2>
                <p className="mt-0.5 text-sm text-navy-600">
                  {suggestion.topics.length > 0
                    ? `${t('counselSuggestedFor')}: ${suggestion.topics.map((topic) => t(TOPIC_LABEL[topic])).join(', ')}`
                    : t('counselSuggestedGeneral')}
                </p>
              </div>
              <button
                type="button"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-navy-500 transition hover:bg-blue-50 focus-ring"
                onClick={() => setSuggestion(null)}
                aria-label={t('close')}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <ul className="mt-3 space-y-2">
              {suggestion.suggestions.map((item, index) => {
                const counselor = counselors.find((entry) => entry.id === item.counselorId);
                if (!counselor) return null;
                return (
                  <li
                    key={item.counselorId}
                    className={`flex flex-col gap-2.5 rounded-xl border p-3 sm:flex-row sm:items-center ${index === 0 ? 'border-blue-300 bg-blue-50/60' : 'border-blue-100'}`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <Avatar name={counselor.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-navy-900">
                          {counselor.displayName}
                          <BadgeCheck className="h-3.5 w-3.5 text-green-600" aria-label={t('verified')} />
                          {index === 0 && <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white">{t('counselBestMatch')}</span>}
                          {counselor.title && <span className="font-normal text-navy-600">· {counselor.title}</span>}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {item.topics.map((topic) => (
                            <span key={topic} className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-800">
                              <Check className="mr-0.5 inline h-3 w-3" aria-hidden="true" />
                              {t(TOPIC_LABEL[topic])}
                            </span>
                          ))}
                          {item.speaksLanguage && (
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800">
                              {language === 'rw' ? t('counselSpeaksKinyarwanda') : t('counselSpeaksEnglish')}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2 py-0.5 text-xs text-navy-600">
                            <Clock className="h-3 w-3" aria-hidden="true" />~{counselor.responseTimeHours}h
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`${index === 0 ? 'btn-primary' : 'btn-secondary'} shrink-0 justify-center py-2 text-sm`}
                      aria-haspopup="dialog"
                      onClick={() => openRequest(counselor, issue)}
                    >
                      <PenLine className="h-4 w-4" aria-hidden="true" />
                      {t('counselWriteTo').replace('{name}', counselor.displayName)}
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs text-navy-600">{t('counselSuggestNote')}</p>
          </section>
        )}
      </div>

      {loading ? (
        <div className="mt-6">
          <LoadingCards count={3} label={t('loading')} />
        </div>
      ) : (
        <>
          {/* Conversations come first: a returning person is here to read a reply. */}
          {requests.length > 0 && (
            <section aria-labelledby="counsel-mine" className="mt-6">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 id="counsel-mine" className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
                  {t('counselMine')}
                  {newReplies > 0 && (
                    <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-bold text-white">{newReplies}</span>
                  )}
                </h2>
                <button
                  type="button"
                  className="btn-ghost px-3"
                  onClick={() => void load(true)}
                  disabled={refreshing}
                  aria-label={t('refresh')}
                  title={t('refresh')}
                >
                  <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
                  <span className="hidden sm:inline">{t('refresh')}</span>
                </button>
              </div>

              <div className="space-y-2" aria-live="polite">
                {error && <Alert tone="danger">{error}</Alert>}
                {listNotice && <Alert tone="info">{listNotice}</Alert>}
                {threadRisk && (
                  <div className="space-y-3">
                    <Alert tone="danger" title={t('safetyNote')}>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p>{threadRisk.risk.level === 'crisis' ? t('riskBannerCrisis') : t('riskBannerHigh')}</p>
                        <button type="button" className="btn-danger shrink-0" onClick={openCrisis}>
                          <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                          {t('showCrisisContacts')}
                        </button>
                      </div>
                      <RiskReason risk={threadRisk.risk} />
                    </Alert>
                    {threadRisk.contacts.length > 0 && <CrisisContactCards contacts={threadRisk.contacts} compact />}
                  </div>
                )}
              </div>

              <ul className="mt-2 space-y-2">
                {requests.map((request) => {
                  const open = isOpen(request);
                  const name = counsellorName(request) || t('counsellorLabel');
                  const isExpanded = expanded === request.id;
                  const fresh = hasNewReply(request);
                  const last = request.thread?.length ? request.thread[request.thread.length - 1] : null;
                  const preview = last ? `${last.author === 'counsellor' ? `${name}: ` : `${t('youLabel')}: `}${last.text}` : request.message;
                  return (
                    <li key={request.id} className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${fresh ? 'border-blue-300' : 'border-blue-100'}`}>
                      <button
                        type="button"
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-blue-50/50 focus-ring"
                        aria-expanded={isExpanded}
                        aria-controls={`conversation-${request.id}`}
                        onClick={() => setExpanded(isExpanded ? null : request.id)}
                      >
                        <Avatar name={name} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate font-semibold text-navy-900">{name}</span>
                            <span className="shrink-0 text-xs text-navy-600">{formatDate(request.lastActivityAt || request.createdAt)}</span>
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            {fresh ? (
                              <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-bold text-white">{t('counselNewReply')}</span>
                            ) : (
                              <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[request.status]}`}>
                                {open && request.awaitingReplyFrom === 'counsellor' ? t('counselWaitingReply') : statusLabel[request.status]}
                              </span>
                            )}
                          </span>
                          {!isExpanded && <span className={`mt-1 block truncate text-sm ${fresh ? 'font-semibold text-navy-900' : 'text-navy-600'}`}>{preview}</span>}
                        </span>
                        <ChevronDown className={`h-5 w-5 shrink-0 text-navy-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                      </button>

                      {isExpanded && (
                        <div id={`conversation-${request.id}`} className="border-t border-blue-100">
                          <div className="max-h-[60vh] space-y-3 overflow-y-auto bg-blue-50/30 px-4 py-4">
                            <Bubble mine text={request.message} label={t('youLabel')} time={formatTime(request.createdAt)} />
                            {(request.thread || []).map((item) => (
                              <Bubble
                                key={item.id}
                                mine={item.author !== 'counsellor'}
                                text={item.text}
                                label={item.author === 'counsellor' ? name : t('youLabel')}
                                time={formatTime(item.createdAt)}
                              />
                            ))}
                            {open && request.awaitingReplyFrom === 'counsellor' && (
                              <p className="flex items-center gap-2 text-xs font-medium text-navy-600">
                                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                {t('counselWaitingReplyLong')}
                              </p>
                            )}
                          </div>

                          {open ? (
                            <form className="flex items-end gap-2 border-t border-blue-100 px-3 py-3" onSubmit={(event) => void sendFollowUp(event, request.id)}>
                              <textarea
                                className="input max-h-40 min-h-[48px] flex-1 resize-none bg-white"
                                rows={1}
                                maxLength={5000}
                                aria-label={t('followUpPlaceholder')}
                                placeholder={t('followUpPlaceholder')}
                                value={followUps[request.id] || ''}
                                onChange={(event) => setFollowUps((current) => ({ ...current, [request.id]: event.target.value }))}
                              />
                              <button
                                className="btn-primary h-12 w-12 shrink-0 p-0 sm:w-auto sm:px-4"
                                disabled={followUpBusy === request.id || !(followUps[request.id] || '').trim()}
                                aria-label={t('sendFollowUp')}
                              >
                                <Send className="h-4 w-4" aria-hidden="true" />
                                <span className="hidden sm:inline">{t('sendFollowUp')}</span>
                              </button>
                            </form>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-blue-100 px-4 py-3">
                              <p className="text-xs font-medium text-navy-600">{t('conversationClosed')}</p>
                              {available && (
                                <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => openRequest(null)}>
                                  <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                                  {t('counselWriteButton')}
                                </button>
                              )}
                            </div>
                          )}

                          <div className="flex justify-end border-t border-blue-50 px-3 py-1.5">
                            <button
                              type="button"
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-navy-600 transition hover:bg-rose-50 hover:text-rose-700 focus-ring"
                              onClick={() => {
                                setListNotice('');
                                setPendingDelete(request);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              {t('deleteConversation')}
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              {!saved && (
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-blue-50/60 px-3 py-2 text-xs text-navy-700">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
                  <span className="min-w-0 flex-1">{t('counselSaveShort')}</span>
                  <button type="button" className="shrink-0 rounded font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900 focus-ring" onClick={openSaveHistory}>
                    {t('saveHistory')}
                  </button>
                </p>
              )}
            </section>
          )}

          {requests.length === 0 && error && (
            <div className="mt-6">
              <Alert tone="danger">{error}</Alert>
            </div>
          )}

          {/* Counsellors: for people who want to choose. */}
          {available && (
            <section aria-labelledby="counsel-list" className="mt-10">
              <h2 id="counsel-list" className="flex items-center gap-2 font-display text-xl font-semibold text-navy-900">
                {t('counselChoose')}
                <BadgeCheck className="h-5 w-5 text-green-600" aria-hidden="true" />
              </h2>
              <p className="mt-1 text-sm text-navy-600">{t('counselChooseText')}</p>

              <ul className="mt-4 grid gap-3 md:grid-cols-2">
                {counselors.map((counselor) => (
                  <li key={counselor.id} className="flex flex-col rounded-2xl border border-blue-100 bg-white p-4 shadow-sm">
                    <div className="flex items-start gap-3">
                      <Avatar name={counselor.displayName} size="lg" />
                      <div className="min-w-0 flex-1">
                        <h3 className="flex items-center gap-1.5 font-semibold text-navy-900">
                          <span className="truncate">{counselor.displayName}</span>
                          <BadgeCheck className="h-4 w-4 shrink-0 text-green-600" aria-label={t('verified')} />
                        </h3>
                        {counselor.title && <p className="text-sm text-navy-600">{counselor.title}</p>}
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-navy-600">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />~{counselor.responseTimeHours}h
                          </span>
                          <span className="inline-flex items-center gap-1">
                            {counselor.languages.map((code) => (
                              <span key={code} title={code === 'rw' ? t('kinyarwanda') : t('english')}>
                                <Flag code={code} className="h-4 w-4" />
                                <span className="sr-only">{code === 'rw' ? t('kinyarwanda') : t('english')}</span>
                              </span>
                            ))}
                          </span>
                        </p>
                      </div>
                    </div>
                    {(() => {
                      // Long bios and long topic lists are cut short; "Read more" shows the rest.
                      const fullOpen = openProfiles.has(counselor.id);
                      const hasMore = (counselor.bio?.length || 0) > BIO_PREVIEW_CHARS || counselor.specialties.length > SPECIALTIES_SHOWN;
                      const specialties = fullOpen ? counselor.specialties : counselor.specialties.slice(0, SPECIALTIES_SHOWN);
                      return (
                        <div id={`counsellor-profile-${counselor.id}`}>
                          {counselor.bio && (
                            <p className={`mt-3 whitespace-pre-line text-sm leading-relaxed text-navy-700 ${fullOpen ? '' : 'line-clamp-2'}`}>{counselor.bio}</p>
                          )}
                          {specialties.length > 0 && (
                            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={t('counselSpecialties')}>
                              {specialties.map((specialty) => (
                                <li key={specialty} className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">
                                  {specialty}
                                </li>
                              ))}
                              {!fullOpen && counselor.specialties.length > SPECIALTIES_SHOWN && (
                                <li className="px-1 py-1 text-xs text-navy-600">+{counselor.specialties.length - SPECIALTIES_SHOWN}</li>
                              )}
                            </ul>
                          )}
                          {hasMore && (
                            <button
                              type="button"
                              className="mt-2 inline-flex items-center gap-1 rounded text-sm font-semibold text-blue-700 hover:text-blue-900 hover:underline focus-ring"
                              aria-expanded={fullOpen}
                              aria-controls={`counsellor-profile-${counselor.id}`}
                              onClick={() => toggleProfile(counselor.id)}
                            >
                              {fullOpen ? t('readLess') : t('readMore')}
                              <ChevronDown className={`h-4 w-4 transition-transform ${fullOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })()}
                    <button type="button" className="btn-secondary mt-4 justify-center" aria-haspopup="dialog" onClick={() => openRequest(counselor)}>
                      <PenLine className="h-4 w-4" aria-hidden="true" />
                      {t('counselWriteTo').replace('{name}', counselor.displayName)}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <Modal open={requestOpen} onClose={closeModal} title={sent ? t('counselSentTitle') : t('counselWriteButton')} wide>
        {requestOpen &&
          (sent ? (
            // After sending: a clear confirmation instead of the form.
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-2 text-center">
                <CheckCircle2 className="h-12 w-12 text-green-600" aria-hidden="true" />
                <p className="font-semibold text-navy-900">{t('counselSentTo').replace('{name}', sent.name)}</p>
                <p className="text-sm text-navy-600">{t('counselSentText')}</p>
              </div>
              {sentIsUrgent && (
                <div className="space-y-3">
                  <Alert tone="danger" title={t('safetyNote')}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p>{sent.risk.level === 'crisis' ? t('riskBannerCrisis') : t('riskBannerHigh')}</p>
                      <button type="button" className="btn-danger shrink-0" onClick={openCrisis}>
                        <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                        {t('showCrisisContacts')}
                      </button>
                    </div>
                    <RiskReason risk={sent.risk} />
                  </Alert>
                  {sent.contacts.length > 0 && <CrisisContactCards contacts={sent.contacts} compact />}
                </div>
              )}
              <button type="button" className="btn-primary w-full" onClick={closeModal}>
                {t('counselSeeConversation')}
              </button>
            </div>
          ) : (
            <form className="space-y-3.5" onSubmit={submit}>
              {/* Who the message goes to, as one slim row. */}
              <div className="flex items-center gap-2.5 rounded-xl bg-blue-50/70 px-3 py-2">
                {selected ? (
                  <Avatar name={selected.displayName} size="sm" />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-700 to-navy-800 text-gold-300">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
                <p className="min-w-0 text-sm text-navy-700">
                  {t('counselWriting')}{' '}
                  <span className="font-semibold text-navy-900">{selected ? selected.displayName : t('counselAnyAvailable')}</span>
                </p>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-navy-700">{t('counselTopicsLabel')}</p>
                <div className="flex flex-wrap gap-1.5">
                  {TOPICS.map((key) => {
                    const added = message.toLowerCase().includes(t(key).toLowerCase());
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={added}
                        onClick={() => addTopic(t(key))}
                        className={`min-h-[32px] rounded-full border px-2.5 text-xs font-medium transition focus-ring ${
                          added ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-200 bg-white text-navy-800 hover:bg-blue-50'
                        }`}
                      >
                        {added && <Check className="mr-1 inline h-3 w-3" aria-hidden="true" />}
                        {t(key)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-navy-700" htmlFor="counsel-message">{t('messageLabel')}</label>
                <textarea
                  id="counsel-message"
                  className="input min-h-28 resize-y"
                  maxLength={5000}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder={t('counselMessageHint')}
                />
                <p className="mt-1 flex items-center justify-between gap-2 text-xs text-navy-600">
                  <span className="inline-flex items-center gap-1">
                    <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {t('counselPrivateLine')}
                  </span>
                  <span>{message.length}/5000</span>
                </p>
              </div>

              <fieldset>
                <legend className="mb-1.5 text-xs font-semibold text-navy-700">{t('counselWhenLabel')}</legend>
                <div role="radiogroup" aria-label={t('counselWhenLabel')} className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['low', t('counselUrgencyLowHint'), 'border-blue-500 bg-blue-50'],
                      ['medium', t('counselUrgencyMediumHint'), 'border-gold-500 bg-gold-50'],
                      ['high', t('counselUrgencyHighHint'), 'border-rose-500 bg-rose-50']
                    ] as Array<[Urgency, string, string]>
                  ).map(([value, label, active]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={urgency === value}
                      onClick={() => setUrgency(value)}
                      className={`min-h-[40px] rounded-lg border px-1.5 py-1.5 text-center text-xs font-semibold leading-snug transition focus-ring ${
                        urgency === value ? `${active} text-navy-900 ring-2 ring-blue-500/20` : 'border-blue-100 bg-white text-navy-700 hover:bg-blue-50/50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              {formError && <Alert tone="danger">{formError}</Alert>}

              {/* Shown just before sending: replies are not instant, so danger needs a call. */}
              <Link to="/crisis" onClick={closeModal} className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 transition hover:bg-rose-100 focus-ring">
                <LifeBuoy className="mt-px h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                {t('counselNotEmergency')}
              </Link>

              <div className="flex flex-col-reverse gap-2 border-t border-blue-100 pt-4 sm:flex-row sm:justify-end">
                <button type="button" className="btn-secondary w-full sm:w-auto" onClick={closeModal}>
                  {t('cancel')}
                </button>
                <button className="btn-primary w-full sm:w-auto" disabled={sending || !message.trim()}>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {sending ? t('loading') : t('sendRequest')}
                </button>
              </div>
            </form>
          ))}
      </Modal>

      <Modal open={pendingDelete !== null} onClose={() => setPendingDelete(null)} title={t('deleteConversation')}>
        {pendingDelete && (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-navy-800">{t('confirmDeleteConversation')}</p>
            {isOpen(pendingDelete) && <Alert tone="warning">{t('counselDeleteOpenNote')}</Alert>}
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
      <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[75%] ${mine ? 'rounded-br-md bg-blue-600 text-white' : 'rounded-bl-md border border-blue-100 bg-white text-navy-900'}`}>
        <p className={`mb-0.5 text-xs font-semibold ${mine ? 'text-blue-100' : 'text-blue-700'}`}>
          {label}
          {time && <span className={`ml-2 font-normal ${mine ? 'text-blue-100/80' : 'text-navy-500'}`}>{time}</span>}
        </p>
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{text}</p>
      </div>
    </div>
  );
}
