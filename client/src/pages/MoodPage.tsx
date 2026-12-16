import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Briefcase,
  CalendarDays,
  Check,
  Flame,
  GraduationCap,
  Heart,
  HeartPulse,
  House,
  LifeBuoy,
  LockKeyhole,
  MessageCircleHeart,
  Moon,
  Pencil,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon
} from 'lucide-react';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../i18n/translations';
import type { MoodEntry, MoodFactor } from '../types';
import { Modal, PageHeader, Spinner } from '../components/ui';
import { SaveHistoryButton } from '../context/SaveHistoryContext';

const MOODS: Array<{ score: number; face: string; label: TranslationKey; color: string; soft: string }> = [
  { score: 1, face: '😞', label: 'moodVeryLow', color: '#d9617a', soft: '#fde8ec' },
  { score: 2, face: '😕', label: 'moodLow', color: '#ec955a', soft: '#fdeee2' },
  { score: 3, face: '😐', label: 'moodOkay', color: '#dcb33f', soft: '#fbf3d9' },
  { score: 4, face: '🙂', label: 'moodGood', color: '#4f9fd3', soft: '#e3f1fa' },
  { score: 5, face: '😄', label: 'moodVeryGood', color: '#35a985', soft: '#ddf3eb' }
];
const moodFor = (score?: number | null) => MOODS.find((mood) => mood.score === Math.round(score ?? 0));

const ENERGY: TranslationKey[] = ['energy1', 'energy2', 'energy3', 'energy4', 'energy5'];

const FACTORS: Array<{ id: MoodFactor; label: TranslationKey; icon: LucideIcon }> = [
  { id: 'school', label: 'factorSchool', icon: GraduationCap },
  { id: 'family', label: 'factorFamily', icon: House },
  { id: 'friends', label: 'factorFriends', icon: Users },
  { id: 'sleep', label: 'factorSleep', icon: Moon },
  { id: 'health', label: 'factorHealth', icon: HeartPulse },
  { id: 'money', label: 'factorMoney', icon: Wallet },
  { id: 'work', label: 'factorWork', icon: Briefcase },
  { id: 'love', label: 'factorLove', icon: Heart }
];

const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];
const NOTE_MAX = 1000;

/** The person's own calendar day (not UTC), so a late-evening check-in lands on the right day. */
function localDate(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function shiftDays(base: string, days: number): string {
  const date = new Date(`${base}T12:00:00`);
  date.setDate(date.getDate() + days);
  return localDate(date);
}
const asDate = (value: string) => new Date(`${value}T12:00:00`);

export function MoodPage() {
  const { t, locale, language } = useLanguage();
  const { openCrisis } = useOutletContext<{ openCrisis: () => void }>();
  const todayKey = localDate();
  const formRef = useRef<HTMLFormElement>(null);

  const [entries, setEntries] = useState<MoodEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<Range>(30);
  const [showEnergy, setShowEnergy] = useState(false);

  const [date, setDate] = useState(todayKey);
  const [pickingDay, setPickingDay] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);
  const [factors, setFactors] = useState<MoodFactor[]>([]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [supportShown, setSupportShown] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MoodEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setEntries(await api.mood.list());
    } catch {
      setError(t('errorGeneric'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const existing = entries.find((entry) => entry.date === date);

  // Picking a day that already has a check-in shows what was saved, ready to change.
  useEffect(() => {
    setScore(existing?.score ?? null);
    setEnergy(existing?.energy ?? null);
    setFactors(existing?.factors ?? []);
    setNote(existing?.note ?? '');
    // Only when the day or that day's saved check-in changes, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, existing?.id, existing?.score, existing?.note]);

  const chooseDay = (day: string) => {
    setDate(day);
    setNotice('');
    setError('');
    setSupportShown(false);
    setPickingDay(day !== todayKey);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleFactor = (id: MoodFactor) =>
    setFactors((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!score) return;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      await api.mood.save({ date, score, energy: energy ?? undefined, factors, note: note.trim() || undefined });
      setNotice(t('moodSaved'));
      setSupportShown(score <= 2);
      await load();
      void api.research.track({ event: 'mood_logged', feature: 'mood', language });
    } catch (saveError) {
      setError(getApiError(saveError, t('errorGeneric')));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete?.id) return;
    setDeleting(true);
    try {
      await api.mood.remove(pendingDelete.id);
      setPendingDelete(null);
      setNotice(t('moodDeleted'));
      await load();
    } catch (deleteError) {
      setError(getApiError(deleteError, t('errorGeneric')));
    } finally {
      setDeleting(false);
    }
  };

  // Everything below is worked out from the person's own check-ins, on their own calendar days.
  const stats = useMemo(() => {
    const start = shiftDays(todayKey, -(range - 1));
    const inRange = entries.filter((entry) => entry.date >= start && entry.date <= todayKey).sort((a, b) => a.date.localeCompare(b.date));
    const average = inRange.length ? inRange.reduce((sum, entry) => sum + entry.score, 0) / inRange.length : null;

    const days = new Set(entries.map((entry) => entry.date));
    let streak = 0;
    let cursor = days.has(todayKey) ? todayKey : shiftDays(todayKey, -1);
    while (days.has(cursor)) {
      streak += 1;
      cursor = shiftDays(cursor, -1);
    }

    const weekStart = shiftDays(todayKey, -6);
    const week = entries.filter((entry) => entry.date >= weekStart && entry.date <= todayKey);
    const weekAverage = week.length ? week.reduce((sum, entry) => sum + entry.score, 0) / week.length : null;

    const mix = MOODS.map((mood) => ({ ...mood, count: inRange.filter((entry) => entry.score === mood.score).length }));

    const factorStats = FACTORS.map((factor) => {
      const tagged = inRange.filter((entry) => entry.factors?.includes(factor.id));
      return {
        ...factor,
        count: tagged.length,
        average: tagged.length ? tagged.reduce((sum, entry) => sum + entry.score, 0) / tagged.length : 0
      };
    })
      .filter((factor) => factor.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);

    return { inRange, average, streak, weekAverage, mix, factorStats };
  }, [entries, range, todayKey]);

  const insight =
    stats.weekAverage === null
      ? { text: t('insightNoData'), tone: 'bg-blue-50 text-navy-900 border-blue-100', heavy: false }
      : stats.weekAverage <= 2
        ? { text: t('insightHeavy'), tone: 'bg-rose-50 text-rose-900 border-rose-100', heavy: true }
        : stats.weekAverage < 4
          ? { text: t('insightSteady'), tone: 'bg-amber-50 text-amber-900 border-amber-100', heavy: false }
          : { text: t('insightGood'), tone: 'bg-green-50 text-green-900 border-green-100', heavy: false };

  const chartData = stats.inRange.map((entry) => ({
    ...entry,
    label: asDate(entry.date).toLocaleDateString(locale, { month: 'short', day: 'numeric' })
  }));

  // Five full weeks, Monday to Sunday, ending with the current week.
  const calendar = useMemo(() => {
    const today = asDate(todayKey);
    const mondayOffset = (today.getDay() + 6) % 7;
    const firstDay = shiftDays(todayKey, -mondayOffset - 28);
    const byDate = new Map(entries.map((entry) => [entry.date, entry]));
    return Array.from({ length: 35 }, (_, index) => {
      const day = shiftDays(firstDay, index);
      return { date: day, dayNumber: asDate(day).getDate(), entry: byDate.get(day), future: day > todayKey };
    });
  }, [entries, todayKey]);
  const weekdayNames = calendar.slice(0, 7).map((cell) => asDate(cell.date).toLocaleDateString(locale, { weekday: 'narrow' }));

  const recent = [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const dayLabel = (day: string) =>
    day === todayKey
      ? t('moodToday')
      : asDate(day).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  const selectedMood = moodFor(score);

  return (
    <div>
      <PageHeader eyebrow={t('navMood')} title={t('moodTitle')} subtitle={t('moodSubtitle')} action={<SaveHistoryButton />} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {/* Check-in */}
        <form
          ref={formRef}
          onSubmit={save}
          className="scroll-mt-24 overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-card xl:sticky xl:top-24"
        >
          <div
            className="h-1.5 transition-colors duration-300"
            style={{ backgroundColor: selectedMood?.color ?? '#dbeafe' }}
            aria-hidden="true"
          />
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700">{t('moodCheckInTitle')}</p>
                <h2 className="mt-1 font-display text-2xl text-navy-900">{t('moodQuestion')}</h2>
                <p className="mt-1 text-sm text-dusk">{dayLabel(date)}</p>
              </div>
              {date === todayKey && !pickingDay ? (
                <button type="button" className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-blue-100 px-3.5 py-2 text-sm font-semibold text-navy-700 transition hover:bg-blue-50 focus-ring" onClick={() => setPickingDay(true)}>
                  <CalendarDays className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  {t('moodChangeDay')}
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <label className="sr-only" htmlFor="mood-date">{t('entryDate')}</label>
                  <input
                    id="mood-date"
                    type="date"
                    className="input w-auto py-1.5 text-sm"
                    value={date}
                    max={todayKey}
                    onChange={(event) => event.target.value && chooseDay(event.target.value)}
                  />
                  {date !== todayKey && (
                    <button type="button" className="text-xs font-semibold text-blue-700 hover:underline" onClick={() => chooseDay(todayKey)}>
                      {t('moodBackToday')}
                    </button>
                  )}
                </div>
              )}
            </div>

            {existing && (
              <p className="mt-4 flex items-start gap-2 rounded-xl bg-blue-50 px-3 py-2 text-xs leading-relaxed text-navy-900">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                {t('moodAlreadyChecked')}
              </p>
            )}

            {/* Mood faces */}
            <div role="radiogroup" aria-label={t('moodQuestion')} className="mt-5 grid grid-cols-5 gap-2">
              {MOODS.map((mood) => {
                const active = score === mood.score;
                return (
                  <button
                    key={mood.score}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={t(mood.label)}
                    title={t(mood.label)}
                    onClick={() => setScore(mood.score)}
                    className={`group flex flex-col items-center gap-1.5 rounded-2xl border-2 px-1 py-3 text-center transition focus-ring ${
                      active ? 'shadow-md' : 'border-transparent bg-blue-50/50 hover:bg-blue-50'
                    }`}
                    style={active ? { borderColor: mood.color, backgroundColor: mood.soft } : undefined}
                  >
                    <span
                      className={`text-3xl transition-transform duration-200 sm:text-4xl ${active ? 'scale-110' : 'grayscale-[35%] group-hover:scale-110 group-hover:grayscale-0'}`}
                      aria-hidden="true"
                    >
                      {mood.face}
                    </span>
                    <span className={`hidden text-xs font-semibold leading-tight sm:block ${active ? 'text-navy-900' : 'text-dusk'}`}>{t(mood.label)}</span>
                  </button>
                );
              })}
            </div>
            {/* On narrow phones the names don't fit under each face, so the chosen one is shown here. */}
            <p className="mt-2 h-5 text-center text-sm font-semibold sm:hidden" style={{ color: selectedMood?.color }} aria-hidden="true">
              {selectedMood ? t(selectedMood.label) : ''}
            </p>

            {/* Energy */}
            <div className="mt-6">
              <div className="flex items-baseline justify-between gap-3">
                <span className="label mb-0">{t('energyLabel')}</span>
                <span className="text-xs font-semibold text-blue-700">{energy ? t(ENERGY[energy - 1]) : ''}</span>
              </div>
              <div role="radiogroup" aria-label={t('energyLabel')} className="mt-2 flex items-end gap-1.5">
                {ENERGY.map((label, index) => {
                  const value = index + 1;
                  const filled = energy !== null && value <= energy;
                  return (
                    <button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={energy === value}
                      aria-label={t(label)}
                      title={t(label)}
                      onClick={() => setEnergy(energy === value ? null : value)}
                      className={`flex-1 rounded-lg transition focus-ring ${filled ? 'bg-blue-600' : 'bg-blue-100 hover:bg-blue-200'}`}
                      style={{ height: `${26 + value * 6}px` }}
                    />
                  );
                })}
              </div>
              <div className="mt-1 flex justify-between text-xs text-dusk">
                <span>{t('energy1')}</span>
                <span>{t('energy5')}</span>
              </div>
            </div>

            {/* What is affecting it */}
            <div className="mt-6">
              <p className="label">
                {t('moodFactorsLabel')} <span className="font-normal normal-case tracking-normal text-dusk">({t('optional')})</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {FACTORS.map(({ id, label, icon: Icon }) => {
                  const active = factors.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleFactor(id)}
                      className={`inline-flex items-center gap-1.5 min-h-[40px] rounded-full border px-3.5 py-2 text-sm font-semibold transition focus-ring ${
                        active ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-100 bg-white text-navy-700 hover:border-blue-300'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {t(label)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Note */}
            <div className="mt-6">
              <label className="label" htmlFor="mood-note">
                {t('noteLabel')} <span className="font-normal normal-case tracking-normal text-dusk">({t('optional')})</span>
              </label>
              <textarea
                id="mood-note"
                className="input min-h-24 resize-y"
                maxLength={NOTE_MAX}
                placeholder={t('notePlaceholder')}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
              <div className="mt-1 flex items-center justify-between gap-3 text-xs text-dusk">
                <span className="flex items-center gap-1">
                  <LockKeyhole className="h-3 w-3" aria-hidden="true" />
                  {t('moodPrivateNote')}
                </span>
                {note.length > NOTE_MAX - 200 && <span>{NOTE_MAX - note.length}</span>}
              </div>
            </div>

            {error && <p className="mt-4 text-sm font-medium text-clay-700" role="alert">{error}</p>}
            {notice && !supportShown && (
              <p className="mt-4 flex items-center gap-2 rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-900" role="status">
                <Check className="h-4 w-4" aria-hidden="true" />
                {notice}
              </p>
            )}

            {supportShown && (
              <div className="mt-4 rounded-2xl border border-rose-100 bg-rose-50/70 p-4 animate-fade-up" role="status">
                <p className="font-semibold text-rose-900">{t('moodSupportTitle')}</p>
                <p className="mt-1 text-sm leading-relaxed text-rose-900/80">{t('moodSupportText')}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to="/chat" className="btn-secondary px-3 py-2 text-xs">
                    <MessageCircleHeart className="h-4 w-4" aria-hidden="true" />
                    {t('moodSupportTalk')}
                  </Link>
                  <Link to="/counselling" className="btn-secondary px-3 py-2 text-xs">
                    <Users className="h-4 w-4" aria-hidden="true" />
                    {t('moodSupportCounsellor')}
                  </Link>
                  <button type="button" className="btn-danger px-3 py-2 text-xs" onClick={openCrisis}>
                    <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                    {t('crisisShort')}
                  </button>
                </div>
              </div>
            )}

            <button className="btn-primary mt-5 w-full" disabled={saving || !score}>
              <Check className="h-4 w-4" aria-hidden="true" />
              {saving ? t('loading') : existing ? t('moodUpdate') : t('saveMood')}
            </button>
          </div>
        </form>

        {/* Insights */}
        <section className="min-w-0 space-y-5" aria-label={t('moodTrend')}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl text-navy-900">{t('moodTrend')}</h2>
            <div role="group" aria-label={t('moodTrend')} className="flex rounded-full bg-blue-50 p-1">
              {RANGES.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={range === value}
                  onClick={() => setRange(value)}
                  className={`min-h-[40px] rounded-full px-4 py-2 text-sm font-semibold transition ${range === value ? 'bg-white text-navy-900 shadow-sm' : 'text-dusk hover:text-navy-900'}`}
                >
                  {t('moodRangeDays').replace('{n}', String(value))}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <StatTile
              label={t('averageMood')}
              value={stats.average === null ? '—' : stats.average.toFixed(1)}
              hint={t('moodOutOf')}
              face={moodFor(stats.average)?.face}
            />
            <StatTile
              label={t('checkIns')}
              value={String(stats.inRange.length)}
              hint={t('moodInLastDays').replace('{n}', String(range))}
              icon={<CalendarDays className="h-5 w-5 text-blue-600" aria-hidden="true" />}
            />
            <StatTile
              label={t('streak')}
              value={String(stats.streak)}
              hint=""
              icon={<Flame className={`h-5 w-5 ${stats.streak > 0 ? 'text-orange-500' : 'text-blue-200'}`} aria-hidden="true" />}
            />
          </div>

          <div className={`flex items-start gap-3 rounded-2xl border p-4 ${insight.tone}`}>
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold">{t('weeklyReflection')}</p>
              <p className="mt-1 text-sm leading-relaxed opacity-90">{insight.text}</p>
              {insight.heavy && (
                <Link to="/chat" className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-2 hover:underline">
                  <MessageCircleHeart className="h-4 w-4" aria-hidden="true" />
                  {t('moodHeavyAction')}
                </Link>
              )}
            </div>
          </div>

          {/* Trend */}
          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-card">
            <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-dusk">
              <span className="flex items-center gap-1.5 font-semibold text-navy-900">
                <TrendingUp className="h-4 w-4 text-blue-600" aria-hidden="true" />
                {t('moodTrend')}
              </span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-blue-600" />{t('navMood')}</span>
              <button
                type="button"
                aria-pressed={showEnergy}
                onClick={() => setShowEnergy((value) => !value)}
                className={`flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 transition focus-ring ${
                  showEnergy ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-blue-100 hover:bg-blue-50'
                }`}
              >
                <span className={`h-0 w-4 border-t-2 border-dashed ${showEnergy ? 'border-amber-400' : 'border-blue-200'}`} />
                {t('energyLabel')}
              </button>
            </div>
            {loading ? (
              <div className="flex h-56 items-center justify-center"><Spinner label={t('loading')} /></div>
            ) : chartData.length === 0 ? (
              <EmptyMood title={t('moodEmptyTitle')} text={t('moodEmptyText')} />
            ) : (
              <div className="h-56 sm:h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 10, right: 8, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="moodFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#e6eefb" strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5b6b84' }} axisLine={false} tickLine={false} minTickGap={16} />
                    <YAxis
                      domain={[1, 5]}
                      ticks={[1, 2, 3, 4, 5]}
                      tickFormatter={(value: number) => moodFor(value)?.face ?? ''}
                      tick={{ fontSize: 14 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<TrendTooltip t={t} />} />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#2563eb"
                      strokeWidth={2.5}
                      fill="url(#moodFill)"
                      dot={(props: { cx?: number; cy?: number; payload?: MoodEntry; index?: number }) => (
                        <circle
                          key={`dot-${props.index}`}
                          cx={props.cx}
                          cy={props.cy}
                          r={4.5}
                          fill={moodFor(props.payload?.score)?.color ?? '#2563eb'}
                          stroke="#fff"
                          strokeWidth={2}
                        />
                      )}
                      activeDot={{ r: 6 }}
                    />
                    {showEnergy && (
                      <Line type="linear" dataKey="energy" stroke="#f0b429" strokeOpacity={0.85} strokeWidth={1.75} strokeDasharray="5 4" dot={false} connectNulls />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Calendar */}
            <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-card">
              <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-navy-900">
                <CalendarDays className="h-4 w-4 text-blue-600" aria-hidden="true" />
                {t('moodCalendar')}
              </p>
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {weekdayNames.map((name, index) => (
                  <span key={index} className="pb-1 text-xs font-semibold uppercase text-dusk">{name}</span>
                ))}
                {calendar.map((cell) => {
                  const mood = moodFor(cell.entry?.score);
                  const isToday = cell.date === todayKey;
                  const label = `${asDate(cell.date).toLocaleDateString(locale, { day: 'numeric', month: 'long' })} · ${mood ? t(mood.label) : t('noCheckIn')}`;
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      disabled={cell.future}
                      title={label}
                      aria-label={label}
                      onClick={() => chooseDay(cell.date)}
                      className={`relative flex aspect-square items-center justify-center rounded-lg text-xs font-semibold transition focus-ring disabled:cursor-default disabled:opacity-30 ${
                        mood ? 'text-white hover:brightness-110' : 'bg-blue-50/70 text-dusk hover:bg-blue-100'
                      } ${isToday ? 'ring-2 ring-navy-900 ring-offset-1' : ''} ${cell.date === date && !isToday ? 'ring-2 ring-blue-400 ring-offset-1' : ''}`}
                      style={mood ? { backgroundColor: mood.color } : undefined}
                    >
                      {cell.dayNumber}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap justify-between gap-1 text-xs text-dusk">
                {MOODS.map((mood) => (
                  <span key={mood.score} className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: mood.color }} />
                    {mood.face}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-5">
              {/* Mood mix */}
              <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-card">
                <p className="mb-3 text-sm font-semibold text-navy-900">{t('moodMix')}</p>
                {stats.inRange.length === 0 ? (
                  <div className="h-3 rounded-full bg-blue-50" />
                ) : (
                  <>
                    <div className="flex h-3 overflow-hidden rounded-full bg-blue-50">
                      {stats.mix.filter((item) => item.count > 0).map((item) => (
                        <span
                          key={item.score}
                          title={`${t(item.label)} · ${item.count}`}
                          className="h-full transition-all"
                          style={{ width: `${(item.count / stats.inRange.length) * 100}%`, backgroundColor: item.color }}
                        />
                      ))}
                    </div>
                    <div className="mt-3 grid grid-cols-5 gap-1 text-center">
                      {stats.mix.map((item) => (
                        <span key={item.score} className={`text-xs ${item.count ? 'text-navy-900' : 'text-dusk/50'}`}>
                          <span className="block text-lg" aria-hidden="true">{item.face}</span>
                          <span className="font-semibold">{item.count}</span>
                          <span className="sr-only"> {t(item.label)}</span>
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* What shows up most */}
              <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-card">
                <p className="mb-3 text-sm font-semibold text-navy-900">{t('moodTopFactors')}</p>
                {stats.factorStats.length === 0 ? (
                  <p className="text-xs leading-relaxed text-dusk">{t('moodTopFactorsEmpty')}</p>
                ) : (
                  <ul className="space-y-2.5">
                    {stats.factorStats.map(({ id, label, icon: Icon, count, average }) => {
                      const mood = moodFor(average);
                      return (
                        <li key={id} className="flex items-center gap-3 text-sm">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1 font-medium text-navy-900">{t(label)}</span>
                          <span className="text-xs text-dusk">{count}×</span>
                          <span className="flex items-center gap-1 text-xs text-dusk" title={mood ? t(mood.label) : ''}>
                            {t('moodFactorAvg')} <span className="text-base" aria-hidden="true">{mood?.face}</span>
                            <span className="sr-only">{mood ? t(mood.label) : ''}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Recent check-ins */}
          {recent.length > 0 && (
            <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-card">
              <p className="mb-3 text-sm font-semibold text-navy-900">{t('recentCheckIns')}</p>
              <ul className="divide-y divide-blue-50">
                {recent.map((entry) => {
                  const mood = moodFor(entry.score);
                  return (
                    <li key={entry.id ?? entry.date} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl"
                        style={{ backgroundColor: mood?.soft }}
                        aria-hidden="true"
                      >
                        {mood?.face}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                          <span className="font-semibold text-navy-900">{mood ? t(mood.label) : ''}</span>
                          <span className="text-xs text-dusk">{dayLabel(entry.date)}</span>
                          {entry.energy && <span className="text-xs text-dusk">· {t('energyLabel')}: {t(ENERGY[entry.energy - 1])}</span>}
                        </p>
                        {entry.factors && entry.factors.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {entry.factors.map((factor) => {
                              const info = FACTORS.find((item) => item.id === factor);
                              return info ? (
                                <span key={factor} className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                                  {t(info.label)}
                                </span>
                              ) : null;
                            })}
                          </div>
                        )}
                        {entry.note && <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink/80">{entry.note}</p>}
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-dusk transition hover:bg-blue-50 hover:text-blue-700 focus-ring"
                          onClick={() => chooseDay(entry.date)}
                          aria-label={`${t('moodEdit')} · ${dayLabel(entry.date)}`}
                          title={t('moodEdit')}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-dusk transition hover:bg-rose-50 hover:text-rose-700 focus-ring"
                          onClick={() => setPendingDelete(entry)}
                          aria-label={`${t('delete')} · ${dayLabel(entry.date)}`}
                          title={t('delete')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>

      <Modal open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} title={t('moodDeleteTitle')}>
        <div className="space-y-4">
          {pendingDelete && (
            <p className="flex items-center gap-3 rounded-xl bg-blue-50 px-3 py-2 text-sm text-navy-900">
              <span className="text-2xl" aria-hidden="true">{moodFor(pendingDelete.score)?.face}</span>
              {dayLabel(pendingDelete.date)}
            </p>
          )}
          <p className="text-sm leading-relaxed text-dusk">{t('moodDeleteText')}</p>
          <div className="flex flex-col-reverse gap-2 border-t border-blue-100 pt-3 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary w-full sm:w-auto" onClick={() => setPendingDelete(null)}>
              {t('cancel')}
            </button>
            <button type="button" className="btn-danger w-full sm:w-auto" onClick={() => void confirmDelete()} disabled={deleting}>
              <Trash2 className="h-4 w-4" />
              {deleting ? t('loading') : t('delete')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function StatTile({ label, value, hint, face, icon }: { label: string; value: string; hint: string; face?: string; icon?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl border border-blue-100 bg-white p-2.5 shadow-card sm:p-4">
      <p className="text-xs font-bold leading-snug text-navy-600 [overflow-wrap:anywhere] sm:uppercase sm:tracking-[0.12em]">{label}</p>
      <p className="mt-1.5 flex items-center gap-1.5 font-display text-2xl text-navy-900 sm:text-3xl">
        {face && <span className="text-xl sm:text-2xl" aria-hidden="true">{face}</span>}
        {icon}
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs leading-tight text-dusk">{hint}</p>}
    </div>
  );
}

function EmptyMood({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex h-56 flex-col items-center justify-center text-center">
      <span className="text-4xl" aria-hidden="true">🌱</span>
      <p className="mt-3 font-semibold text-navy-900">{title}</p>
      <p className="mt-1 max-w-xs text-sm leading-relaxed text-dusk">{text}</p>
    </div>
  );
}

function TrendTooltip({
  t,
  active,
  payload
}: {
  t: (key: TranslationKey) => string;
  active?: boolean;
  payload?: Array<{ payload: MoodEntry & { label: string } }>;
}) {
  if (!active || !payload?.length) return null;
  const entry = payload[0].payload;
  const mood = moodFor(entry.score);
  return (
    <div className="rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-navy-900">{entry.label}</p>
      <p className="mt-1 flex items-center gap-1.5 text-navy-900">
        <span className="text-base" aria-hidden="true">{mood?.face}</span>
        {mood ? t(mood.label) : ''}
      </p>
      {entry.energy && (
        <p className="mt-0.5 text-dusk">
          {t('energyLabel')}: {t(ENERGY[entry.energy - 1])}
        </p>
      )}
    </div>
  );
}
