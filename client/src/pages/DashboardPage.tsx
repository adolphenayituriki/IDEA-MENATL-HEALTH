import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Check,
  ClipboardCheck,
  HeartHandshake,
  MessageSquareWarning,
  Send,
  ShieldAlert,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import { api, getApiError } from '../services/api';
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
import { Alert, EmptyState, PageHeader, RiskBadge, Spinner } from '../components/ui';

const emptyQueue: ModerationQueue = { posts: [], safetyEvents: [] };
const riskLevels: RiskLevel[] = ['low', 'moderate', 'high', 'crisis'];
const actionLabels: Record<ReviewAction, TranslationKey> = {
  none: 'actionNone',
  contacted_user: 'actionContacted',
  referred: 'actionReferred',
  monitoring: 'actionMonitoring'
};

const pct = (value: number | null | undefined) => (value == null ? '-' : `${(value * 100).toFixed(1)}%`);

function SectionHeader({ title, count }: { title: string; count?: number }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="font-display text-2xl">{title}</h2>
      {count !== undefined && <span className="chip">{count}</span>}
    </div>
  );
}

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
    <article className="panel-strong p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <RiskBadge level={event.level} />
          <span className="chip bg-white">{event.source}</span>
          {event.details.language && (
            <span className="chip bg-white">{event.details.language === 'rw' ? t('kinyarwanda') : t('english')}</span>
          )}
          {event.details.score != null && <span className="chip bg-white">score {event.details.score.toFixed(2)}</span>}
        </div>
        <span className="text-xs text-dusk">{event.createdAt ? new Date(event.createdAt).toLocaleString() : ''}</span>
      </div>

      {signals.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-dusk">{t('reviewSignals')}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {signals.map((signal) => (
              <code key={signal} className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-900">{signal}</code>
            ))}
          </div>
        </div>
      )}
      {event.details.reason && <p className="mt-2 text-sm text-ink">{event.details.reason}</p>}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`action-${event._id}`}>{t('reviewActionLabel')}</label>
          <select id={`action-${event._id}`} className="input" value={action} onChange={(e) => setAction(e.target.value as ReviewAction)}>
            {(Object.keys(actionLabels) as ReviewAction[]).map((key) => (
              <option key={key} value={key}>{t(actionLabels[key])}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor={`note-${event._id}`}>{t('reviewNote')}</label>
          <input id={`note-${event._id}`} className="input" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>

      {error && <p className="mt-2 text-sm font-medium text-clay-700">{error}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button className="btn-primary px-4" disabled={busy} onClick={() => void review('confirm')}>
          <Check className="h-4 w-4" />
          {t('reviewConfirm')}
        </button>
        <span className="flex items-center gap-1">
          <select
            aria-label={t('reviewCorrect')}
            className="input w-auto py-2"
            value={correctedLevel}
            onChange={(e) => setCorrectedLevel(e.target.value as RiskLevel)}
          >
            {riskLevels.filter((level) => level !== event.level).map((level) => (
              <option key={level} value={level}>{level}</option>
            ))}
          </select>
          <button className="btn-secondary px-4" disabled={busy} onClick={() => void review('correct')}>
            {t('reviewCorrect')}
          </button>
        </span>
        <button className="btn-ghost px-4 text-clay-700" disabled={busy} onClick={() => void review('dismiss')}>
          <X className="h-4 w-4" />
          {t('reviewDismiss')}
        </button>
      </div>
    </article>
  );
}

function CounsellingInboxCard({ request, onUpdated }: { request: CounselingRequest; onUpdated: (next: CounselingRequest) => void }) {
  const { t } = useLanguage();
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = request.status === 'pending' || request.status === 'accepted';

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

  return (
    <article className="panel-strong p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <RiskBadge level={request.risk.level} />
          <span className="chip">{t('urgencyLabel')}: {request.urgency}</span>
          <span className="chip bg-white">{request.status}</span>
          <span className="chip bg-white">{request.language === 'rw' ? t('kinyarwanda') : t('english')}</span>
          {open && request.awaitingReplyFrom && (
            <span className={`chip ${request.awaitingReplyFrom === 'counsellor' ? 'risk-moderate' : 'bg-white'}`}>
              {request.awaitingReplyFrom === 'counsellor' ? t('awaitingYou') : t('awaitingUser')}
            </span>
          )}
        </div>
        <span className="text-xs text-dusk">{request.createdAt ? new Date(request.createdAt).toLocaleString() : ''}</span>
      </div>

      <div className="mt-3 space-y-2">
        <div className="rounded-lg bg-blue-50 p-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-blue-800">{t('youngPersonLabel')}</p>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{request.message}</p>
        </div>
        {request.thread.map((item) => (
          <div key={item.id} className={`rounded-lg p-3 ${item.author === 'counsellor' ? 'ml-6 bg-sage-50' : 'bg-blue-50'}`}>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-sage-800">
              {item.author === 'counsellor' ? t('counsellorLabel') : t('youngPersonLabel')}
              {item.createdAt && (
                <span className="ml-2 font-normal normal-case tracking-normal text-dusk">{new Date(item.createdAt).toLocaleString()}</span>
              )}
            </p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{item.text}</p>
          </div>
        ))}
      </div>

      {open && (
        <>
          <textarea
            className="input mt-4 min-h-20 resize-y"
            placeholder={t('responsePlaceholder')}
            maxLength={5000}
            value={reply}
            onChange={(event) => setReply(event.target.value)}
          />
          {error && <p className="mt-2 text-sm font-medium text-clay-700">{error}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary px-4" disabled={busy || !reply.trim()} onClick={() => void respond()}>
              <Send className="h-4 w-4" />
              {t('sendReply')}
            </button>
            {request.status === 'pending' && (
              <button className="btn-secondary px-4" disabled={busy} onClick={() => void respond('accepted')}>
                <Check className="h-4 w-4" />
                {t('accept')}
              </button>
            )}
            <button className="btn-secondary px-4" disabled={busy} onClick={() => void respond('completed')}>
              {t('markCompleted')}
            </button>
            {request.status === 'pending' && (
              <button className="btn-ghost px-4 text-clay-700" disabled={busy} onClick={() => void respond('declined')}>
                {t('decline')}
              </button>
            )}
          </div>
        </>
      )}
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
      <h3 className="mb-2 font-semibold">{title}</h3>
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="text-xs uppercase tracking-wide text-dusk">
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
                <td className="py-1.5 pr-3 font-medium">{scope} <span className="text-xs text-dusk">(n={tasks.fourLevel.n})</span></td>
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

export function DashboardPage() {
  const { t, language } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const [queue, setQueue] = useState<ModerationQueue>(emptyQueue);
  const [inbox, setInbox] = useState<CounselingRequest[]>([]);
  const [showClosed, setShowClosed] = useState(false);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [quality, setQuality] = useState<ModelQuality | null>(null);
  const [feedback, setFeedback] = useState<FeedbackSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const authorized = user?.role === 'counsellor' || user?.role === 'admin';

  const refreshMetrics = useCallback(async () => {
    const [metricData, qualityData] = await Promise.all([api.moderation.metrics(), api.moderation.modelQuality()]);
    setMetrics(metricData);
    setQuality(qualityData);
  }, []);

  const load = useCallback(async () => {
    if (!authorized) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [queueData, inboxData, feedbackData] = await Promise.all([
        api.moderation.queue(),
        api.counseling.inbox(showClosed ? 'all' : undefined),
        api.feedback.summary(),
        refreshMetrics()
      ]);
      setQueue(queueData);
      setInbox(inboxData);
      setFeedback(feedbackData);
    } catch (loadError) {
      setError(getApiError(loadError, t('errorGeneric')));
    } finally {
      setLoading(false);
    }
  }, [authorized, showClosed, refreshMetrics, t]);

  useEffect(() => {
    if (!authLoading) void load();
  }, [authLoading, load]);

  const moderate = async (id: string, status: 'published' | 'removed') => {
    setBusy(id);
    setError('');
    try {
      await api.communities.moderate(id, status);
      setQueue((current) => ({ ...current, posts: current.posts.filter((post) => post.id !== id) }));
      setNotice(status === 'published' ? t('approve') : t('remove'));
      await refreshMetrics();
    } catch (moderateError) {
      setError(getApiError(moderateError, t('errorGeneric')));
    } finally {
      setBusy('');
    }
  };

  const onReviewed = (id: string) => {
    setQueue((current) => ({ ...current, safetyEvents: current.safetyEvents.filter((event) => event._id !== id) }));
    setNotice(t('reviewSaved'));
    void refreshMetrics().catch(() => undefined);
  };

  const onRequestUpdated = (next: CounselingRequest) => {
    setInbox((current) =>
      current
        .map((item) => (item.id === next.id ? next : item))
        .filter((item) => showClosed || item.status === 'pending' || item.status === 'accepted')
    );
    void refreshMetrics().catch(() => undefined);
  };

  if (authLoading) return <Spinner label={t('loading')} />;

  if (!authorized) {
    return (
      <div>
        <PageHeader eyebrow={t('navDashboard')} title={t('dashboardTitle')} subtitle={t('dashboardSubtitle')} />
        <Alert tone="warning" title={t('counsellorOnly')}>
          <p>{t('loginRequired')}</p>
          <Link to="/settings" className="btn-primary mt-4">{t('login')}</Link>
        </Alert>
      </div>
    );
  }

  const metricItems = metrics
    ? [
        { label: t('openReviews'), value: metrics.openSafetyReviews, icon: ShieldAlert },
        { label: t('counsellingRequests'), value: metrics.pendingCounselingRequests, icon: HeartHandshake },
        { label: t('pendingPosts'), value: metrics.pendingPosts, icon: MessageSquareWarning },
        { label: t('crisisEvents'), value: metrics.crisisEvents, icon: Activity },
        { label: t('userMessages'), value: metrics.userMessages, icon: Users },
        { label: t('susAverage'), value: metrics.averageSusScore ?? '-', icon: ClipboardCheck }
      ]
    : [];

  return (
    <div>
      <PageHeader eyebrow={t('navDashboard')} title={t('dashboardTitle')} subtitle={t('dashboardSubtitle')} />

      {loading ? (
        <Spinner label={t('loading')} />
      ) : (
        <div className="space-y-10">
          {metrics && (
            <section>
              <h2 className="mb-3 font-display text-2xl">{t('metrics')}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {metricItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="panel p-4">
                      <Icon className="mb-3 h-4 w-4 text-sage-700" />
                      <p className="font-display text-3xl text-ink">{item.value}</p>
                      <p className="mt-1 text-xs leading-snug text-dusk">{item.label}</p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {notice && <Alert tone="info">{notice}</Alert>}
          {error && <Alert tone="danger">{error}</Alert>}

          <section>
            <SectionHeader title={t('safetyEvents')} count={queue.safetyEvents.length} />
            <p className="mb-3 flex items-center gap-2 text-xs text-dusk">
              <ShieldCheck className="h-3.5 w-3.5" />
              {t('reviewPrivacyNote')}
            </p>
            {queue.safetyEvents.length === 0 ? (
              <EmptyState title={t('safetyEvents')} text={t('noQueue')} />
            ) : (
              <div className="space-y-3">
                {queue.safetyEvents.map((event) => (
                  <SafetyReviewCard key={event._id} event={event} onReviewed={onReviewed} />
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl">{t('counsellingRequests')}</h2>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-sm text-dusk">
                  <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
                  {t('showClosed')}
                </label>
                <span className="chip">{inbox.length}</span>
              </div>
            </div>
            {inbox.length === 0 ? (
              <EmptyState title={t('counsellingRequests')} text={t('noQueue')} />
            ) : (
              <div className="space-y-4">
                {inbox.map((request) => (
                  <CounsellingInboxCard key={request.id} request={request} onUpdated={onRequestUpdated} />
                ))}
              </div>
            )}
          </section>

          <section>
            <SectionHeader title={t('queue')} count={queue.posts.length} />
            {queue.posts.length === 0 ? (
              <EmptyState title={t('queue')} text={t('noQueue')} />
            ) : (
              <div className="space-y-3">
                {queue.posts.map((post) => (
                  <article key={post.id} className="panel p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{post.alias}</p>
                        <p className="text-xs text-dusk">{post.community[language]}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <RiskBadge level={post.risk.level} />
                        {post.reports > 0 && <span className="chip risk-moderate">{post.reports} {t('reportPost')}</span>}
                      </div>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink">{post.content}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button className="btn-primary px-4" disabled={busy === post.id} onClick={() => void moderate(post.id, 'published')}>
                        <Check className="h-4 w-4" />
                        {t('approve')}
                      </button>
                      <button className="btn-secondary px-4 text-clay-700" disabled={busy === post.id} onClick={() => void moderate(post.id, 'removed')}>
                        <X className="h-4 w-4" />
                        {t('remove')}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-1 flex items-center gap-2 font-display text-2xl">
              <BarChart3 className="h-5 w-5 text-blue-600" />
              {t('modelQualityTitle')}
            </h2>
            {quality && <p className="mb-3 text-xs text-dusk">{quality.deployedModelVersion}</p>}

            {quality?.live && (
              <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: t('openReviews'), value: quality.live.open },
                  { label: t('reviewedCount'), value: quality.live.reviewed },
                  { label: t('flagPrecision'), value: pct(quality.live.flagPrecision) },
                  { label: t('exactAgreement'), value: pct(quality.live.exactAgreement) }
                ].map((item) => (
                  <div key={item.label} className="panel p-4">
                    <p className="font-display text-2xl text-ink">{item.value}</p>
                    <p className="mt-1 text-xs text-dusk">{t('modelLive')}: {item.label}</p>
                  </div>
                ))}
              </div>
            )}

            {quality?.offline ? (
              <div className="space-y-3">
                <p className="text-xs text-dusk">
                  {t('modelOffline')}: {quality.offline.method}. n={quality.offline.dataset.n}.{' '}
                  {new Date(quality.offline.generatedAt).toLocaleString()}
                </p>
                <OfflineMetricsTable title={t('modelPipeline')} system={quality.offline.pipeline} />
                <OfflineMetricsTable title={t('modelOnlyLabel')} system={quality.offline.modelOnly} />
                <ul className="list-disc space-y-1 pl-5 text-xs text-dusk">
                  {quality.offline.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <EmptyState title={t('modelOffline')} text={t('modelNoReport')} />
            )}
          </section>

          {feedback && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 font-display text-2xl">
                <ClipboardCheck className="h-5 w-5 text-blue-600" />
                {t('usabilityTitle')}
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: t('scopeAll'), data: feedback.overall },
                  { label: t('english'), data: feedback.byLanguage.en },
                  { label: t('kinyarwanda'), data: feedback.byLanguage.rw }
                ].map((item) => (
                  <div key={item.label} className="panel p-4">
                    <p className="font-display text-3xl text-ink">{item.data.susMean ?? '-'}</p>
                    <p className="mt-1 text-xs text-dusk">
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
  );
}
