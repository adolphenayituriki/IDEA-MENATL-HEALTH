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
  Search,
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
import { NEW_MESSAGE_EVENT } from '../hooks/useUnreadMessages';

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

/** The counsellor's photo when they added one; otherwise their initials on a calm colour. */
function Avatar({ name, size = 'md', photoUrl }: { name: string; size?: 'sm' | 'md' | 'lg'; photoUrl?: string | null }) {
  const box = size === 'lg' ? 'h-14 w-14 text-lg' : size === 'sm' ? 'h-10 w-10 text-sm' : 'h-12 w-12 text-base';
  const [broken, setBroken] = useState(false);
  if (photoUrl && !broken) {
    return (
      <img
        src={photoUrl}
        alt=""
        loading="lazy"
        onError={() => setBroken(true)}
        className={`shrink-0 rounded-full object-cover shadow-sm ring-2 ring-white ${box}`}
      />
    );
  }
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
  const [finderOpen, setFinderOpen] = useState(false);
  const finderIssueRef = useRef<HTMLTextAreaElement>(null);

  // Filter for the counsellor list: name or topic search, one topic, one language.
  const [counselQuery, setCounselQuery] = useState('');
  const [counselTopic, setCounselTopic] = useState<string | null>(null);
  const [counselLang, setCounselLang] = useState<'en' | 'rw' | null>(null);
  const counselTopics = useMemo(() => {
    // Topics come from what counsellors wrote; the same topic in different case counts once.
    const seen = new Map<string, { label: string; count: number }>();
    for (const counselor of counselors) {
      for (const specialty of counselor.specialties) {
        const key = specialty.trim().toLowerCase();
        if (!key) continue;
        const entry = seen.get(key);
        if (entry) entry.count += 1;
        else seen.set(key, { label: specialty.trim(), count: 1 });
      }
    }
    return [...seen.entries()]
      .sort((first, second) => second[1].count - first[1].count || first[1].label.localeCompare(second[1].label))
      .slice(0, 12)
      .map(([key, value]) => ({ key, label: value.label }));
  }, [counselors]);
  // Smart search: when the typed words match nothing directly, the server reads their meaning
  // (Kinyarwanda, English, typing mistakes) and says which counsellors cover it.
  type SmartResult = { topics: MatchTopic[]; ids: string[]; urgent: boolean };
  const [smart, setSmart] = useState<{ query: string; result: SmartResult } | null>(null);
  const [smartLoading, setSmartLoading] = useState(false);
  const smartCache = useRef(new Map<string, SmartResult>());
  const queryKey = counselQuery.trim().toLowerCase();
  const plainMatches = useMemo(() => {
    if (!queryKey) return counselors;
    return counselors.filter(
      (counselor) =>
        counselor.displayName.toLowerCase().includes(queryKey) ||
        (counselor.title ?? '').toLowerCase().includes(queryKey) ||
        counselor.specialties.some((specialty) => specialty.toLowerCase().includes(queryKey))
    );
  }, [counselors, queryKey]);
  const needsSmart = queryKey.length >= 3 && plainMatches.length === 0;
  useEffect(() => {
    if (!needsSmart) {
      setSmartLoading(false);
      return;
    }
    const cacheKey = `${language}:${queryKey}`;
    const cached = smartCache.current.get(cacheKey);
    if (cached) {
      setSmart({ query: queryKey, result: cached });
      return;
    }
    let cancelled = false;
    setSmartLoading(true);
    // Wait until typing pauses, so the AI is asked once per search, not per letter.
    const timer = window.setTimeout(() => {
      api.counseling
        .search({ text: queryKey, language })
        .then((data) => {
          const result = { topics: data.topics, ids: data.counselorIds, urgent: data.urgent };
          smartCache.current.set(cacheKey, result);
          if (!cancelled) setSmart({ query: queryKey, result });
        })
        .catch(() => {
          if (!cancelled) setSmart({ query: queryKey, result: { topics: [], ids: [], urgent: false } });
        })
        .finally(() => {
          if (!cancelled) setSmartLoading(false);
        });
    }, 650);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [needsSmart, queryKey, language]);
  const smartResult = needsSmart && smart?.query === queryKey ? smart.result : null;

  const filteredCounselors = useMemo(() => {
    const smartIds = smartResult ? new Map(smartResult.ids.map((id, index) => [id, index])) : null;
    const base = smartIds
      ? counselors.filter((counselor) => smartIds.has(counselor.id)).sort((first, second) => smartIds.get(first.id)! - smartIds.get(second.id)!)
      : plainMatches;
    return base.filter((counselor) => {
      const topics = counselor.specialties.map((specialty) => specialty.trim().toLowerCase());
      if (counselTopic && !topics.includes(counselTopic)) return false;
      if (counselLang && !counselor.languages.includes(counselLang)) return false;
      return true;
    });
  }, [counselors, plainMatches, smartResult, counselTopic, counselLang]);
  const counselFiltered = Boolean(counselQuery.trim() || counselTopic || counselLang);
  const clearCounselFilters = () => {
    setCounselQuery('');
    setCounselTopic(null);
    setCounselLang(null);
  };

  // With a conversation going, the other counsellors are folded away until asked for.
  const [showOthers, setShowOthers] = useState(false);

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
    // The header noticed a new reply: show it now instead of at the next minute.
    const onNewMessage = () => void load(true);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(NEW_MESSAGE_EVENT, onNewMessage);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(NEW_MESSAGE_EVENT, onNewMessage);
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
      finderIssueRef.current?.focus();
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
      }
    } catch (suggestFailure) {
      setSuggestion(null);
      setSuggestError(getApiError(suggestFailure, t('errorGeneric')));
    } finally {
      setSuggesting(false);
    }
  };

  /** "Not sure who to choose?": the same search, in a popup, with the suggestions shown inside it. */
  const openFinder = () => {
    setSuggestError('');
    setFinderOpen(true);
  };

  /** Open the writing box; what the person already typed in "find a counsellor" becomes the start of the message. */
  const openRequest = (counselor: Counselor | null, prefill = '') => {
    setFinderOpen(false);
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

  // ---- "Find a counsellor" pieces, shared by the start box and the popup ----

  /** Search-style box: the button sits inside, so the next step is obvious. */
  const renderSearchBox = (id: string, ref: React.RefObject<HTMLTextAreaElement>, autoFocus = false) => (
    <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-md ring-gold-300/70 transition focus-within:ring-4 sm:flex-row sm:items-end">
      <label htmlFor={id} className="sr-only">
        {t('counselFindTitle')}
      </label>
      <textarea
        ref={ref}
        id={id}
        autoFocus={autoFocus}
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
        <Sparkles className={`h-4 w-4 ${suggesting ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
        {suggesting ? t('counselFinding') : t('counselFindButton')}
        {!suggesting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
      </button>
    </div>
  );

  /** Example requests: one tap fills the box. */
  const renderStarters = (controls: string, ref: React.RefObject<HTMLTextAreaElement>, className = '') => (
    <div className={`flex flex-wrap items-center gap-1 ${className}`}>
      <span className="mr-0.5 text-xs font-semibold text-blue-100">{t('counselTry')}</span>
      {STARTERS.map((key) => (
        <button
          key={key}
          type="button"
          aria-controls={controls}
          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition focus-ring ${
            issue === t(key) ? 'border-gold-300 bg-gold-400 text-navy-900' : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
          }`}
          onClick={() => {
            setIssue(t(key));
            setSuggestError('');
            ref.current?.focus();
          }}
        >
          {t(key)}
        </button>
      ))}
    </div>
  );

  /** Crisis help first when needed, then the suggested counsellors with their reasons. */
  const renderSuggestions = (result: CounsellorSuggestion, inPopup: boolean) => (
    <>
      {(result.risk.level === 'high' || result.risk.level === 'crisis') && (
        <div className="mb-4 space-y-3">
          <Alert tone="danger" title={t('safetyNote')}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p>{result.risk.level === 'crisis' ? t('riskBannerCrisis') : t('riskBannerHigh')}</p>
              <button type="button" className="btn-danger shrink-0" onClick={openCrisis}>
                <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                {t('showCrisisContacts')}
              </button>
            </div>
          </Alert>
          {result.crisisContacts.length > 0 && <CrisisContactCards contacts={result.crisisContacts} compact />}
        </div>
      )}

      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-navy-900">
            <Sparkles className="h-5 w-5 text-gold-500" aria-hidden="true" />
            {t('counselSuggestedTitle')}
          </h2>
          <p className="mt-0.5 text-sm text-navy-600">
            {result.topics.length > 0
              ? `${t('counselSuggestedFor')}: ${result.topics.map((topic) => t(TOPIC_LABEL[topic])).join(', ')}`
              : t('counselSuggestedGeneral')}
          </p>
        </div>
        {!inPopup && (
          <button
            type="button"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-navy-500 transition hover:bg-blue-50 focus-ring"
            onClick={() => setSuggestion(null)}
            aria-label={t('close')}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <ul className="mt-3 space-y-2">
        {result.suggestions.map((item, index) => {
          const counselor = counselors.find((entry) => entry.id === item.counselorId);
          if (!counselor) return null;
          return (
            <li
              key={item.counselorId}
              className={`flex flex-col gap-2.5 rounded-xl border p-3 motion-safe:animate-fade-up sm:flex-row sm:items-center ${
                index === 0 ? 'border-blue-300 bg-blue-50/60' : 'border-blue-100 bg-white'
              }`}
              style={{ animationDelay: `${index * 80}ms` }}
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <Avatar name={counselor.displayName} size="sm" photoUrl={counselor.photoUrl} />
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
    </>
  );

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader eyebrow={t('navCounselling')} title={t('counsellingTitle')} subtitle={t('counselShortSubtitle')} action={<SaveHistoryButton />} />

      {/* Start: one slim strip. "Find my counsellor" opens the search popup; "Pick for me" writes straight away.
          Starts at blue-700, not blue-600: white text on blue-600 is below the 4.5:1 contrast for small text. */}
      <section aria-labelledby="counsel-start" className="overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 to-navy-800 text-white shadow-lg shadow-blue-900/20">
        <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
              <Sparkles className="h-5 w-5 text-gold-300" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="counsel-start" className="font-semibold leading-tight">
                {t('counselMatchTitle')}
              </h2>
              <p className="mt-0.5 text-sm text-white/85">{available || loading ? t('counselMatchTextShort') : t('counselNoneAvailable')}</p>
            </div>
          </div>
          {!loading && available && (
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-gold-400 px-4 text-sm font-bold text-navy-900 shadow-sm transition hover:bg-gold-300 focus-ring sm:flex-none"
                aria-haspopup="dialog"
                onClick={openFinder}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {t('counselFindButton')}
              </button>
              <button
                type="button"
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/30 px-4 text-sm font-semibold text-white transition hover:bg-white/10 focus-ring sm:flex-none"
                aria-haspopup="dialog"
                onClick={() => openRequest(null)}
              >
                <PenLine className="h-4 w-4" aria-hidden="true" />
                {t('counselPickForMe')}
              </button>
            </div>
          )}
        </div>
        <p className="flex items-center gap-2 border-t border-white/15 bg-navy-900/40 px-4 py-2 text-xs font-medium text-white sm:px-5">
          <Lock className="h-3.5 w-3.5 shrink-0 text-gold-300" aria-hidden="true" />
          {t('counselPrivateShort')}
        </p>
      </section>

      {/* After the popup closes, its suggestions stay here so the person can come back to them. */}
      {!finderOpen && suggestion && (
        <section aria-label={t('counselSuggestedTitle')} className="mt-4 rounded-2xl border border-blue-200 bg-white p-3 shadow-sm sm:p-4">
          {renderSuggestions(suggestion, false)}
        </section>
      )}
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
                        <Avatar name={name} size="sm" photoUrl={counselors.find((item) => item.id === request.counselorId)?.photoUrl} />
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

          {/* Counsellors: for people who want to choose. Once a conversation has started, the list
              folds away behind one button, so the conversation stays the focus of the page. */}
          {available && requests.length > 0 && !showOthers && (
            <button
              type="button"
              className="mt-6 flex w-full items-center gap-3 rounded-2xl border border-blue-100 bg-white p-3 text-left shadow-sm transition hover:border-blue-200 hover:bg-blue-50/40 focus-ring sm:p-4"
              aria-expanded={false}
              aria-controls="counsel-list-section"
              onClick={() => setShowOthers(true)}
            >
              {/* A few faces, so it is clear what is behind the button. */}
              <span className="flex shrink-0 -space-x-3">
                {counselors.slice(0, 3).map((counselor) => (
                  <span key={counselor.id} className="rounded-full ring-2 ring-white">
                    <Avatar name={counselor.displayName} size="sm" photoUrl={counselor.photoUrl} />
                  </span>
                ))}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-navy-900">
                  {t('counselViewOthers')}
                  <BadgeCheck className="h-4 w-4 shrink-0 text-green-600" aria-hidden="true" />
                </span>
                <span className="block text-xs text-navy-600">{t('counselViewOthersText').replace('{count}', String(counselors.length))}</span>
              </span>
              <ChevronDown className="h-5 w-5 shrink-0 text-navy-500" aria-hidden="true" />
            </button>
          )}

          {available && (requests.length === 0 || showOthers) && (
            <section id="counsel-list-section" aria-labelledby="counsel-list" className={requests.length > 0 ? 'mt-6' : 'mt-10'}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="counsel-list" className="flex items-center gap-2 font-display text-xl font-semibold text-navy-900">
                    {t('counselChoose')}
                    <BadgeCheck className="h-5 w-5 text-green-600" aria-hidden="true" />
                  </h2>
                  <p className="mt-1 text-sm text-navy-600">{t('counselChooseText')}</p>
                </div>
                {requests.length > 0 && (
                  <button
                    type="button"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 focus-ring"
                    aria-expanded
                    aria-controls="counsel-list-section"
                    onClick={() => setShowOthers(false)}
                  >
                    {t('counselHideOthers')}
                    <ChevronDown className="h-4 w-4 rotate-180" aria-hidden="true" />
                  </button>
                )}
              </div>

              {counselors.length > 1 && (
                <div className="mt-4 space-y-3 border border-blue-100 bg-white p-3 sm:p-4" role="search" aria-label={t('counselFilterSearch')}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <label className="relative block flex-1">
                      <span className="sr-only">{t('counselFilterSearch')}</span>
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-500" aria-hidden="true" />
                      <input
                        type="search"
                        value={counselQuery}
                        onChange={(event) => setCounselQuery(event.target.value)}
                        placeholder={t('counselFilterSearch')}
                        className="input h-11 w-full pl-9"
                      />
                    </label>
                    <div className="flex shrink-0 flex-wrap items-center gap-1" role="group" aria-label={t('counselFilterLanguage')}>
                      {([null, 'rw', 'en'] as const).map((code) => (
                        <button
                          key={code ?? 'any'}
                          type="button"
                          aria-pressed={counselLang === code}
                          onClick={() => setCounselLang(code)}
                          className={`inline-flex h-11 items-center gap-1.5 border px-3 text-sm font-semibold transition focus-ring ${
                            counselLang === code ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-100 bg-white text-navy-800 hover:bg-blue-50'
                          }`}
                        >
                          {code ? <Flag code={code} className="h-4 w-4" /> : null}
                          {code === null ? t('counselFilterAnyLanguage') : code === 'rw' ? t('kinyarwanda') : t('english')}
                        </button>
                      ))}
                    </div>
                  </div>
                  {counselTopics.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('counselFilterTopics')}>
                      <span className="mr-1 text-xs font-bold uppercase tracking-wide text-navy-500">{t('counselFilterTopics')}</span>
                      <button
                        type="button"
                        aria-pressed={counselTopic === null}
                        onClick={() => setCounselTopic(null)}
                        className={`border px-2.5 py-1 text-xs font-semibold transition focus-ring ${
                          counselTopic === null ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-100 bg-blue-50/60 text-blue-800 hover:border-blue-300'
                        }`}
                      >
                        {t('filterAll')}
                      </button>
                      {counselTopics.map((topic) => (
                        <button
                          key={topic.key}
                          type="button"
                          aria-pressed={counselTopic === topic.key}
                          onClick={() => setCounselTopic((current) => (current === topic.key ? null : topic.key))}
                          className={`border px-2.5 py-1 text-xs font-semibold transition focus-ring ${
                            counselTopic === topic.key ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-100 bg-blue-50/60 text-blue-800 hover:border-blue-300'
                          }`}
                        >
                          {topic.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {needsSmart && (smartLoading || smartResult) && (
                    <p className="flex flex-wrap items-center gap-1.5 border-l-4 border-blue-600 bg-blue-50 px-3 py-2 text-sm text-navy-800" aria-live="polite">
                      <Sparkles className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                      {smartLoading && !smartResult ? (
                        t('counselSmartLooking')
                      ) : smartResult && smartResult.topics.length > 0 ? (
                        <>
                          {t('counselSmartFor')}
                          {smartResult.topics.map((topic) => (
                            <strong key={topic} className="bg-white px-2 py-0.5 text-xs font-bold text-blue-800">
                              {t(TOPIC_LABEL[topic])}
                            </strong>
                          ))}
                        </>
                      ) : (
                        t('counselSmartNothing')
                      )}
                    </p>
                  )}
                  {smartResult?.urgent && (
                    <p className="border-l-4 border-rose-600 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-900">
                      {t('counselSmartUrgent')}{' '}
                      <Link to="/crisis" className="underline">
                        {t('counselSmartCrisisLink')}
                      </Link>
                    </p>
                  )}
                  {counselFiltered && (
                    <div className="flex items-center justify-between gap-3 text-xs text-navy-600" aria-live="polite">
                      <span>
                        {t('counselShowing').replace('{shown}', String(filteredCounselors.length)).replace('{total}', String(counselors.length))}
                      </span>
                      <button type="button" onClick={clearCounselFilters} className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline focus-ring">
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('counselClearFilters')}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {filteredCounselors.length === 0 && counselFiltered && !smartLoading && (
                <div className="mt-4 border border-dashed border-blue-200 bg-blue-50/40 p-6 text-center">
                  <p className="text-sm font-semibold text-navy-800">{t('counselFilterNoMatch')}</p>
                  <button type="button" onClick={clearCounselFilters} className="btn-secondary mt-3">
                    {t('counselClearFilters')}
                  </button>
                </div>
              )}

              <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                {filteredCounselors.map((counselor) => {
                  // Long bios and long topic lists are cut short; "Read more" shows the rest.
                  const fullOpen = openProfiles.has(counselor.id);
                  const hasMore = (counselor.bio?.length || 0) > BIO_PREVIEW_CHARS || counselor.specialties.length > SPECIALTIES_SHOWN;
                  const specialties = fullOpen ? counselor.specialties : counselor.specialties.slice(0, SPECIALTIES_SHOWN);
                  return (
                    <li key={counselor.id} className="flex flex-col rounded-2xl border border-blue-100 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md">
                      <div className="flex items-center gap-3">
                        <Avatar name={counselor.displayName} size="lg" photoUrl={counselor.photoUrl} />
                        <div className="min-w-0 flex-1">
                          <h3 className="flex items-center gap-1.5 font-semibold text-navy-900">
                            <span className="truncate">{counselor.displayName}</span>
                            <BadgeCheck className="h-4 w-4 shrink-0 text-green-600" aria-label={t('verified')} />
                          </h3>
                          {counselor.title && <p className="truncate text-sm text-navy-600">{counselor.title}</p>}
                        </div>
                      </div>

                      <div id={`counsellor-profile-${counselor.id}`} className="flex flex-1 flex-col">
                        {counselor.bio && (
                          <p className={`mt-3 whitespace-pre-line text-sm leading-relaxed text-navy-700 ${fullOpen ? '' : 'line-clamp-3'}`}>{counselor.bio}</p>
                        )}

                        {/* Reply time and languages as two small tiles. */}
                        <dl className="mt-3 grid grid-cols-2 gap-2">
                          <div className="rounded-xl bg-blue-50/70 px-3 py-2">
                            <dt className="flex items-center gap-1 text-xs text-navy-600">
                              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              {t('counselRepliesIn')}
                            </dt>
                            <dd className="mt-0.5 text-base font-bold text-navy-900">~{counselor.responseTimeHours}h</dd>
                          </div>
                          <div className="rounded-xl bg-blue-50/70 px-3 py-2">
                            <dt className="text-xs text-navy-600">{t('counselSpeaks')}</dt>
                            <dd className="mt-1 flex items-center gap-1.5">
                              {counselor.languages.map((code) => (
                                <span key={code} title={code === 'rw' ? t('kinyarwanda') : t('english')}>
                                  <Flag code={code} className="h-5 w-5" />
                                  <span className="sr-only">{code === 'rw' ? t('kinyarwanda') : t('english')}</span>
                                </span>
                              ))}
                            </dd>
                          </div>
                        </dl>

                        {specialties.length > 0 && (
                          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={t('counselSpecialties')}>
                            {specialties.map((specialty) => (
                              <li key={specialty} className="rounded-full border border-blue-100 bg-white px-2.5 py-1 text-xs font-medium text-blue-800">
                                {specialty}
                              </li>
                            ))}
                            {!fullOpen && counselor.specialties.length > SPECIALTIES_SHOWN && (
                              <li className="px-1 py-1 text-xs font-medium text-navy-600">+{counselor.specialties.length - SPECIALTIES_SHOWN}</li>
                            )}
                          </ul>
                        )}

                        {hasMore && (
                          <button
                            type="button"
                            className="mt-2 inline-flex items-center gap-1 self-start rounded text-sm font-semibold text-blue-700 hover:text-blue-900 hover:underline focus-ring"
                            aria-expanded={fullOpen}
                            aria-controls={`counsellor-profile-${counselor.id}`}
                            onClick={() => toggleProfile(counselor.id)}
                          >
                            {fullOpen ? t('readLess') : t('readMore')}
                            <ChevronDown className={`h-4 w-4 transition-transform ${fullOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {/* Bottom-aligned, so buttons line up across a row of cards. */}
                      <button
                        type="button"
                        className="btn-primary mt-4 w-full justify-center"
                        aria-haspopup="dialog"
                        aria-label={t('counselWriteTo').replace('{name}', counselor.displayName)}
                        onClick={() => openRequest(counselor)}
                      >
                        <PenLine className="h-4 w-4" aria-hidden="true" />
                        {t('requestSession')}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}

      {/* "Find my counsellor" popup: describe the issue, see the best matches right here. */}
      <Modal open={finderOpen} onClose={() => setFinderOpen(false)} title={t('counselFinderTitle')} wide>
        {finderOpen && (
          <div className="space-y-4">
            <form
              className="overflow-hidden rounded-2xl bg-gradient-to-br from-blue-700 to-navy-800 p-4 text-white shadow-md sm:p-5"
              onSubmit={(event) => void suggest(event)}
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold-400 text-navy-900 shadow-sm">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-lg font-semibold leading-tight">{t('counselFindTitle')}</p>
                  <p className="mt-0.5 text-sm text-white/90">{t('counselFindLabel')}</p>
                </div>
              </div>
              <div className="mt-4">{renderSearchBox('finder-issue', finderIssueRef, true)}</div>
              {renderStarters('finder-issue', finderIssueRef, 'mt-3')}
            </form>

            <div aria-live="polite" className="space-y-3">
              {suggesting && (
                // While matching: three placeholder rows, so the wait feels short and the layout does not jump.
                <ul className="space-y-2" aria-label={t('counselFinding')}>
                  {[0, 1, 2].map((row) => (
                    <li key={row} className="flex items-center gap-3 rounded-xl border border-blue-100 p-3">
                      <span className="h-10 w-10 shrink-0 rounded-full bg-blue-100 motion-safe:animate-pulse" />
                      <span className="flex-1 space-y-2">
                        <span className="block h-3 w-1/2 rounded bg-blue-100 motion-safe:animate-pulse" />
                        <span className="block h-3 w-3/4 rounded bg-blue-50 motion-safe:animate-pulse" />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {!suggesting && suggestError && (
                <Alert tone={suggestError === t('counselFindEmpty') ? 'info' : 'danger'}>{suggestError}</Alert>
              )}
              {!suggesting && suggestion && <div>{renderSuggestions(suggestion, true)}</div>}
              {!suggesting && !suggestion && !suggestError && (
                <p className="flex items-center justify-center gap-2 rounded-xl bg-blue-50/60 px-3 py-4 text-center text-sm text-navy-600">
                  <BadgeCheck className="h-4 w-4 shrink-0 text-green-600" aria-hidden="true" />
                  {t('counselFinderEmptyState').replace('{count}', String(counselors.length))}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 border-t border-blue-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-1.5 text-xs text-navy-600">
                <Lock className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden="true" />
                {t('counselPrivateShort')}
              </p>
              <button
                type="button"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 focus-ring"
                onClick={() => openRequest(null, issue)}
              >
                <PenLine className="h-4 w-4" aria-hidden="true" />
                {t('counselPickForMe')}
              </button>
            </div>
          </div>
        )}
      </Modal>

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
                  <Avatar name={selected.displayName} size="sm" photoUrl={selected.photoUrl} />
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
