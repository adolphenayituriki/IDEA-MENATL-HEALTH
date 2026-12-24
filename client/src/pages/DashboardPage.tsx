import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Check,
  ClipboardCheck,
  Inbox,
  MessageSquareWarning,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import { api, getApiError, getApiErrorCode } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import type {
  CounselingRequest,
  FeedbackSummary,
  Metrics,
  ModelQuality,
  ModerationQueue,
  ReviewAction,
  RiskLevel,
  SafetyEvent,
  TaskReports
} from '../types';
import type { TranslationKey } from '../i18n/translations';
import { Alert, RiskBadge, Spinner } from '../components/ui';
import { NEW_MESSAGE_EVENT } from '../hooks/useUnreadMessages';
import { StaffSignIn } from '../components/StaffSignIn';
import { MyProfileButton } from '../components/MyCounsellorProfile';

const emptyQueue: ModerationQueue = { posts: [], safetyEvents: [] };
const riskLevels: RiskLevel[] = ['low', 'moderate', 'high', 'crisis'];
const riskKeys: Record<RiskLevel, TranslationKey> = { low: 'riskLow', moderate: 'riskModerate', high: 'riskHigh', crisis: 'riskCrisis' };
const statusKeys: Record<CounselingRequest['status'], TranslationKey> = {
  pending: 'statusPending',
  accepted: 'statusAccepted',
  declined: 'statusDeclined',
  completed: 'statusCompleted'
};
const urgencyKeys: Record<string, TranslationKey> = { low: 'urgencyLow', medium: 'urgencyMedium', high: 'urgencyHigh' };
const actionLabels: Record<ReviewAction, TranslationKey> = {
  none: 'actionNone',
  contacted_user: 'actionContacted',
  referred: 'actionReferred',
  monitoring: 'actionMonitoring'
};
const REFRESH_MS = 60_000;

type Tab = 'requests' | 'safety' | 'posts' | 'insights';
type Filter = 'needsReply' | 'waiting' | 'open' | 'closed';

const pct = (value: number | null | undefined) => (value == null ? '-' : `${(value * 100).toFixed(1)}%`);
const isOpen = (request: CounselingRequest) => request.status === 'pending' || request.status === 'accepted';
const needsReply = (request: CounselingRequest) => isOpen(request) && request.awaitingReplyFrom !== 'user';

/** "14:05" for today, "12/12" for an earlier day: short enough for a list row. */
function shortTime(value: string | undefined | null): string {
  if (!value) return '';
  const date = new Date(value);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' });
}
const fullTime = (value: string | undefined | null) =>
  value ? new Date(value).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

function latestText(request: CounselingRequest): { author: 'user' | 'counsellor'; text: string } {
  const last = request.thread[request.thread.length - 1];
  return last ? { author: last.author, text: last.text } : { author: 'user', text: request.message };
}

// ---------- counselling requests ----------

/**
 * "The AI rated this X. Is that right?" One tap. The answer measures the AI against counsellors
 * (admin reports) and, only if the person chose "Help Nzigira learn", labels their donated message.
 */
function RiskReview({ request, onUpdated }: { request: CounselingRequest; onUpdated: (next: CounselingRequest) => void }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [changing, setChanging] = useState(false);
  const aiLevel = request.risk.level;
  // A later message can change the AI's level; then the earlier review no longer answers it.
  const review = request.riskReview && request.riskReview.aiLevel === aiLevel ? request.riskReview : null;

  useEffect(() => setChanging(false), [request.id]);

  const save = async (level: RiskLevel) => {
    setBusy(true);
    setFailed(false);
    try {
      onUpdated(await api.counseling.riskReview(request.id, level));
      setChanging(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg bg-blue-50/70 px-2 py-1.5 text-xs text-navy-700">
      <span className="font-semibold">{t('riskReviewAi')}</span>
      <RiskBadge level={aiLevel} />
      {review && !changing ? (
        <>
          <span className="inline-flex items-center gap-1 font-semibold text-navy-800">
            <Check className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
            {review.level === aiLevel ? t('riskReviewAgreed') : `${t('riskReviewYours')}: ${t(riskKeys[review.level])}`}
          </span>
          <button type="button" className="rounded px-1.5 py-1 font-semibold text-blue-700 underline-offset-2 hover:underline focus-ring" onClick={() => setChanging(true)}>
            {t('riskReviewChange')}
          </button>
        </>
      ) : (
        <>
          <span>{t('riskReviewQuestion')}</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => void save(aiLevel)}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-blue-200 bg-white px-2.5 font-semibold text-blue-700 transition hover:bg-blue-50 focus-ring disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {t('riskReviewRight')}
          </button>
          <label className="sr-only" htmlFor={`risk-review-${request.id}`}>{t('riskReviewOther')}</label>
          <select
            id={`risk-review-${request.id}`}
            disabled={busy}
            value=""
            onChange={(event) => event.target.value && void save(event.target.value as RiskLevel)}
            className="min-h-[32px] rounded-full border border-blue-200 bg-white px-2 font-semibold text-navy-800 focus-ring disabled:opacity-50"
          >
            <option value="">{t('riskReviewOther')}</option>
            {riskLevels
              .filter((level) => level !== aiLevel)
              .map((level) => (
                <option key={level} value={level}>
                  {t(riskKeys[level])}
                </option>
              ))}
          </select>
        </>
      )}
      {failed && <span className="font-semibold text-rose-700">{t('errorGeneric')}</span>}
    </div>
  );
}

function RequestRow({ request, selected, onSelect }: { request: CounselingRequest; selected: boolean; onSelect: () => void }) {
  const { t } = useLanguage();
  const latest = latestText(request);
  const waitingOnYou = needsReply(request);
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? 'true' : undefined}
        className={`flex w-full items-start gap-3 border-l-4 px-3 py-3 text-left transition focus-ring ${
          selected ? 'border-l-blue-600 bg-blue-50' : 'border-l-transparent hover:bg-blue-50/60'
        }`}
      >
        <span
          aria-hidden="true"
          className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${waitingOnYou ? 'bg-blue-600' : 'bg-transparent ring-1 ring-blue-200'}`}
        />
        {waitingOnYou && <span className="sr-only">{t('awaitingYou')}: </span>}
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 flex-wrap items-center gap-1.5">
              <RiskBadge level={request.risk.level} />
              {request.urgency === 'high' && (
                <span className="rounded bg-rose-100 px-1.5 py-0.5 text-xs font-semibold text-rose-800">{t('urgencyHigh')}</span>
              )}
              <span className="text-xs font-semibold uppercase text-navy-600">{request.language}</span>
            </span>
            <span className="shrink-0 text-xs text-navy-600">{shortTime(request.lastActivityAt || request.createdAt)}</span>
          </span>
          <span className={`mt-1 line-clamp-2 text-sm leading-snug ${waitingOnYou ? 'font-semibold text-navy-900' : 'text-navy-700'}`}>
            {latest.author === 'counsellor' && <span className="font-normal text-navy-600">{t('counsellorLabel')}: </span>}
            {latest.text}
          </span>
        </span>
      </button>
    </li>
  );
}

function RequestDetail({
  request,
  onUpdated,
  onBack
}: {
  request: CounselingRequest;
  onUpdated: (next: CounselingRequest) => void;
  onBack: () => void;
}) {
  const { t } = useLanguage();
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const threadRef = useRef<HTMLDivElement>(null);
  const open = isOpen(request);

  useEffect(() => {
    setReply('');
    setError('');
  }, [request.id]);
  // Show the newest message: scroll the message box itself, never the page.
  useEffect(() => {
    const box = threadRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [request.id, request.thread.length]);

  const respond = async (status?: 'accepted' | 'completed' | 'declined') => {
    if (!status && !reply.trim()) return;
    setBusy(true);
    setError('');
    try {
      const next = await api.counseling.respond(request.id, { status, response: reply.trim() || undefined });
      setReply('');
      onUpdated(next);
    } catch (respondError) {
      setError(getApiError(respondError, t('errorGeneric')));
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void respond();
    }
  };

  const messages = [
    { id: 'first', author: 'user' as const, text: request.message, createdAt: request.createdAt },
    ...request.thread
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* On a phone this view fills the screen like a chat app: back arrow, messages, reply box. */}
      <div className="shrink-0 border-b border-blue-100 bg-white px-3 py-2 sm:px-4 sm:py-3">
        <div className="flex items-start gap-2">
          <button
            type="button"
            className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-navy-800 transition hover:bg-blue-50 focus-ring lg:hidden"
            onClick={onBack}
            aria-label={t('backToList')}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1 pt-1 lg:pt-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* The risk level shows below, labelled as the AI's, with the counsellor's review. */}
              <span
                className={`rounded px-1.5 py-0.5 text-xs font-semibold ${
                  request.urgency === 'high' ? 'bg-rose-100 text-rose-800' : 'border border-blue-100 bg-white text-navy-700'
                }`}
              >
                {t('urgencyLabel')}: {t(urgencyKeys[request.urgency] ?? 'urgencyMedium')}
              </span>
              <span className="rounded border border-blue-100 bg-white px-1.5 py-0.5 text-xs font-semibold text-navy-700">{t(statusKeys[request.status])}</span>
              <span className="rounded border border-blue-100 bg-white px-1.5 py-0.5 text-xs font-semibold uppercase text-navy-700" title={request.language === 'rw' ? t('kinyarwanda') : t('english')}>
                {request.language}
              </span>
            </div>
            <p className="mt-1 text-xs text-navy-600">
              {t('conversationStarted')} {fullTime(request.createdAt)}
              {open && request.awaitingReplyFrom && (
                <span className={`font-semibold ${request.awaitingReplyFrom === 'counsellor' ? 'text-blue-700' : 'text-navy-600'}`}>
                  {' · '}
                  {request.awaitingReplyFrom === 'counsellor' ? t('awaitingYou') : t('awaitingUser')}
                </span>
              )}
            </p>
          </div>
        </div>
        <RiskReview request={request} onUpdated={onUpdated} />
        {open && (
          <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label={t('moreRequestActions')}>
            {request.status === 'pending' && (
              <button className="btn-primary min-h-[36px] shrink-0 px-3 py-1.5 text-xs" disabled={busy} onClick={() => void respond('accepted')}>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {t('accept')}
              </button>
            )}
            <button className="btn-secondary min-h-[36px] shrink-0 px-3 py-1.5 text-xs" disabled={busy} onClick={() => void respond('completed')}>
              {t('markCompleted')}
            </button>
            {request.status === 'pending' && (
              <button className="btn-ghost min-h-[36px] shrink-0 px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-50" disabled={busy} onClick={() => void respond('declined')}>
                {t('decline')}
              </button>
            )}
          </div>
        )}
      </div>

      <div ref={threadRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-blue-50/40 px-3 py-4 sm:px-4 lg:max-h-[52vh]">
        {messages.map((item) => {
          const mine = item.author === 'counsellor';
          return (
            <div key={item.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                  mine ? 'rounded-br-md bg-blue-600 text-white' : 'rounded-bl-md border border-blue-100 bg-white text-ink'
                }`}
              >
                <p className={`mb-0.5 text-xs font-semibold ${mine ? 'text-blue-100' : 'text-navy-600'}`}>
                  {mine ? t('counsellorLabel') : t('youngPersonLabel')} · {fullTime(item.createdAt)}
                </p>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{item.text}</p>
              </div>
            </div>
          );
        })}
      </div>

      {open ? (
        <div className="shrink-0 border-t border-blue-100 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-4 sm:py-3">
          {error && <p className="mb-2 text-sm font-medium text-rose-700">{error}</p>}
          <div className="flex items-end gap-2">
            <label className="sr-only" htmlFor={`reply-${request.id}`}>{t('responsePlaceholder')}</label>
            <textarea
              id={`reply-${request.id}`}
              className="input max-h-40 min-h-[48px] flex-1 resize-none sm:min-h-[88px] sm:resize-y"
              rows={2}
              placeholder={t('responsePlaceholder')}
              maxLength={5000}
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              onKeyDown={onKeyDown}
            />
            <button
              className="btn-primary h-12 w-12 shrink-0 p-0 sm:h-auto sm:w-auto sm:px-4 sm:py-2.5"
              disabled={busy || !reply.trim()}
              onClick={() => void respond()}
              aria-label={t('sendReply')}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t('sendReply')}</span>
            </button>
          </div>
          <p className="mt-1.5 hidden text-xs text-navy-600 lg:block">{t('sendShortcut')}</p>
        </div>
      ) : (
        <p className="shrink-0 border-t border-blue-100 px-4 py-3 text-sm text-navy-600">{t(statusKeys[request.status])}</p>
      )}
    </div>
  );
}

function RequestsPanel({
  requests,
  filter,
  onFilter,
  onUpdated,
  loadingClosed
}: {
  requests: CounselingRequest[];
  filter: Filter;
  onFilter: (next: Filter) => void;
  onUpdated: (next: CounselingRequest) => void;
  loadingClosed: boolean;
}) {
  const { t } = useLanguage();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);

  // On a phone an open conversation covers the screen. The page behind must not scroll, and the
  // phone's back button returns to the list instead of leaving the desk.
  useEffect(() => {
    if (!mobileDetail) return;
    document.body.style.overflow = 'hidden';
    window.history.pushState({ deskConversation: true }, '');
    const onPop = () => setMobileDetail(false);
    window.addEventListener('popstate', onPop);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('popstate', onPop);
    };
  }, [mobileDetail]);

  // Closing with the on-screen arrow also removes the history entry added on opening.
  const closeMobileDetail = () => {
    if (window.history.state?.deskConversation) window.history.back();
    else setMobileDetail(false);
  };

  const counts: Record<Filter, number> = {
    needsReply: requests.filter(needsReply).length,
    waiting: requests.filter((request) => isOpen(request) && request.awaitingReplyFrom === 'user').length,
    open: requests.filter(isOpen).length,
    closed: requests.filter((request) => !isOpen(request)).length
  };
  const visible = requests.filter((request) =>
    filter === 'needsReply'
      ? needsReply(request)
      : filter === 'waiting'
        ? isOpen(request) && request.awaitingReplyFrom === 'user'
        : filter === 'open'
          ? isOpen(request)
          : !isOpen(request)
  );
  const selected = visible.find((request) => request.id === selectedId) ?? null;
  // On a wide screen, show the first conversation straight away.
  const shown = selected ?? (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches ? visible[0] ?? null : null);

  // A conversation that leaves this list (closed, or moved to another filter) closes its full-screen view.
  const shownId = shown?.id;
  useEffect(() => {
    if (mobileDetail && !shownId) closeMobileDetail();
  }, [mobileDetail, shownId]);

  const filters: Array<[Filter, string]> = [
    ['needsReply', t('filterNeedsReply')],
    ['waiting', t('filterWaiting')],
    ['open', t('filterOpen')],
    ['closed', t('filterClosed')]
  ];

  return (
    <div>
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label={t('deskTabRequests')}>
        {filters.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => onFilter(key)}
            aria-pressed={filter === key}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition focus-ring ${
              filter === key ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-200 bg-white text-navy-700 hover:bg-blue-50'
            }`}
          >
            {label}
            {key !== 'closed' && (
              <span className={`rounded-full px-1.5 text-xs ${filter === key ? 'bg-white/20' : 'bg-blue-50 text-blue-800'}`}>{counts[key]}</span>
            )}
          </button>
        ))}
      </div>

      <div className="panel overflow-hidden lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="border-blue-100 lg:max-h-[72vh] lg:overflow-y-auto lg:border-r">
          {loadingClosed ? (
            <Spinner />
          ) : visible.length === 0 ? (
            <p className="flex flex-col items-center gap-2 px-6 py-12 text-center text-sm text-navy-600">
              <Inbox className="h-6 w-6 text-blue-300" aria-hidden="true" />
              {t('allCaughtUp')}
            </p>
          ) : (
            <ul className="divide-y divide-blue-50">
              {visible.map((request) => (
                <RequestRow
                  key={request.id}
                  request={request}
                  selected={shown?.id === request.id}
                  onSelect={() => {
                    setSelectedId(request.id);
                    setMobileDetail(!window.matchMedia('(min-width: 1024px)').matches);
                  }}
                />
              ))}
            </ul>
          )}
        </div>
        <div
          className={
            mobileDetail && shown
              ? 'fixed inset-0 z-50 flex h-[100dvh] flex-col bg-white lg:static lg:z-auto lg:block lg:h-auto'
              : 'hidden lg:block'
          }
        >
          {shown ? (
            <RequestDetail request={shown} onUpdated={onUpdated} onBack={closeMobileDetail} />
          ) : (
            <p className="hidden h-full items-center justify-center px-6 py-16 text-center text-sm text-navy-600 lg:flex">{t('selectRequest')}</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- safety reviews and posts ----------

function SafetyReviewCard({ event, onReviewed }: { event: SafetyEvent; onReviewed: (id: string) => void }) {
  const { t } = useLanguage();
  const [correctedLevel, setCorrectedLevel] = useState<RiskLevel>(event.level === 'crisis' ? 'high' : 'moderate');
  const [action, setAction] = useState<ReviewAction>('none');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const review = async (decision: 'confirm' | 'correct' | 'dismiss') => {
    setBusy(true);
    setError('');
    try {
      await api.moderation.reviewEvent(event._id, {
        decision,
        reviewerLevel: decision === 'correct' ? correctedLevel : undefined,
        action,
        note: note.trim() || undefined
      });
      onReviewed(event._id);
    } catch (reviewError) {
      setError(getApiError(reviewError, t('errorGeneric')));
      setBusy(false);
    }
  };

  const signals = event.details.signals.filter((signal) => !signal.startsWith('rule:'));

  return (
    <article className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <RiskBadge level={event.level} />
          <span className="rounded border border-blue-100 bg-white px-1.5 py-0.5 text-xs font-semibold text-navy-700">{event.source}</span>
          {event.details.language && <span className="text-xs font-semibold uppercase text-navy-600">{event.details.language}</span>}
          {event.details.score != null && <span className="text-xs text-navy-600">score {event.details.score.toFixed(2)}</span>}
        </div>
        <span className="text-xs text-navy-600">{fullTime(event.createdAt)}</span>
      </div>

      {signals.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-navy-600">{t('reviewSignals')}:</span>
          {signals.map((signal) => (
            <code key={signal} className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-900">{signal}</code>
          ))}
        </div>
      )}
      {event.details.reason && <p className="mt-2 text-sm text-ink">{event.details.reason}</p>}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <select aria-label={t('reviewActionLabel')} className="input" value={action} onChange={(e) => setAction(e.target.value as ReviewAction)}>
          {(Object.keys(actionLabels) as ReviewAction[]).map((key) => (
            <option key={key} value={key}>{t(actionLabels[key])}</option>
          ))}
        </select>
        <input aria-label={t('reviewNote')} placeholder={t('reviewNote')} className="input" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>

      {error && <p className="mt-2 text-sm font-medium text-rose-700">{error}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button className="btn-primary flex-1 sm:flex-none" disabled={busy} onClick={() => void review('confirm')}>
          <Check className="h-4 w-4" aria-hidden="true" />
          {t('reviewConfirm')}
        </button>
        <span className="flex flex-1 items-center gap-2 sm:flex-none">
          <select
            aria-label={t('reviewCorrect')}
            className="input min-w-0 flex-1 sm:w-44"
            value={correctedLevel}
            onChange={(e) => setCorrectedLevel(e.target.value as RiskLevel)}
          >
            {riskLevels.filter((level) => level !== event.level).map((level) => (
              <option key={level} value={level}>{t(riskKeys[level])}</option>
            ))}
          </select>
          <button className="btn-secondary shrink-0" disabled={busy} onClick={() => void review('correct')}>
            {t('reviewCorrect')}
          </button>
        </span>
        <button className="btn-ghost text-rose-700 hover:bg-rose-50" disabled={busy} onClick={() => void review('dismiss')}>
          <X className="h-4 w-4" aria-hidden="true" />
          {t('reviewDismiss')}
        </button>
      </div>
    </article>
  );
}

function OfflineMetricsTable({ title, system }: { title: string; system: { overall: TaskReports; byLanguage: Partial<Record<'en' | 'rw', TaskReports>> } }) {
  const { t } = useLanguage();
  const scopes: Array<[string, TaskReports | undefined]> = [
    [t('scopeAll'), system.overall],
    [t('english'), system.byLanguage.en],
    [t('kinyarwanda'), system.byLanguage.rw]
  ];
  return (
    <div className="panel overflow-x-auto p-4">
      <h3 className="mb-2 text-sm font-semibold text-navy-900">{title}</h3>
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="text-xs uppercase tracking-wide text-navy-600">
          <tr>
            <th className="py-1.5 pr-3" />
            <th className="py-1.5 pr-3">{t('taskFourLevel')} F1</th>
            <th className="py-1.5 pr-3">{t('taskDistress')} P / R / F1</th>
            <th className="py-1.5 pr-3">{t('taskCrisis')} R / F1</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-blue-50">
          {scopes.map(([scope, tasks]) =>
            tasks ? (
              <tr key={scope}>
                <td className="py-1.5 pr-3 font-medium">{scope} <span className="text-xs text-navy-600">(n={tasks.fourLevel.n})</span></td>
                <td className="py-1.5 pr-3">{pct(tasks.fourLevel.macro.f1)}</td>
                <td className="py-1.5 pr-3">
                  {pct(tasks.distressIndicator.perClass.indicator.precision)} / {pct(tasks.distressIndicator.perClass.indicator.recall)} /{' '}
                  {pct(tasks.distressIndicator.perClass.indicator.f1)}
                </td>
                <td className="py-1.5 pr-3">
                  {pct(tasks.crisisIndicator.perClass.crisis.recall)} / {pct(tasks.crisisIndicator.perClass.crisis.f1)}
                </td>
              </tr>
            ) : null
          )}
        </tbody>
      </table>
    </div>
  );
}

function Empty() {
  const { t } = useLanguage();
  return (
    <p className="panel flex flex-col items-center gap-2 px-6 py-12 text-center text-sm text-navy-600">
      <Inbox className="h-6 w-6 text-blue-300" aria-hidden="true" />
      {t('allCaughtUp')}
    </p>
  );
}

// ---------- page ----------

export function DashboardPage() {
  const { t, language } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<Tab>('requests');
  const [filter, setFilter] = useState<Filter>('needsReply');
  const [queue, setQueue] = useState<ModerationQueue>(emptyQueue);
  const [openRequests, setOpenRequests] = useState<CounselingRequest[]>([]);
  const [closedRequests, setClosedRequests] = useState<CounselingRequest[] | null>(null);
  const [loadingClosed, setLoadingClosed] = useState(false);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [quality, setQuality] = useState<ModelQuality | null>(null);
  const [feedback, setFeedback] = useState<FeedbackSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const authorized = user?.role === 'counsellor' || user?.role === 'admin';

  const load = useCallback(
    async (quiet = false) => {
      if (!authorized) {
        setLoading(false);
        return;
      }
      if (quiet) setRefreshing(true);
      else setLoading(true);
      try {
        // Each part loads on its own: one that fails does not empty the rest of the desk.
        const [queueResult, inboxResult, metricResult, qualityResult, feedbackResult] = await Promise.allSettled([
          api.moderation.queue(),
          api.counseling.inbox(),
          api.moderation.metrics(),
          api.moderation.modelQuality(),
          api.feedback.summary()
        ]);
        if (queueResult.status === 'fulfilled') setQueue(queueResult.value);
        if (inboxResult.status === 'fulfilled') setOpenRequests(inboxResult.value);
        if (metricResult.status === 'fulfilled') setMetrics(metricResult.value);
        if (qualityResult.status === 'fulfilled') setQuality(qualityResult.value);
        if (feedbackResult.status === 'fulfilled') setFeedback(feedbackResult.value);

        const parts: Array<[PromiseSettledResult<unknown>, TranslationKey]> = [
          [inboxResult, 'deskTabRequests'],
          [queueResult, 'deskTabSafety'],
          [metricResult, 'deskTabInsights'],
          [qualityResult, 'deskTabInsights'],
          [feedbackResult, 'deskTabInsights']
        ];
        const failed = parts.filter(([result]) => result.status === 'rejected');
        if (failed.length === 0) {
          setError('');
        } else {
          const names = [...new Set(failed.map(([, key]) => t(key)))].join(', ');
          // A clear reason from the server (e.g. no profile linked) is worth showing as it is.
          const reason = failed
            .map(([result]) => (result.status === 'rejected' && getApiErrorCode(result.reason) !== 'server_error' ? getApiError(result.reason, '') : ''))
            .find(Boolean);
          setError(`${t('deskPartsFailed').replace('{parts}', names)}${reason ? ` ${reason}` : ''}`);
        }
        if (failed.length < parts.length) setUpdatedAt(new Date());
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authorized, t]
  );

  useEffect(() => {
    if (!authLoading) void load();
  }, [authLoading, load]);

  // Follow-up without reloading: refresh quietly every minute while the desk is on screen.
  useEffect(() => {
    if (!authorized) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    // The header noticed a new message: show it now instead of at the next minute.
    const onNewMessage = () => void load(true);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(NEW_MESSAGE_EVENT, onNewMessage);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(NEW_MESSAGE_EVENT, onNewMessage);
    };
  }, [authorized, load]);

  const chooseFilter = async (next: Filter) => {
    setFilter(next);
    if (next === 'closed' && closedRequests === null) {
      setLoadingClosed(true);
      try {
        const all = await api.counseling.inbox('all');
        setClosedRequests(all.filter((request) => !isOpen(request)));
      } catch (loadError) {
        setError(getApiError(loadError, t('errorGeneric')));
      } finally {
        setLoadingClosed(false);
      }
    }
  };

  const requests = useMemo(() => [...openRequests, ...(closedRequests ?? [])], [openRequests, closedRequests]);

  const onRequestUpdated = (next: CounselingRequest) => {
    if (isOpen(next)) {
      setOpenRequests((current) => current.map((item) => (item.id === next.id ? next : item)));
    } else {
      setOpenRequests((current) => current.filter((item) => item.id !== next.id));
      setClosedRequests((current) => (current ? [next, ...current.filter((item) => item.id !== next.id)] : current));
    }
    void api.moderation.metrics().then(setMetrics).catch(() => undefined);
  };

  const moderate = async (id: string, status: 'published' | 'removed') => {
    setBusy(id);
    setError('');
    try {
      await api.communities.moderate(id, status);
      setQueue((current) => ({ ...current, posts: current.posts.filter((post) => post.id !== id) }));
    } catch (moderateError) {
      setError(getApiError(moderateError, t('errorGeneric')));
    } finally {
      setBusy('');
    }
  };

  const onReviewed = (id: string) => {
    setQueue((current) => ({ ...current, safetyEvents: current.safetyEvents.filter((event) => event._id !== id) }));
  };

  if (authLoading) return <Spinner label={t('loading')} />;
  if (!authorized) {
    return (
      <StaffSignIn
        title={t('counsellorSignIn')}
        text={t('deskSignInText')}
        hint={t('forgotPasswordHint')}
        roles={['counsellor', 'admin']}
        wrongAccount={t('notStaffAccount')}
      />
    );
  }

  const replyCount = openRequests.filter(needsReply).length;
  const tabs: Array<{ id: Tab; label: string; count?: number; icon: typeof Inbox }> = [
    { id: 'requests', label: t('deskTabRequests'), count: replyCount, icon: Inbox },
    { id: 'safety', label: t('deskTabSafety'), count: queue.safetyEvents.length, icon: ShieldAlert },
    { id: 'posts', label: t('deskTabPosts'), count: queue.posts.length, icon: MessageSquareWarning },
    { id: 'insights', label: t('deskTabInsights'), icon: BarChart3 }
  ];
  const stats: Array<{ label: string; value: number | string; icon: typeof Inbox; go?: () => void; alert?: boolean }> = [
    {
      label: t('deskNeedsReplyStat'),
      value: replyCount,
      icon: Inbox,
      alert: replyCount > 0,
      go: () => {
        setTab('requests');
        void chooseFilter('needsReply');
      }
    },
    { label: t('openReviews'), value: queue.safetyEvents.length, icon: ShieldAlert, alert: queue.safetyEvents.length > 0, go: () => setTab('safety') },
    { label: t('pendingPosts'), value: queue.posts.length, icon: MessageSquareWarning, go: () => setTab('posts') },
    { label: t('crisisEvents'), value: metrics?.crisisEvents ?? '-', icon: Activity, go: () => setTab('insights') }
  ];

  return (
    <div className="-mt-2 sm:-mt-4">
      {/* On a phone: one short line with the title and the tools, so conversations start near the top. */}
      <div className="flex items-center justify-between gap-3 sm:items-end">
        <div className="min-w-0">
          <p className="eyebrow hidden sm:block">{t('navDashboard')}</p>
          <h1 className="font-display text-xl text-navy-900 sm:mt-1 sm:text-3xl">{t('dashboardTitle')}</h1>
          <p className="mt-1 hidden text-sm text-navy-600 sm:block">{t('deskSubtitleShort')}</p>
          {updatedAt && (
            <p className="text-xs text-navy-600 sm:hidden">
              {t('updatedAt')} {updatedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {updatedAt && (
            <span className="hidden text-xs text-navy-600 sm:inline">
              {t('updatedAt')} {updatedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <button
            type="button"
            className="btn-secondary px-3"
            onClick={() => void load(true)}
            disabled={refreshing || loading}
            aria-label={t('refresh')}
            title={t('refresh')}
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">{t('refresh')}</span>
          </button>
          {user?.role === 'counsellor' && <MyProfileButton />}
          {user?.role === 'admin' && (
            <Link to="/admin" className="btn-ghost px-3" aria-label={t('navAdmin')} title={t('navAdmin')}>
              <Users className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t('navAdmin')}</span>
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <Alert tone="danger">{error}</Alert>
        </div>
      )}

      {loading ? (
        <Spinner label={t('loading')} />
      ) : (
        <>
          {/* The tabs below already show these counts, so on a phone the tiles are left out to save room. */}
          <div className="mt-5 hidden grid-cols-2 gap-3 sm:grid lg:grid-cols-4">
            {stats.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.go}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left transition focus-ring sm:p-4 ${
                    item.alert ? 'border-blue-300 bg-blue-50 hover:bg-blue-100' : 'border-blue-100 bg-white hover:bg-blue-50'
                  }`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.alert ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-700'}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-2xl leading-none text-navy-900">{item.value}</span>
                    <span className="mt-1 block text-xs leading-snug text-navy-700">{item.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 border-b border-blue-100 sm:mt-6" role="tablist" aria-label={t('dashboardTitle')}>
            <div className="-mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              {tabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls={`desk-${item.id}`}
                    onClick={() => setTab(item.id)}
                    className={`-mb-px inline-flex min-h-[44px] shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-semibold transition focus-ring ${
                      active ? 'border-blue-600 text-blue-700' : 'border-transparent text-navy-600 hover:text-navy-900'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {item.label}
                    {item.count !== undefined && item.count > 0 && (
                      <span className={`rounded-full px-1.5 text-xs ${active ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-800'}`}>{item.count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div id={`desk-${tab}`} role="tabpanel" className="mt-3 sm:mt-4">
            {tab === 'requests' && (
              <RequestsPanel requests={requests} filter={filter} onFilter={(next) => void chooseFilter(next)} onUpdated={onRequestUpdated} loadingClosed={loadingClosed} />
            )}

            {tab === 'safety' && (
              <div className="space-y-3">
                <p className="flex items-center gap-2 text-xs text-navy-600">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t('reviewPrivacyNote')}
                </p>
                {queue.safetyEvents.length === 0 ? (
                  <Empty />
                ) : (
                  queue.safetyEvents.map((event) => <SafetyReviewCard key={event._id} event={event} onReviewed={onReviewed} />)
                )}
              </div>
            )}

            {tab === 'posts' && (
              <div className="space-y-3">
                {queue.posts.length === 0 ? (
                  <Empty />
                ) : (
                  queue.posts.map((post) => (
                    <article key={post.id} className="panel p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm">
                          <span className="font-semibold text-navy-900">{post.alias}</span>
                          <span className="text-navy-600"> · {post.community[language]}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {post.status === 'removed' && post.hiddenBy && (
                            <span className="rounded bg-navy-100 px-1.5 py-0.5 text-xs font-semibold text-navy-900" title={t('hiddenBySafety')}>
                              {post.hiddenBy === 'ai' ? t('hiddenByAi') : t('hiddenByRules')}
                            </span>
                          )}
                          <RiskBadge level={post.risk.level} />
                          {post.reports > 0 && (
                            <span className="rounded bg-gold-100 px-1.5 py-0.5 text-xs font-semibold text-navy-900">
                              {post.reports} {t('reportPost')}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">{post.content}</p>
                      {post.status === 'removed' && (
                        <p className="mt-2 text-xs text-navy-700">{t('hiddenDeskNote')}</p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {post.communitySlug && (
                          <Link to={`/community/${post.communitySlug}#post-${post.id}`} className="btn-ghost flex-1 sm:flex-none">
                            <MessageSquareWarning className="h-4 w-4" aria-hidden="true" />
                            {t('openInGroup')}
                          </Link>
                        )}
                        <button className="btn-primary flex-1 sm:flex-none" disabled={busy === post.id} onClick={() => void moderate(post.id, 'published')}>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          {t('approve')}
                        </button>
                        <button className="btn-secondary flex-1 text-rose-700 sm:flex-none" disabled={busy === post.id} onClick={() => void moderate(post.id, 'removed')}>
                          <X className="h-4 w-4" aria-hidden="true" />
                          {t('remove')}
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            )}

            {tab === 'insights' && (
              <div className="space-y-6">
                {metrics && (
                  <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
                    {[
                      { label: t('counsellingRequests'), value: metrics.pendingCounselingRequests, icon: Inbox },
                      { label: t('crisisEvents'), value: metrics.crisisEvents, icon: Activity },
                      { label: t('userMessages'), value: metrics.userMessages, icon: Users },
                      { label: t('susAverage'), value: metrics.averageSusScore ?? '-', icon: ClipboardCheck }
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <div key={item.label} className="flex items-center gap-3 rounded-xl border border-blue-100 bg-white p-3 sm:p-4">
                          <Icon className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                          <span>
                            <span className="block font-display text-2xl leading-none text-navy-900">{item.value}</span>
                            <span className="mt-1 block text-xs text-navy-700">{item.label}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <section>
                  <h2 className="flex items-center gap-2 font-display text-lg text-navy-900">
                    <BarChart3 className="h-4 w-4 text-blue-600" aria-hidden="true" />
                    {t('modelQualityTitle')}
                  </h2>
                  {quality && <p className="mb-3 text-xs text-navy-600">{quality.deployedModelVersion}</p>}
                  {quality?.live && (
                    <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
                      {[
                        { label: t('openReviews'), value: quality.live.open },
                        { label: t('reviewedCount'), value: quality.live.reviewed },
                        { label: t('flagPrecision'), value: pct(quality.live.flagPrecision) },
                        { label: t('exactAgreement'), value: pct(quality.live.exactAgreement) }
                      ].map((item) => (
                        <div key={item.label} className="rounded-xl border border-blue-100 bg-white p-3">
                          <p className="font-display text-xl text-navy-900">{item.value}</p>
                          <p className="mt-0.5 text-xs text-navy-700">{t('modelLive')}: {item.label}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {quality?.offline ? (
                    <div className="space-y-3">
                      <p className="text-xs text-navy-600">
                        {t('modelOffline')}: {quality.offline.method}. n={quality.offline.dataset.n}. {fullTime(quality.offline.generatedAt)}
                      </p>
                      <OfflineMetricsTable title={t('modelPipeline')} system={quality.offline.pipeline} />
                      <OfflineMetricsTable title={t('modelOnlyLabel')} system={quality.offline.modelOnly} />
                      <details className="rounded-lg border border-blue-100 bg-white p-3 text-xs text-navy-700">
                        <summary className="cursor-pointer font-semibold">{t('modelNotes')}</summary>
                        <ul className="mt-2 list-disc space-y-1 pl-5">
                          {quality.offline.notes.map((note) => (
                            <li key={note}>{note}</li>
                          ))}
                        </ul>
                      </details>
                    </div>
                  ) : (
                    <p className="text-sm text-navy-600">{t('modelNoReport')}</p>
                  )}
                </section>

                {feedback && (
                  <section>
                    <h2 className="mb-3 flex items-center gap-2 font-display text-lg text-navy-900">
                      <ClipboardCheck className="h-4 w-4 text-blue-600" aria-hidden="true" />
                      {t('usabilityTitle')}
                    </h2>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {[
                        { label: t('scopeAll'), data: feedback.overall },
                        { label: t('english'), data: feedback.byLanguage.en },
                        { label: t('kinyarwanda'), data: feedback.byLanguage.rw }
                      ].map((item) => (
                        <div key={item.label} className="rounded-xl border border-blue-100 bg-white p-3">
                          <p className="font-display text-xl text-navy-900">{item.data.susMean ?? '-'}</p>
                          <p className="mt-0.5 text-xs text-navy-700">
                            {t('susAverage')} · {item.label} · {t('responsesCount')}: {item.data.n}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
