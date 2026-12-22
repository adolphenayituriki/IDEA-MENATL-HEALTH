import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, Brain, Database, HeartHandshake, Lock, MessageCircle, RefreshCw, Smile, Users } from 'lucide-react';
import { api, getApiError } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import type { AdminReports, RiskLevel } from '../../types';
import { Alert, Spinner } from '../ui';

const PERIODS = [7, 30, 90] as const;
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

const percent = (value: number | null | undefined) => (value == null ? '–' : `${Math.round(value * 100)}%`);
const share = (part: number, whole: number) => (whole > 0 ? part / whole : null);

function Section({ icon: Icon, title, note, children }: { icon: typeof Users; title: string; note?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-blue-100 bg-white p-4 shadow-card sm:p-5">
      <div className="mb-3 flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg text-navy-900">{title}</h2>
          {note && <p className="text-xs leading-relaxed text-navy-600">{note}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, hint, warn }: { label: string; value: string | number; hint?: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-blue-100 bg-blue-50/40 px-3 py-2.5">
      <p className="text-xs font-semibold text-navy-600">{label}</p>
      <p className="mt-0.5 flex items-center gap-1.5 font-display text-2xl text-navy-900">
        {warn && <AlertTriangle className="h-4 w-4 text-gold-700" aria-label="!" />}
        {value}
      </p>
      {hint && <p className="text-xs text-navy-600">{hint}</p>}
    </div>
  );
}

/** One measure per list: one colour, the label and number in text, the bar only shows size. */
function Bars({ title, rows }: { title: string; rows: Array<{ label: string; value: number }> }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <figure>
      <figcaption className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-navy-600">{title}</figcaption>
      {total === 0 ? (
        <p className="text-sm text-navy-600">–</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((row) => {
            const tip = `${row.label}: ${row.value}${total ? ` (${percent(row.value / total)})` : ''}`;
            return (
              <li key={row.label} className="group grid grid-cols-[minmax(0,7.5rem)_1fr_auto] items-center gap-2 text-sm" title={tip}>
                <span className="truncate text-navy-800">{row.label}</span>
                <span className="h-2.5 rounded-full bg-blue-50" aria-hidden="true">
                  <span
                    className="block h-full rounded-full bg-blue-600 transition group-hover:bg-blue-700"
                    style={{ width: `${row.value ? Math.max(3, (row.value / max) * 100) : 0}%` }}
                  />
                </span>
                <span className="w-14 text-right tabular-nums text-navy-900">
                  {row.value}
                  <span className="sr-only"> ({percent(total ? row.value / total : null)})</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </figure>
  );
}

/** Daily counts of one measure: small multiples share the same look, each with its own scale. */
function DailyBars({ title, days }: { title: string; days: Array<{ date: string; value: number }> }) {
  const max = Math.max(1, ...days.map((day) => day.value));
  const total = days.reduce((sum, day) => sum + day.value, 0);
  return (
    <figure className="min-w-0">
      <figcaption className="flex items-baseline justify-between gap-2 text-xs font-semibold text-navy-700">
        <span>{title}</span>
        <span className="tabular-nums text-navy-900">{total}</span>
      </figcaption>
      <div className="mt-1.5 flex h-20 items-end gap-[2px] border-b border-blue-100" role="img" aria-label={`${title}: ${total}`}>
        {days.map((day) => (
          <span key={day.date} className="group relative flex h-full flex-1 items-end" title={`${day.date}: ${day.value}`}>
            <span
              className="block w-full rounded-t-[4px] bg-blue-600 group-hover:bg-blue-700"
              style={{ height: day.value ? `${Math.max(4, (day.value / max) * 100)}%` : '0%' }}
            />
          </span>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-navy-600">
        <span>{days[0]?.date.slice(5)}</span>
        <span>{days[days.length - 1]?.date.slice(5)}</span>
      </div>
    </figure>
  );
}

export function AdminReportsPanel() {
  const { t } = useLanguage();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const [report, setReport] = useState<AdminReports | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showTable, setShowTable] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setReport(await api.admin.reports(days));
    } catch (loadError) {
      setError(getApiError(loadError, t('errorGeneric')));
    } finally {
      setLoading(false);
    }
  }, [days, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const levelRows = (counts: Record<RiskLevel, number>) => LEVELS.map((level) => ({ label: t(RISK_KEYS[level]), value: counts[level] }));
  const languageRows = (counts: Record<'en' | 'rw', number>) => [
    { label: t('english'), value: counts.en },
    { label: t('kinyarwanda'), value: counts.rw }
  ];

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-full border border-blue-100 bg-white p-1" role="group" aria-label={t('reportsPeriod')}>
          {PERIODS.map((period) => (
            <button
              key={period}
              type="button"
              aria-pressed={days === period}
              onClick={() => setDays(period)}
              className={`min-h-[36px] rounded-full px-3 text-sm font-semibold transition focus-ring ${
                days === period ? 'bg-blue-700 text-white' : 'text-navy-700 hover:bg-blue-50'
              }`}
            >
              {t('reportsDays').replace('{count}', String(period))}
            </button>
          ))}
        </div>
        <button type="button" className="btn-ghost px-3" onClick={() => void load()} aria-label={t('refresh')} title={t('refresh')}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      <p className="flex items-start gap-2 rounded-xl bg-blue-50 px-3 py-2 text-xs leading-relaxed text-navy-800">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
        {t('reportsPrivacy')}
      </p>

      {error && <Alert tone="danger">{error}</Alert>}
      {loading && !report ? (
        <Spinner label={t('loading')} />
      ) : report ? (
        <div className={`grid gap-4 lg:grid-cols-2 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          <div className="lg:col-span-2">
            <Section icon={Users} title={t('reportsUsage')}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                <Stat label={t('reportsActivePeople')} value={report.usage.activePeople} />
                <Stat label={t('reportsChatMessages')} value={report.usage.chatMessages} />
                <Stat label={t('reportsNewConversations')} value={report.usage.newConversations} />
                <Stat label={t('reportsRequests')} value={report.usage.counsellingRequests} />
                <Stat label={t('reportsMood')} value={report.usage.moodCheckIns} />
                <Stat label={t('reportsJournal')} value={report.usage.journalEntries} />
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <DailyBars title={t('reportsChatMessages')} days={report.usage.activity.map((day) => ({ date: day.date, value: day.chatMessages }))} />
                <DailyBars title={t('reportsRequests')} days={report.usage.activity.map((day) => ({ date: day.date, value: day.counsellingRequests }))} />
                <DailyBars title={t('reportsMood')} days={report.usage.activity.map((day) => ({ date: day.date, value: day.moodCheckIns }))} />
              </div>
              <button type="button" className="mt-3 text-xs font-semibold text-blue-700 underline-offset-2 hover:underline focus-ring" onClick={() => setShowTable((value) => !value)} aria-expanded={showTable}>
                {showTable ? t('reportsHideTable') : t('reportsShowTable')}
              </button>
              {showTable && (
                <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-blue-100">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-blue-50 text-navy-700">
                      <tr>
                        <th className="px-2 py-1.5">{t('reportsDate')}</th>
                        <th className="px-2 py-1.5 text-right">{t('reportsChatMessages')}</th>
                        <th className="px-2 py-1.5 text-right">{t('reportsRequests')}</th>
                        <th className="px-2 py-1.5 text-right">{t('reportsMood')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...report.usage.activity].reverse().map((day) => (
                        <tr key={day.date} className="border-t border-blue-50 tabular-nums">
                          <td className="px-2 py-1">{day.date}</td>
                          <td className="px-2 py-1 text-right">{day.chatMessages}</td>
                          <td className="px-2 py-1 text-right">{day.counsellingRequests}</td>
                          <td className="px-2 py-1 text-right">{day.moodCheckIns}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          </div>

          <Section icon={HeartHandshake} title={t('reportsCounselling')}>
            <div className="grid grid-cols-3 gap-2">
              <Stat label={t('reportsWaitingNow')} value={report.counselling.waitingForReplyNow} warn={report.counselling.waitingForReplyNow > 0} />
              <Stat
                label={t('reportsMedianReply')}
                value={report.counselling.medianFirstReplyHours == null ? '–' : `${report.counselling.medianFirstReplyHours} h`}
              />
              <Stat
                label={t('reportsWithin24h')}
                value={percent(share(report.counselling.repliedWithin24h, report.counselling.replied))}
                hint={t('reportsOfReplied').replace('{count}', String(report.counselling.replied))}
              />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Bars title={t('reportsByStatus')} rows={Object.entries(report.counselling.byStatus).map(([key, value]) => ({ label: t(STATUS_KEYS[key]), value }))} />
              <Bars title={t('reportsByUrgency')} rows={Object.entries(report.counselling.byUrgency).map(([key, value]) => ({ label: t(URGENCY_KEYS[key]), value }))} />
              <Bars title={t('reportsByLanguage')} rows={languageRows(report.counselling.byLanguage)} />
              <Bars
                title={t('reportsTopics')}
                rows={report.counselling.topics.map((row) => ({ label: TOPIC_KEYS[row.topic] ? t(TOPIC_KEYS[row.topic]) : row.topic, value: row.count }))}
              />
            </div>
          </Section>

          <Section icon={AlertTriangle} title={t('reportsSafety')} note={t('reportsSafetyNote')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Bars title={t('reportsChatRisk')} rows={levelRows(report.safety.chatRisk)} />
              <Bars title={t('reportsRequestRisk')} rows={levelRows(report.counselling.byRisk)} />
              <Bars title={t('reportsSafetyEvents')} rows={levelRows(report.safety.safetyEvents)} />
            </div>
          </Section>

          <Section icon={Brain} title={t('reportsAi')} note={t('reportsAiNote').replace('{version}', report.ai.deployedModelVersion)}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat
                label={t('reportsAgreement')}
                value={percent(report.ai.counsellorReview.agreementRate)}
                hint={t('reportsReviewed').replace('{count}', String(report.ai.counsellorReview.reviewed))}
              />
              <Stat
                label={t('reportsTooLow')}
                value={report.ai.counsellorReview.aiTooLow}
                hint={percent(report.ai.counsellorReview.tooLowRate)}
                warn={report.ai.counsellorReview.aiTooLow > 0}
              />
              <Stat label={t('reportsTooHigh')} value={report.ai.counsellorReview.aiTooHigh} />
              <Stat
                label={t('reportsHelpful')}
                value={percent(share(report.ai.replyFeedback.yes, report.ai.replyFeedback.yes + report.ai.replyFeedback.no))}
                hint={t('reportsRatings').replace('{count}', String(report.ai.replyFeedback.yes + report.ai.replyFeedback.no))}
              />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt className="text-navy-600">{t('reportsAgreementEn')}</dt>
              <dd className="text-right tabular-nums text-navy-900">{percent(report.ai.counsellorReview.agreementByLanguage.en)}</dd>
              <dt className="text-navy-600">{t('reportsAgreementRw')}</dt>
              <dd className="text-right tabular-nums text-navy-900">{percent(report.ai.counsellorReview.agreementByLanguage.rw)}</dd>
            </dl>
            {report.ai.offlineEvaluation && (
              <div className="mt-3 rounded-xl border border-blue-100 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-navy-600">{t('reportsOffline')}</p>
                <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  <dt className="text-navy-600">{t('reportsExamples')}</dt>
                  <dd className="text-right tabular-nums">{report.ai.offlineEvaluation.examples ?? '–'}</dd>
                  <dt className="text-navy-600">{t('reportsAccuracy')}</dt>
                  <dd className="text-right tabular-nums">{percent(report.ai.offlineEvaluation.accuracy)}</dd>
                  <dt className="text-navy-600">{t('reportsMacroF1')}</dt>
                  <dd className="text-right tabular-nums">{percent(report.ai.offlineEvaluation.macroF1)}</dd>
                  <dt className="text-navy-600">{t('reportsCrisisRecall')}</dt>
                  <dd className="text-right tabular-nums">{percent(report.ai.offlineEvaluation.crisisRecall)}</dd>
                </dl>
                {report.ai.offlineEvaluation.generatedAt && (
                  <p className="mt-1.5 text-xs text-navy-600">
                    {t('reportsEvaluatedOn')} {new Date(report.ai.offlineEvaluation.generatedAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            )}
          </Section>

          <Section icon={Database} title={t('reportsLearning')} note={t('reportsLearningNote')}>
            <div className="grid grid-cols-3 gap-2">
              <Stat
                label={t('reportsOptedIn')}
                value={report.learning.learningOptIn}
                hint={`${percent(share(report.learning.learningOptIn, report.learning.consentGiven))} · ${t('reportsOfPeople').replace('{count}', String(report.learning.consentGiven))}`}
              />
              <Stat label={t('reportsSamples')} value={report.learning.samples} />
              <Stat label={t('reportsLabelled')} value={report.learning.labelled} hint={percent(share(report.learning.labelled, report.learning.samples))} />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Bars
                title={t('reportsBySource')}
                rows={[
                  { label: t('reportsSourceChat'), value: report.learning.bySource.chat },
                  { label: t('reportsSourceCounselling'), value: report.learning.bySource.counselling }
                ]}
              />
              <Bars title={t('reportsByLanguage')} rows={languageRows(report.learning.byLanguage)} />
              <Bars title={t('reportsLabelsByLevel')} rows={levelRows(report.learning.labelledByLevel)} />
            </div>
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-navy-600">
              <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t('reportsExportHint')}
            </p>
          </Section>

          <p className="flex items-center gap-1.5 text-xs text-navy-600 lg:col-span-2">
            <Smile className="h-3.5 w-3.5" aria-hidden="true" />
            {t('reportsGenerated')} {new Date(report.generatedAt).toLocaleString()}
          </p>
        </div>
      ) : null}
    </div>
  );
}
