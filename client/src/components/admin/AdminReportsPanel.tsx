import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Brain,
  Clock,
  Database,
  HeartHandshake,
  Lock,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  Smile,
  Users,
  UsersRound
} from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import type { AdminReports, RiskLevel } from '../../types';
import { Alert, Spinner } from '../ui';

const PERIODS = [7, 30, 90] as const;
/** How often the overview refreshes itself while the tab is open and visible. */
const REFRESH_MS = 60_000;
const LEVELS: RiskLevel[] = ['low', 'moderate', 'high', 'crisis'];
const RISK_KEYS: Record<RiskLevel, TranslationKey> = { low: 'riskLow', moderate: 'riskModerate', high: 'riskHigh', crisis: 'riskCrisis' };
const STATUS_KEYS: Record<string, TranslationKey> = {
  pending: 'statusPending',
  accepted: 'statusAccepted',
  declined: 'statusDeclined',
  completed: 'statusCompleted'
};
const URGENCY_KEYS: Record<string, TranslationKey> = { low: 'urgencyLow', medium: 'urgencyMedium', high: 'urgencyHigh' };
const TOPIC_KEYS: Record<string, TranslationKey> = {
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
const MOOD_KEYS: TranslationKey[] = ['ovMood1', 'ovMood2', 'ovMood3', 'ovMood4', 'ovMood5'];

/* Colours. Categorical slots in fixed order (validated set); one blue ramp for ordered levels. */
const SERIES = { first: '#257de0', second: '#f47230', third: '#00b894' };
const RAMP4 = ['#84b9f3', '#338ced', '#1b64be', '#0e3d7e'];
const RAMP5 = ['#84b9f3', '#519ced', '#2370cd', '#1757ac', '#0e3d7e'];
const INK = { primary: '#101820', secondary: '#476985', grid: '#e7eef5', axis: '#c2cfdb' };

const percent = (value: number | null | undefined) => (value == null ? '–' : `${Math.round(value * 100)}%`);
const share = (part: number, whole: number) => (whole > 0 ? part / whole : null);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

type Metric = 'activePeople' | 'chatMessages' | 'counsellingRequests' | 'moodCheckIns';

/* ---------- Building blocks ---------- */

function Card({
  icon: Icon,
  title,
  note,
  children,
  className = '',
  action
}: {
  icon: typeof Users;
  title: string;
  note?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section className={`min-w-0 rounded-2xl border border-blue-100 bg-white p-4 shadow-card sm:p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-lg leading-tight text-navy-900">{title}</h2>
            {note && <p className="mt-0.5 text-xs leading-relaxed text-navy-600">{note}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Change against the period before. Up is shown in green text with an arrow; never colour alone. */
function Delta({ now, before, days }: { now: number; before: number; days: number }) {
  const { t } = useLanguage();
  const label = <span className="block text-[11px] font-normal leading-tight text-navy-600">{t('ovVsPrevious').replace('{count}', String(days))}</span>;
  if (now === before)
    return (
      <span className="block text-xs font-semibold text-navy-700">
        {t('ovNoChange')}
        {label}
      </span>
    );
  const change = before === 0 ? null : (now - before) / before;
  const up = change === null || change > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`block text-xs font-semibold ${up ? 'text-green-800' : 'text-navy-700'}`}>
      <span className="inline-flex items-center gap-0.5">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {change === null ? t('ovNew') : `${up ? '+' : '−'}${Math.abs(Math.round(change * 100))}%`}
      </span>
      {label}
    </span>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const data = values.map((value, index) => ({ index, value }));
  if (!values.some(Boolean)) return <div className="h-8" aria-hidden="true" />;
  return (
    <div className="h-8" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <Area type="linear" dataKey="value" stroke={SERIES.first} strokeWidth={2} fill={SERIES.first} fillOpacity={0.12} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  footer,
  spark,
  warn
}: {
  icon: typeof Users;
  label: string;
  value: string | number;
  footer?: ReactNode;
  spark?: number[];
  warn?: boolean;
}) {
  return (
    <div className={`flex min-w-0 flex-col rounded-2xl border bg-white p-3.5 shadow-card sm:p-4 ${warn ? 'border-gold-300' : 'border-blue-100'}`}>
      <p className="flex items-start gap-1.5 text-xs font-semibold leading-snug text-navy-600">
        <Icon className={`mt-px h-3.5 w-3.5 shrink-0 ${warn ? 'text-gold-700' : 'text-blue-600'}`} aria-hidden="true" />
        <span className="min-w-0">{label}</span>
      </p>
      <p className="mt-1 text-[1.75rem] font-bold leading-none text-navy-900">{value}</p>
      <div className="mt-1.5 min-h-[1rem]">{footer}</div>
      {spark && <div className="mt-2">{<Sparkline values={spark} />}</div>}
    </div>
  );
}

function Stat({ label, value, hint, warn }: { label: string; value: string | number; hint?: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-blue-100 bg-blue-50/40 px-3 py-2.5">
      <p className="text-xs font-semibold text-navy-600">{label}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-xl font-bold text-navy-900">
        {warn && <AlertTriangle className="h-4 w-4 text-gold-700" aria-label="!" />}
        {value}
      </p>
      {hint && <p className="text-xs text-navy-600">{hint}</p>}
    </div>
  );
}

/** One measure per list: one colour, the label and number in text, the bar only shows size. */
function Bars({
  title,
  rows,
  color = SERIES.first,
  asPercent = false
}: {
  title: string;
  rows: Array<{ label: string; value: number }>;
  color?: string;
  /** Values are already percentages (0–100): bars run to 100 and show "69%", not a share of the total. */
  asPercent?: boolean;
}) {
  const total = sum(rows.map((row) => row.value));
  const max = asPercent ? 100 : Math.max(1, ...rows.map((row) => row.value));
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-600">{title}</figcaption>
      {total === 0 ? (
        <p className="text-sm text-navy-600">–</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={row.label}
              className="grid grid-cols-[minmax(0,8rem)_1fr_auto] items-center gap-2 text-sm"
              title={asPercent ? `${row.label}: ${row.value}%` : `${row.label}: ${row.value} (${percent(row.value / total)})`}
            >
              <span className="truncate text-navy-800">{row.label}</span>
              <span className="h-2.5 rounded-full bg-blue-50" aria-hidden="true">
                <span className="block h-full rounded-full" style={{ width: `${row.value ? Math.max(3, (row.value / max) * 100) : 0}%`, background: color }} />
              </span>
              <span className="w-16 text-right tabular-nums text-navy-900">
                {asPercent ? (
                  `${row.value}%`
                ) : (
                  <>
                    {row.value} <span className="text-xs text-navy-600">{percent(row.value / total)}</span>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

/** Shares of one whole, as one bar split by level, with a 2px gap between parts and a legend below. */
function LevelMix({ title, counts, labels }: { title: string; counts: Record<RiskLevel, number>; labels: Record<RiskLevel, string> }) {
  const total = sum(LEVELS.map((level) => counts[level]));
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex items-baseline justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-navy-600">
        <span>{title}</span>
        <span className="tabular-nums normal-case tracking-normal text-navy-900">{total}</span>
      </figcaption>
      {total === 0 ? (
        <p className="text-sm text-navy-600">–</p>
      ) : (
        <>
          <div className="flex h-4 gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label={LEVELS.map((level) => `${labels[level]} ${counts[level]}`).join(', ')}>
            {LEVELS.filter((level) => counts[level] > 0).map((level) => (
              <span
                key={level}
                className="h-full"
                style={{ width: `${(counts[level] / total) * 100}%`, minWidth: 4, background: RAMP4[LEVELS.indexOf(level)] }}
                title={`${labels[level]}: ${counts[level]} (${percent(counts[level] / total)})`}
              />
            ))}
          </div>
          <ul className="mt-2 grid gap-x-3 gap-y-1 text-xs sm:grid-cols-2">
            {LEVELS.map((level, index) => (
              <li key={level} className="flex items-center gap-1.5 text-navy-700">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: RAMP4[index] }} aria-hidden="true" />
                <span className="truncate">{labels[level]}</span>
                <span className="ml-auto tabular-nums text-navy-900">
                  {counts[level]} <span className="text-navy-600">({percent(counts[level] / total)})</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </figure>
  );
}

/** A table of counts where the shade shows size; the number is always written in the cell. */
function Heatmap({
  rows,
  rowTitle,
  columnTitle,
  labels,
  caption
}: {
  rows: Record<RiskLevel, Record<RiskLevel, number>>;
  rowTitle: string;
  columnTitle: string;
  labels: Record<RiskLevel, string>;
  caption: string;
}) {
  const max = Math.max(1, ...LEVELS.flatMap((row) => LEVELS.map((column) => rows[row]?.[column] ?? 0)));
  const shade = (value: number) => {
    if (!value) return { background: '#f6f9fc', color: INK.secondary };
    const level = value / max;
    const index = Math.min(RAMP4.length - 1, Math.floor(level * RAMP4.length));
    return { background: RAMP4[index], color: index >= 1 ? '#ffffff' : INK.primary };
  };
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-600">{caption}</figcaption>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[300px] border-separate border-spacing-[2px] text-center text-sm">
          <thead>
            <tr>
              <th className="p-1 text-left text-[11px] font-semibold text-navy-600" scope="col">
                {rowTitle} ↓ / {columnTitle} →
              </th>
              {LEVELS.map((level) => (
                <th key={level} scope="col" className="p-1 text-[11px] font-semibold text-navy-700">
                  {labels[level]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {LEVELS.map((row) => (
              <tr key={row}>
                <th scope="row" className="whitespace-nowrap p-1 text-left text-[11px] font-semibold text-navy-700">
                  {labels[row]}
                </th>
                {LEVELS.map((column) => {
                  const value = rows[row]?.[column] ?? 0;
                  return (
                    <td
                      key={column}
                      className={`h-10 rounded-[4px] tabular-nums ${row === column ? 'font-bold ring-2 ring-inset ring-white' : ''}`}
                      style={shade(value)}
                      title={`${rowTitle}: ${labels[row]} · ${columnTitle}: ${labels[column]} · ${value}`}
                    >
                      {value}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function ChartTooltip({ active, payload, label, format }: TooltipProps<number, string> & { format?: (value: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs shadow-card">
      <p className="mb-1 font-semibold text-navy-900">{label}</p>
      {payload.map((item) => (
        <p key={String(item.dataKey)} className="flex items-center gap-1.5 text-navy-700">
          <span className="h-2 w-2 rounded-sm" style={{ background: item.color }} aria-hidden="true" />
          {item.name}: <span className="font-semibold tabular-nums text-navy-900">{format ? format(Number(item.value)) : item.value}</span>
        </p>
      ))}
    </div>
  );
}

function Legend({ items }: { items: Array<{ label: string; color: string }> }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-navy-700">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** A 0–100 scale with the average marked and the usual benchmark (68) as a thin line. */
function SusScale({ average, benchmark = 68 }: { average: number; benchmark?: number }) {
  return (
    <div className="mt-3" role="img" aria-label={`SUS ${average} / 100`}>
      <div className="relative h-3 rounded-full bg-blue-50">
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${average}%`, background: SERIES.first }} />
        <span className="absolute -top-1 h-5 w-[2px] bg-navy-700" style={{ left: `${benchmark}%` }} aria-hidden="true" />
      </div>
      <div className="relative mt-1 h-4 text-[11px] text-navy-600">
        <span className="absolute left-0">0</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${benchmark}%` }}>
          68
        </span>
        <span className="absolute right-0">100</span>
      </div>
    </div>
  );
}

/* ---------- The dashboard ---------- */

export function AdminReportsPanel() {
  const { t, language } = useLanguage();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const [report, setReport] = useState<AdminReports | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [metric, setMetric] = useState<Metric>('activePeople');
  const [showTable, setShowTable] = useState(false);
  const [staleNote, setStaleNote] = useState(false);
  const lastLoaded = useRef(0);

  /** silent: a background refresh; the page is not dimmed, and on failure the last numbers stay. */
  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError('');
      }
      try {
        setReport(await api.admin.reports(days));
        lastLoaded.current = Date.now();
        setStaleNote(false);
      } catch (loadError) {
        if (silent) setStaleNote(true);
        else setError(getApiError(loadError, t('errorGeneric')));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [days, t]
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Near real time: refresh every minute while the tab is visible, and at once on coming back to it.
  // A hidden tab makes no requests, which also lets the free server plan sleep.
  useEffect(() => {
    const refreshIfDue = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastLoaded.current >= REFRESH_MS - 1000) void load(true);
    };
    const timer = window.setInterval(refreshIfDue, REFRESH_MS);
    document.addEventListener('visibilitychange', refreshIfDue);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfDue);
    };
  }, [load]);

  const dayLabel = useMemo(() => {
    const format = new Intl.DateTimeFormat(language === 'rw' ? 'rw-RW' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    return (date: string) => {
      try {
        return format.format(new Date(`${date}T00:00:00Z`));
      } catch {
        return date.slice(5);
      }
    };
  }, [language]);

  const levelLabels = Object.fromEntries(LEVELS.map((level) => [level, t(RISK_KEYS[level])])) as Record<RiskLevel, string>;
  const metricLabels: Record<Metric, string> = {
    activePeople: t('reportsActivePeople'),
    chatMessages: t('reportsChatMessages'),
    counsellingRequests: t('reportsRequests'),
    moodCheckIns: t('reportsMood')
  };

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex rounded-full border border-blue-100 bg-white p-1 shadow-card" role="group" aria-label={t('reportsPeriod')}>
        {PERIODS.map((period) => (
          <button
            key={period}
            type="button"
            aria-pressed={days === period}
            onClick={() => setDays(period)}
            className={`min-h-[36px] rounded-full px-3.5 text-sm font-semibold transition focus-ring ${days === period ? 'bg-blue-700 text-white' : 'text-navy-700 hover:bg-blue-50'}`}
          >
            {t('reportsDays').replace('{count}', String(period))}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        {report && (
          <span className="flex items-center gap-1.5 text-xs text-navy-600" aria-live="polite">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-green-600" />
            </span>
            <span>
              <span className="hidden sm:inline">{t('reportsAutoRefresh')} · </span>
              {t('reportsGenerated')} {new Date(report.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </span>
        )}
        <button type="button" className="btn-ghost px-3" onClick={() => void load()} aria-label={t('refresh')} title={t('refresh')}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  if (loading && !report) {
    return (
      <div className="mt-4 space-y-4">
        {header}
        <Spinner label={t('loading')} />
      </div>
    );
  }
  if (!report) {
    return (
      <div className="mt-4 space-y-4">
        {header}
        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    );
  }

  const { usage, counselling, safety, ai, learning, wellbeing, platform } = report;
  const activity = usage.activity.map((day) => ({ ...day, label: dayLabel(day.date) }));
  const review = ai.counsellorReview;
  const offline = ai.offlineEvaluation;
  const ratings = ai.replyFeedback.yes + ai.replyFeedback.no;
  const elevatedTotal = sum(usage.activity.map((day) => day.elevatedMessages));
  const perLevel = offline?.perClass
    ? LEVELS.map((level) => ({
        label: levelLabels[level],
        precision: offline.perClass?.[level]?.precision ?? 0,
        recall: offline.perClass?.[level]?.recall ?? 0,
        f1: offline.perClass?.[level]?.f1 ?? 0
      }))
    : [];
  const moodRows = (['1', '2', '3', '4', '5'] as const).map((score, index) => ({ label: t(MOOD_KEYS[index]), value: wellbeing.moodCounts[score] }));
  const moodTotal = sum(moodRows.map((row) => row.value));
  const tickInterval = days === 7 ? 0 : days === 30 ? 4 : 13;

  return (
    <div className="mt-4 space-y-4">
      {header}

      <p className="flex items-start gap-2 rounded-xl bg-blue-50 px-3 py-2 text-xs leading-relaxed text-navy-800">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
        {t('reportsPrivacy')}
      </p>
      {error && <Alert tone="danger">{error}</Alert>}
      {staleNote && <p className="text-xs font-semibold text-navy-700">{t('reportsUpdateFailed')}</p>}

      <div className={`space-y-4 transition ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
        {/* Headline numbers, each with its change and a small trend. */}
        <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Kpi
            icon={Users}
            label={t('reportsActivePeople')}
            value={usage.activePeople}
            footer={<Delta now={usage.activePeople} before={usage.previous.activePeople} days={days} />}
            spark={usage.activity.map((day) => day.activePeople)}
          />
          <Kpi
            icon={MessageCircle}
            label={t('reportsChatMessages')}
            value={usage.chatMessages}
            footer={<Delta now={usage.chatMessages} before={usage.previous.chatMessages} days={days} />}
            spark={usage.activity.map((day) => day.chatMessages)}
          />
          <Kpi
            icon={HeartHandshake}
            label={t('reportsRequests')}
            value={usage.counsellingRequests}
            footer={<Delta now={usage.counsellingRequests} before={usage.previous.counsellingRequests} days={days} />}
            spark={usage.activity.map((day) => day.counsellingRequests)}
          />
          <Kpi
            icon={Smile}
            label={t('reportsMood')}
            value={usage.moodCheckIns}
            footer={<Delta now={usage.moodCheckIns} before={usage.previous.moodCheckIns} days={days} />}
            spark={usage.activity.map((day) => day.moodCheckIns)}
          />
          <Kpi
            icon={Clock}
            label={t('reportsMedianReply')}
            value={counselling.medianFirstReplyHours == null ? '–' : `${counselling.medianFirstReplyHours} h`}
            footer={
              <span className="text-xs text-navy-600">
                {percent(share(counselling.repliedWithin24h, counselling.replied))} {t('ovWithin24hShort')}
              </span>
            }
            warn={counselling.waitingForReplyNow > 0}
          />
          <Kpi
            icon={Brain}
            label={t('reportsAgreement')}
            value={percent(review.agreementRate)}
            footer={<span className="text-xs text-navy-600">{t('reportsReviewed').replace('{count}', String(review.reviewed))}</span>}
          />
        </div>

        {counselling.waitingForReplyNow > 0 && (
          <Alert tone="warning">
            {t('ovWaitingAlert').replace('{count}', String(counselling.waitingForReplyNow))}
          </Alert>
        )}

        {/* Activity over time: one measure at a time, on its own scale. */}
        <Card
          icon={Activity}
          title={t('ovActivity')}
          note={t('ovActivityNote')}
          action={
            <div className="-mx-1 flex max-w-full gap-1 overflow-x-auto px-1" role="group" aria-label={t('ovMeasure')}>
              {(Object.keys(metricLabels) as Metric[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={metric === key}
                  onClick={() => setMetric(key)}
                  className={`min-h-[34px] shrink-0 rounded-full border px-3 text-xs font-semibold transition focus-ring ${
                    metric === key ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-100 bg-white text-navy-700 hover:bg-blue-50'
                  }`}
                >
                  {metricLabels[key]}
                </button>
              ))}
            </div>
          }
        >
          <div className="h-60 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activity} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <defs>
                  <linearGradient id="ov-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={SERIES.first} stopOpacity={0.28} />
                    <stop offset="100%" stopColor={SERIES.first} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={INK.grid} vertical={false} />
                <XAxis dataKey="label" interval={tickInterval} tick={{ fontSize: 11, fill: INK.secondary }} tickLine={false} axisLine={{ stroke: INK.axis }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: INK.secondary }} tickLine={false} axisLine={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: INK.axis, strokeWidth: 1 }} />
                {/* Straight lines between days: a count has no values in between. */}
                <Area isAnimationActive={false}
                  type="linear"
                  dataKey={metric}
                  name={metricLabels[metric]}
                  stroke={SERIES.first}
                  strokeWidth={2}
                  fill="url(#ov-area)"
                  activeDot={{ r: 5, stroke: '#ffffff', strokeWidth: 2 }}
                  dot={days === 90 ? false : { r: 2.5, fill: SERIES.first, stroke: '#ffffff', strokeWidth: 1 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <button
            type="button"
            className="mt-2 text-xs font-semibold text-blue-700 underline-offset-2 hover:underline focus-ring"
            onClick={() => setShowTable((value) => !value)}
            aria-expanded={showTable}
          >
            {showTable ? t('reportsHideTable') : t('reportsShowTable')}
          </button>
          {showTable && (
            <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-blue-100">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-blue-50 text-navy-700">
                  <tr>
                    <th className="px-2 py-1.5">{t('reportsDate')}</th>
                    {(Object.keys(metricLabels) as Metric[]).map((key) => (
                      <th key={key} className="px-2 py-1.5 text-right">
                        {metricLabels[key]}
                      </th>
                    ))}
                    <th className="px-2 py-1.5 text-right">{t('ovElevated')}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...usage.activity].reverse().map((day) => (
                    <tr key={day.date} className="border-t border-blue-50 tabular-nums">
                      <td className="px-2 py-1">{day.date}</td>
                      <td className="px-2 py-1 text-right">{day.activePeople}</td>
                      <td className="px-2 py-1 text-right">{day.chatMessages}</td>
                      <td className="px-2 py-1 text-right">{day.counsellingRequests}</td>
                      <td className="px-2 py-1 text-right">{day.moodCheckIns}</td>
                      <td className="px-2 py-1 text-right">{day.elevatedMessages}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Safety: when high-risk messages came in, and how risk is spread. */}
        <div className="grid gap-4 lg:grid-cols-5">
          <Card icon={ShieldAlert} title={t('ovElevated')} note={t('ovElevatedNote')} className="lg:col-span-3">
            <p className="mb-2 text-sm text-navy-700">
              <span className="text-2xl font-bold text-navy-900">{elevatedTotal}</span> {t('ovInPeriod').replace('{count}', String(days))}
            </p>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activity} margin={{ top: 4, right: 4, bottom: 0, left: -22 }} barCategoryGap={days === 90 ? 1 : 2}>
                  <CartesianGrid stroke={INK.grid} vertical={false} />
                  <XAxis dataKey="label" interval={tickInterval} tick={{ fontSize: 11, fill: INK.secondary }} tickLine={false} axisLine={{ stroke: INK.axis }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: INK.secondary }} tickLine={false} axisLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: '#eef5fb' }} />
                  <Bar isAnimationActive={false} dataKey="elevatedMessages" name={t('ovElevated')} fill={SERIES.second} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card icon={AlertTriangle} title={t('ovRiskMix')} note={t('reportsSafetyNote')} className="lg:col-span-2">
            <div className="space-y-5">
              <LevelMix title={t('reportsChatRisk')} counts={safety.chatRisk} labels={levelLabels} />
              <LevelMix title={t('reportsRequestRisk')} counts={counselling.byRisk} labels={levelLabels} />
              <LevelMix title={t('reportsSafetyEvents')} counts={safety.safetyEvents} labels={levelLabels} />
            </div>
          </Card>
        </div>

        {/* The AI / ML view: offline test and the live check by counsellors. */}
        <Card
          icon={Brain}
          title={t('ovModel')}
          note={t('ovModelNote')
            .replace('{version}', ai.deployedModelVersion)
            .replace('{count}', String(offline?.examples ?? '–'))}
        >
          {offline ? (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label={t('reportsAccuracy')} value={percent(offline.accuracy)} hint={t('ovFourLevels')} />
                <Stat label={t('reportsMacroF1')} value={percent(offline.macroF1)} />
                <Stat label={t('reportsCrisisRecall')} value={percent(offline.crisisIndicator?.recall ?? offline.crisisRecall)} hint={t('ovRecallHint')} />
                <Stat label={t('ovCrisisPrecision')} value={percent(offline.crisisIndicator?.precision)} hint={t('ovPrecisionHint')} />
              </div>

              <div className="mt-5 grid gap-6 lg:grid-cols-2">
                <figure className="min-w-0">
                  <figcaption className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-600">{t('ovPerLevel')}</figcaption>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={perLevel} margin={{ top: 4, right: 4, bottom: 0, left: -18 }} barGap={2} barCategoryGap="22%">
                        <CartesianGrid stroke={INK.grid} vertical={false} />
                        <XAxis dataKey="label" interval={0} tick={{ fontSize: 10, fill: INK.secondary }} tickLine={false} axisLine={{ stroke: INK.axis }} />
                        <YAxis domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tickFormatter={(value: number) => `${Math.round(value * 100)}%`} tick={{ fontSize: 11, fill: INK.secondary }} tickLine={false} axisLine={false} />
                        <Tooltip content={<ChartTooltip format={(value) => percent(value)} />} cursor={{ fill: '#eef5fb' }} />
                        <Bar isAnimationActive={false} dataKey="precision" name={t('ovPrecision')} fill={SERIES.first} radius={[4, 4, 0, 0]} />
                        <Bar isAnimationActive={false} dataKey="recall" name={t('ovRecall')} fill={SERIES.second} radius={[4, 4, 0, 0]} />
                        <Bar isAnimationActive={false} dataKey="f1" name="F1" fill={SERIES.third} radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-2">
                    <Legend
                      items={[
                        { label: t('ovPrecision'), color: SERIES.first },
                        { label: t('ovRecall'), color: SERIES.second },
                        { label: 'F1', color: SERIES.third }
                      ]}
                    />
                  </div>
                </figure>

                {offline.confusion && (
                  <Heatmap rows={offline.confusion} rowTitle={t('ovTrue')} columnTitle={t('ovPredicted')} labels={levelLabels} caption={t('ovConfusion')} />
                )}
              </div>

              <div className="mt-5 grid gap-6 sm:grid-cols-2">
                <Bars
                  title={t('ovSystemVsModel')}
                  rows={[
                    { label: t('ovFullSystem'), value: Math.round((offline.accuracy ?? 0) * 100) },
                    { label: t('ovModelOnly'), value: Math.round((offline.modelOnlyAccuracy ?? 0) * 100) }
                  ].filter((row) => row.value > 0)}
                  color={SERIES.first}
                  asPercent
                />
                <Bars
                  title={t('ovAccuracyByLanguage')}
                  rows={[
                    { label: t('english'), value: Math.round((offline.accuracyByLanguage?.en ?? 0) * 100) },
                    { label: t('kinyarwanda'), value: Math.round((offline.accuracyByLanguage?.rw ?? 0) * 100) }
                  ].filter((row) => row.value > 0)}
                  color={SERIES.first}
                  asPercent
                />
              </div>
              <p className="mt-2 text-xs text-navy-600">
                {t('ovPercentNote')} · {t('ovSmallSet')}
                {offline.generatedAt && ` · ${t('reportsEvaluatedOn')} ${new Date(offline.generatedAt).toLocaleDateString()}`}
              </p>
            </>
          ) : (
            <p className="text-sm text-navy-600">{t('ovNoOffline')}</p>
          )}

          <div className="mt-6 grid gap-6 border-t border-blue-50 pt-5 lg:grid-cols-2">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-navy-900">{t('ovLiveReview')}</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-navy-600">{t('ovLiveReviewNote')}</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Stat label={t('reportsAgreement')} value={percent(review.agreementRate)} hint={t('reportsReviewed').replace('{count}', String(review.reviewed))} />
                <Stat label={t('reportsTooLow')} value={review.aiTooLow} hint={percent(review.tooLowRate)} warn={review.aiTooLow > 0} />
                <Stat label={t('reportsTooHigh')} value={review.aiTooHigh} />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <dt className="text-navy-600">{t('reportsAgreementEn')}</dt>
                <dd className="text-right tabular-nums text-navy-900">{percent(review.agreementByLanguage.en)}</dd>
                <dt className="text-navy-600">{t('reportsAgreementRw')}</dt>
                <dd className="text-right tabular-nums text-navy-900">{percent(review.agreementByLanguage.rw)}</dd>
                <dt className="text-navy-600">{t('reportsHelpful')}</dt>
                <dd className="text-right tabular-nums text-navy-900">
                  {percent(share(ai.replyFeedback.yes, ratings))} <span className="text-xs text-navy-600">({t('reportsRatings').replace('{count}', String(ratings))})</span>
                </dd>
              </dl>
            </div>
            {review.reviewed > 0 ? (
              <Heatmap rows={review.matrix} rowTitle={t('ovPredicted')} columnTitle={t('ovCounsellorSaid')} labels={levelLabels} caption={t('ovLiveMatrix')} />
            ) : (
              <p className="self-center rounded-xl bg-blue-50/60 p-4 text-sm text-navy-700">{t('ovNoReviews')}</p>
            )}
          </div>
        </Card>

        {/* Counselling and wellbeing side by side. */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card icon={HeartHandshake} title={t('reportsCounselling')}>
            <div className="grid grid-cols-3 gap-2">
              <Stat label={t('reportsWaitingNow')} value={counselling.waitingForReplyNow} warn={counselling.waitingForReplyNow > 0} />
              <Stat label={t('reportsMedianReply')} value={counselling.medianFirstReplyHours == null ? '–' : `${counselling.medianFirstReplyHours} h`} />
              <Stat
                label={t('reportsWithin24h')}
                value={percent(share(counselling.repliedWithin24h, counselling.replied))}
                hint={t('reportsOfReplied').replace('{count}', String(counselling.replied))}
              />
            </div>
            <div className="mt-5 space-y-5">
              <Bars
                title={t('reportsTopics')}
                rows={counselling.topics.map((row) => ({ label: TOPIC_KEYS[row.topic] ? t(TOPIC_KEYS[row.topic]) : row.topic, value: row.count }))}
              />
              <div className="grid gap-5 sm:grid-cols-2">
                <Bars title={t('reportsByStatus')} rows={Object.entries(counselling.byStatus).map(([key, value]) => ({ label: t(STATUS_KEYS[key]), value }))} />
                <Bars title={t('reportsByUrgency')} rows={Object.entries(counselling.byUrgency).map(([key, value]) => ({ label: t(URGENCY_KEYS[key]), value }))} />
              </div>
              <Bars
                title={t('reportsByLanguage')}
                rows={[
                  { label: t('english'), value: counselling.byLanguage.en },
                  { label: t('kinyarwanda'), value: counselling.byLanguage.rw }
                ]}
              />
            </div>
          </Card>

          <Card icon={Smile} title={t('ovWellbeing')}>
            <div className="grid grid-cols-2 gap-2">
              <Stat label={t('ovMoodAverage')} value={wellbeing.moodAverage == null ? '–' : `${wellbeing.moodAverage} / 5`} hint={t('ovCheckIns').replace('{count}', String(moodTotal))} />
              <Stat label={t('ovSus')} value={wellbeing.sus.average == null ? '–' : wellbeing.sus.average} hint={t('ovResponses').replace('{count}', String(wellbeing.sus.responses))} />
            </div>
            <figure className="mt-5">
              <figcaption className="mb-2 text-xs font-semibold uppercase tracking-wide text-navy-600">{t('ovMoodSpread')}</figcaption>
              {moodTotal === 0 ? (
                <p className="text-sm text-navy-600">–</p>
              ) : (
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={moodRows} margin={{ top: 4, right: 4, bottom: 0, left: -22 }} barCategoryGap="18%">
                      <CartesianGrid stroke={INK.grid} vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: INK.secondary }} tickLine={false} axisLine={{ stroke: INK.axis }} interval={0} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: INK.secondary }} tickLine={false} axisLine={false} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: '#eef5fb' }} />
                      <Bar isAnimationActive={false} dataKey="value" name={t('reportsMood')} radius={[4, 4, 0, 0]} fill={RAMP5[2]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </figure>
            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-navy-600">{t('ovSus')}</p>
              <p className="mt-0.5 text-xs text-navy-600">{t('ovSusNote')}</p>
              {wellbeing.sus.average == null ? <p className="mt-2 text-sm text-navy-600">–</p> : <SusScale average={wellbeing.sus.average} />}
            </div>
          </Card>
        </div>

        {/* The service and the learning data. */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card icon={UsersRound} title={t('ovPlatform')}>
            <div className="grid grid-cols-2 gap-2">
              <Stat
                label={t('ovCounsellorsOnline')}
                value={platform.acceptingCounsellors}
                hint={t('ovOfVerified').replace('{count}', String(platform.verifiedCounsellors))}
                warn={platform.acceptingCounsellors === 0}
              />
              <Stat label={t('ovGroups')} value={platform.activeGroups} />
              <Stat label={t('ovPosts')} value={platform.postsInPeriod} hint={t('ovInPeriod').replace('{count}', String(days))} />
              <Stat label={t('ovPostsWaiting')} value={platform.postsWaitingReview} warn={platform.postsWaitingReview > 0} />
              <Stat label={t('reportsNewConversations')} value={usage.newConversations} />
              <Stat label={t('reportsJournal')} value={usage.journalEntries} />
            </div>
          </Card>

          <Card icon={Database} title={t('reportsLearning')} note={t('reportsLearningNote')}>
            <div className="grid grid-cols-3 gap-2">
              <Stat
                label={t('reportsOptedIn')}
                value={learning.learningOptIn}
                hint={`${percent(share(learning.learningOptIn, learning.consentGiven))} · ${t('reportsOfPeople').replace('{count}', String(learning.consentGiven))}`}
              />
              <Stat label={t('reportsSamples')} value={learning.samples} />
              <Stat label={t('reportsLabelled')} value={learning.labelled} hint={percent(share(learning.labelled, learning.samples))} />
            </div>
            <div className="mt-4">
              <p className="mb-1.5 flex justify-between text-xs font-semibold text-navy-600">
                <span>{t('ovLabelProgress')}</span>
                <span className="tabular-nums text-navy-900">
                  {learning.labelled} / {learning.samples}
                </span>
              </p>
              <div className="h-2.5 rounded-full bg-blue-50" role="img" aria-label={`${learning.labelled} / ${learning.samples}`}>
                <span className="block h-full rounded-full" style={{ width: `${(share(learning.labelled, learning.samples) ?? 0) * 100}%`, background: SERIES.first }} />
              </div>
            </div>
            <div className="mt-5 space-y-5">
              <LevelMix title={t('reportsLabelsByLevel')} counts={learning.labelledByLevel} labels={levelLabels} />
              <Bars
                title={t('reportsBySource')}
                rows={[
                  { label: t('reportsSourceChat'), value: learning.bySource.chat },
                  { label: t('reportsSourceCounselling'), value: learning.bySource.counselling }
                ]}
              />
            </div>
            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-navy-600">
              <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t('reportsExportHint')}
            </p>
          </Card>
        </div>

        <p className="text-xs text-navy-600">
          {t('reportsGenerated')} {new Date(report.generatedAt).toLocaleString()} · {ai.deployedModelVersion}
        </p>
      </div>
    </div>
  );
}
