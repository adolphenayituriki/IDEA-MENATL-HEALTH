import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Award,
  Backpack,
  Briefcase,
  Check,
  Compass,
  ConciergeBell,
  EyeOff,
  Footprints,
  GraduationCap,
  Hammer,
  HeartHandshake,
  Hourglass,
  Info,
  Landmark,
  Laptop,
  LifeBuoy,
  MessageCircleHeart,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Sprout,
  Stethoscope,
  Wrench,
  type LucideIcon
} from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { CareerGuidance, CareerInterest, CrisisContact, EducationLevel, RiskInfo } from '../types';
import type { TranslationKey } from '../i18n/translations';
import { Alert, LoadingCards, PageHeader } from '../components/ui';
import { CrisisContactCards } from '../components/CrisisContactCards';

const MAX_INTERESTS = 3;

const educationOptions: Record<EducationLevel, { label: TranslationKey; icon: LucideIcon }> = {
  secondary: { label: 'eduSecondary', icon: Backpack },
  tvet: { label: 'eduTvet', icon: Hammer },
  university: { label: 'eduUniversity', icon: Landmark },
  graduate: { label: 'eduGraduate', icon: Award },
  not_in_school: { label: 'eduNotInSchool', icon: Hourglass }
};

/** Full class strings so Tailwind keeps them. Each interest keeps its colour from the form to the results. */
const tones = {
  blue: { icon: 'text-blue-600', bar: 'bg-blue-600', soft: 'bg-blue-50', ring: 'border-blue-500 bg-blue-50' },
  rose: { icon: 'text-rose-600', bar: 'bg-rose-500', soft: 'bg-rose-50', ring: 'border-rose-400 bg-rose-50' },
  gold: { icon: 'text-gold-800', bar: 'bg-gold-500', soft: 'bg-gold-50', ring: 'border-gold-500 bg-gold-50' },
  green: { icon: 'text-green-700', bar: 'bg-green-500', soft: 'bg-green-50', ring: 'border-green-500 bg-green-50' },
  navy: { icon: 'text-navy-700', bar: 'bg-navy-600', soft: 'bg-navy-50', ring: 'border-navy-500 bg-navy-50' }
} as const;

const interestStyle: Record<CareerInterest, { icon: LucideIcon; tone: keyof typeof tones }> = {
  helping_people: { icon: HeartHandshake, tone: 'rose' },
  technology: { icon: Laptop, tone: 'blue' },
  creative: { icon: Palette, tone: 'gold' },
  business: { icon: Briefcase, tone: 'navy' },
  science_health: { icon: Stethoscope, tone: 'green' },
  hands_on: { icon: Wrench, tone: 'gold' },
  agriculture: { icon: Sprout, tone: 'green' },
  teaching: { icon: GraduationCap, tone: 'blue' },
  hospitality: { icon: ConciergeBell, tone: 'rose' }
};

function StepHeading({ number, title, aside }: { number: number; title: string; aside?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white"
      >
        {number}
      </span>
      <h2 className="flex-1 font-display text-lg text-navy-900">{title}</h2>
      {aside}
    </div>
  );
}

export function CareerPage() {
  const { t, language } = useLanguage();
  const { openCrisis } = useOutletContext<{ openCrisis: () => void }>();
  const [interests, setInterests] = useState<Array<{ id: CareerInterest; label: string }>>([]);
  const [levels, setLevels] = useState<EducationLevel[]>([]);
  const [selected, setSelected] = useState<CareerInterest[]>([]);
  const [educationLevel, setEducationLevel] = useState<EducationLevel>('secondary');
  const [concern, setConcern] = useState('');
  const [concernOpen, setConcernOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [guidance, setGuidance] = useState<CareerGuidance | null>(null);
  const [risk, setRisk] = useState<RiskInfo | null>(null);
  const [contacts, setContacts] = useState<CrisisContact[]>([]);
  const [doneSteps, setDoneSteps] = useState<string[]>([]);
  const topRef = useRef<HTMLDivElement>(null);

  const [optionsFailed, setOptionsFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setOptionsFailed(false);
    api.career
      .options(language)
      .then((options) => {
        setInterests(options.interests);
        setLevels(options.educationLevels);
      })
      .catch(() => setOptionsFailed(true))
      .finally(() => setLoading(false));
  }, [language, reloadKey]);

  const toggle = (id: CareerInterest) => {
    setError('');
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length < MAX_INTERESTS
          ? [...current, id]
          : current
    );
  };

  const scrollToTop = () => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (selected.length === 0) {
      setError(t('careerPickOne'));
      return;
    }
    setSending(true);
    setError('');
    try {
      const result = await api.career.guidance({
        interests: selected,
        educationLevel,
        concern: concern.trim() || undefined,
        language
      });
      setGuidance(result.guidance);
      setRisk(result.risk);
      setContacts(result.crisisContacts || []);
      setDoneSteps([]);
      void api.research.track({ event: 'career_guidance', feature: 'career', language, riskLevel: result.risk.level });
      scrollToTop();
    } catch (submitError) {
      setError(getApiError(submitError, t('errorGeneric')));
    } finally {
      setSending(false);
    }
  };

  // Back to the form with every answer kept, to adjust one thing.
  const changeAnswers = () => {
    setGuidance(null);
    setRisk(null);
    setContacts([]);
    scrollToTop();
  };

  const startOver = () => {
    changeAnswers();
    setSelected([]);
    setEducationLevel('secondary');
    setConcern('');
    setConcernOpen(false);
  };

  const highRisk = risk?.level === 'high' || risk?.level === 'crisis';
  const labelOf = (id: CareerInterest) => interests.find((interest) => interest.id === id)?.label ?? id;

  return (
    <div ref={topRef} className="scroll-mt-24">
      <PageHeader eyebrow={t('navCareer')} title={t('careerTitle')} subtitle={t('careerSubtitle')} />

      <ul className="mb-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-navy-700">
        <li className="flex items-center gap-2">
          <Info className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
          {t('careerNotCounselling')}
        </li>
        <li className="flex items-center gap-2">
          <EyeOff className="h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
          {t('careerNotSaved')}
        </li>
      </ul>

      {highRisk && (
        <div className="mb-6 space-y-3">
          <Alert tone="danger" title={t('safetyNote')}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p>{risk?.level === 'crisis' ? t('riskBannerCrisis') : t('riskBannerHigh')}</p>
              <button type="button" className="btn-danger shrink-0" onClick={openCrisis}>
                <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                {t('showCrisisContacts')}
              </button>
            </div>
          </Alert>
          {contacts.length > 0 && <CrisisContactCards contacts={contacts} compact />}
        </div>
      )}

      {loading ? (
        <LoadingCards count={4} label={t('loading')} />
      ) : optionsFailed ? (
        // Without the options there is nothing to choose from, so say so plainly and offer a retry.
        <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-blue-100 bg-white px-6 py-12 text-center shadow-sm">
          <Compass className="h-8 w-8 text-dusk" aria-hidden="true" />
          <h2 className="font-display text-xl text-navy-900">{t('careerOptionsFailed')}</h2>
          <p className="max-w-md text-sm leading-relaxed text-dusk">{t('careerOptionsFailedText')}</p>
          <button type="button" className="btn-primary mt-2" onClick={() => setReloadKey((key) => key + 1)}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {t('tryAgain')}
          </button>
        </div>
      ) : guidance ? (
        <div className="space-y-6">
          {/* What the ideas are based on, with a quick way back to adjust it. */}
          <div className="flex flex-col gap-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-dusk">{t('careerBasedOn')}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {selected.map((id) => {
                  const style = interestStyle[id];
                  return (
                    <span key={id} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium text-navy-900 ${tones[style.tone].soft}`}>
                      <style.icon className={`h-4 w-4 ${tones[style.tone].icon}`} aria-hidden="true" />
                      {labelOf(id)}
                    </span>
                  );
                })}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 px-3 py-1 text-sm text-navy-700">
                  {(() => {
                    const Icon = educationOptions[educationLevel].icon;
                    return <Icon className="h-4 w-4 text-dusk" aria-hidden="true" />;
                  })()}
                  {t(educationOptions[educationLevel].label)}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={changeAnswers}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                {t('careerChangeAnswers')}
              </button>
              <button type="button" className="btn-ghost" onClick={startOver}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {t('careerStartOver')}
              </button>
            </div>
          </div>

          {(guidance.reflection || guidance.wellbeingNote) && (
            <div className={`grid gap-4 ${guidance.reflection && guidance.wellbeingNote ? 'lg:grid-cols-2' : ''}`}>
              {guidance.reflection && (
                <section className="rounded-2xl bg-gradient-to-br from-gold-50 via-white to-blue-50 p-5">
                  <h2 className="mb-2 flex items-center gap-2 font-display text-lg text-navy-900">
                    <Sparkles className="h-4 w-4 text-gold-800" aria-hidden="true" />
                    {t('careerReflection')}
                  </h2>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{guidance.reflection}</p>
                </section>
              )}
              {guidance.wellbeingNote && (
                <section className="flex flex-col justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/50 p-5">
                  <p className="text-sm leading-relaxed text-ink">{guidance.wellbeingNote}</p>
                  <Link to="/chat" className="btn-secondary self-start">
                    <MessageCircleHeart className="h-4 w-4" aria-hidden="true" />
                    {t('careerTalkToCompanion')}
                  </Link>
                </section>
              )}
            </div>
          )}

          <section aria-labelledby="career-results-title">
            <h2 id="career-results-title" className="mb-3 font-display text-2xl text-navy-900">
              {t('careerResultsTitle')}
            </h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {guidance.pathways.map((pathway) => {
                const style = interestStyle[pathway.id] ?? { icon: Compass, tone: 'blue' as const };
                const tone = tones[style.tone];
                return (
                  <article key={pathway.id} className="relative flex flex-col overflow-hidden rounded-2xl rounded-t-none border border-blue-100 bg-white p-5 pt-6 shadow-sm">
                    <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1.5 ${tone.bar}`} />
                    <h3 className="flex items-center gap-2.5 font-display text-xl text-navy-900">
                      <style.icon className={`h-6 w-6 shrink-0 ${tone.icon}`} aria-hidden="true" />
                      {pathway.title}
                    </h3>

                    <p className="mt-4 text-xs font-bold uppercase tracking-[0.12em] text-dusk">{t('careerExampleCareers')}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {pathway.careers.map((career) => (
                        <span key={career} className={`rounded-full px-2.5 py-1 text-xs font-medium text-navy-900 ${tone.soft}`}>
                          {career}
                        </span>
                      ))}
                    </div>

                    <p className="mt-4 text-xs font-bold uppercase tracking-[0.12em] text-dusk">{t('careerRoutes')}</p>
                    <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink">
                      {pathway.routes.map((route) => (
                        <li key={route} className="flex gap-2">
                          <span aria-hidden="true" className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${tone.bar}`} />
                          {route}
                        </li>
                      ))}
                    </ul>

                    <div className="mt-auto pt-4">
                      <div className="rounded-xl border border-green-200 bg-green-50 p-3">
                        <p className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-green-800">
                          <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('careerFirstStep')}
                        </p>
                        <p className="text-sm leading-relaxed text-navy-900">{pathway.firstStep}</p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* A small checklist: ticking steps off is only kept on this screen, never saved. */}
          <section className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-display text-xl text-navy-900">{t('careerNextSteps')}</h2>
              <span className="text-xs font-semibold text-dusk">
                {doneSteps.length}/{guidance.nextSteps.length} {t('careerChecklistDone')}
              </span>
            </div>
            <ul className="space-y-1">
              {guidance.nextSteps.map((step) => {
                const done = doneSteps.includes(step);
                return (
                  <li key={step}>
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2 transition hover:bg-blue-50/60">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-5 w-5 shrink-0 accent-green-600"
                        checked={done}
                        onChange={() =>
                          setDoneSteps((current) => (done ? current.filter((item) => item !== step) : [...current, step]))
                        }
                      />
                      <span className={`text-sm leading-relaxed ${done ? 'text-dusk line-through' : 'text-ink'}`}>{step}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>

          <p className="text-xs leading-relaxed text-dusk">{guidance.disclaimer}</p>
        </div>
      ) : (
        // One compact panel: the three steps sit together, the optional worry is folded away,
        // and the button stays on screen at the bottom so it is always one tap away.
        <form onSubmit={submit} noValidate>
          <div className="divide-y divide-blue-100 rounded-2xl border border-blue-100 bg-white shadow-sm">
            <section className="p-4 sm:p-5">
              <StepHeading
                number={1}
                title={t('careerStepInterests')}
                aside={
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                      selected.length === MAX_INTERESTS ? 'bg-green-50 text-green-800' : 'bg-blue-50 text-blue-700'
                    }`}
                    aria-live="polite"
                  >
                    {selected.length}/{MAX_INTERESTS}
                  </span>
                }
              />
              <p className="-mt-1 mb-3 text-sm text-dusk">{t('careerInterestsLabel')}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {interests.map((interest) => {
                  const active = selected.includes(interest.id);
                  const disabled = !active && selected.length >= MAX_INTERESTS;
                  const style = interestStyle[interest.id] ?? { icon: Compass, tone: 'blue' as const };
                  const tone = tones[style.tone];
                  return (
                    <button
                      key={interest.id}
                      type="button"
                      aria-pressed={active}
                      disabled={disabled}
                      onClick={() => toggle(interest.id)}
                      className={`flex min-h-[3.25rem] items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-left transition focus-ring ${
                        active ? tone.ring : 'border-blue-100 bg-white hover:border-blue-300 disabled:opacity-45 disabled:hover:border-blue-100'
                      }`}
                    >
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active ? 'bg-white' : tone.soft}`}>
                        {active ? (
                          <Check className="h-4 w-4 text-navy-900" aria-hidden="true" />
                        ) : (
                          <style.icon className={`h-4 w-4 ${tone.icon}`} aria-hidden="true" />
                        )}
                      </span>
                      <span className="text-sm font-semibold leading-tight text-navy-900">{interest.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <fieldset className="p-4 sm:p-5">
              <legend className="sr-only">{t('careerStepLevel')}</legend>
              <StepHeading number={2} title={t('careerStepLevel')} />
              <div className="flex flex-wrap gap-2">
                {levels.map((level) => {
                  const option = educationOptions[level];
                  const active = educationLevel === level;
                  return (
                    <label
                      key={level}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-full border-2 px-3 py-1.5 text-sm font-medium transition focus-within:ring-4 focus-within:ring-blue-100 ${
                        active ? 'border-blue-500 bg-blue-50 text-navy-900' : 'border-blue-100 bg-white text-navy-700 hover:border-blue-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="education-level"
                        value={level}
                        checked={active}
                        onChange={() => setEducationLevel(level)}
                        className="sr-only"
                      />
                      <option.icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-dusk'}`} aria-hidden="true" />
                      {t(option.label)}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <section className="p-4 sm:p-5">
              {concernOpen ? (
                <>
                  <StepHeading number={3} title={t('careerStepConcern')} aside={<span className="text-xs text-dusk">({t('optional')})</span>} />
                  <label htmlFor="career-concern" className="mb-2 block text-sm text-dusk">
                    {t('careerConcernLabel')}
                  </label>
                  <textarea
                    id="career-concern"
                    className="input min-h-20 resize-y"
                    maxLength={1000}
                    value={concern}
                    onChange={(event) => setConcern(event.target.value)}
                    placeholder={t('careerConcernPlaceholder')}
                    autoFocus
                  />
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-dusk">
                    <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {t('careerConcernHint')}
                  </p>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConcernOpen(true)}
                  className="flex w-full items-center gap-3 rounded-xl text-left focus-ring"
                  aria-expanded={false}
                >
                  <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white">
                    3
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg text-navy-900">{t('careerStepConcern')}</span>
                    <span className="block text-xs text-dusk">{t('optional')}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-blue-100 px-3 py-1.5 text-sm font-semibold text-blue-700">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {t('careerAddConcern')}
                  </span>
                </button>
              )}
            </section>
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {error}
            </p>
          )}

          {/* Always within reach: stays at the bottom of the screen while scrolling the choices. */}
          <div className="sticky bottom-3 z-10 mt-4 rounded-2xl border border-blue-100 bg-white/95 px-3 py-2.5 shadow-card backdrop-blur sm:px-4 sm:py-3">
            <div className="flex items-center gap-3">
              <p className="min-w-0 flex-1 truncate text-sm text-dusk">
                {selected.length > 0 ? (
                  <>
                    <span className="font-semibold text-navy-900">{selected.map(labelOf).join(' · ')}</span>
                    {' — '}
                    {t(educationOptions[educationLevel].label)}
                  </>
                ) : (
                  t('careerPickOne')
                )}
              </p>
              <button className="btn-primary shrink-0 justify-center px-5 py-2.5" disabled={sending || selected.length === 0}>
                <Compass className="h-4 w-4" aria-hidden="true" />
                {sending ? t('loading') : t('careerSubmit')}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
