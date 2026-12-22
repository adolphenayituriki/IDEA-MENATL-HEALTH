import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  HeartHandshake,
  Languages,
  LifeBuoy,
  LockKeyhole,
  MessageCircleHeart,
  ShieldCheck,
  Smile,
  Sparkles,
  UsersRound
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { AnimatedAvatarVideo } from '../components/AnimatedAvatarVideo';
import { CompanionFace } from '../components/BrandLoader';
import { GUIDES } from '../seo/guides';

const HERO_LINES = ['heroBubble1', 'heroBubble2', 'heroBubble3', 'heroBubble4'] as const;

/** The talking companion with a speech bubble that changes every few seconds. */
function HeroCompanion() {
  const { t } = useLanguage();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setIndex((value) => (value + 1) % HERO_LINES.length), 3200);
    return () => window.clearInterval(id);
  }, []);
  const key = HERO_LINES[index];

  return (
    <div className="relative flex flex-col items-center py-4">
      <div className="relative w-full max-w-sm">
        <div className="relative mx-auto max-w-[17rem] rounded-2xl border border-blue-100 bg-white px-5 py-4 shadow-lg shadow-blue-900/10">
          <span aria-hidden="true" className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b border-r border-blue-100 bg-white" />
          <p key={key} className="loader-line text-center text-base font-semibold leading-snug text-navy-900" aria-live="polite">
            {t(key)}
          </p>
        </div>
      </div>
      <div className="relative mt-6">
        <span aria-hidden="true" className="loader-halo absolute -inset-5 rounded-full bg-blue-200/50" />
        <span aria-hidden="true" className="loader-halo loader-halo-late absolute -inset-5 rounded-full bg-blue-100/60" />
        <CompanionFace className="relative h-48 w-48 drop-shadow-xl sm:h-56 sm:w-56" />
      </div>
      <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-1.5 text-sm font-semibold text-blue-700">
        <span aria-hidden="true" className="loader-bars flex h-3 items-end gap-[3px]">
          {[0, 1, 2, 3].map((bar) => (
            <span key={bar} className="block h-full w-[3px] rounded-full bg-blue-500" />
          ))}
        </span>
        {t('heroCompanionTag')}
      </p>
    </div>
  );
}

export function HomePage() {
  const { t, language } = useLanguage();
  const { openCrisis } = useOutletContext<{ openCrisis: () => void }>();

  const quickActions = [
    {
      title: t('homeQuickChat'),
      text: t('homeQuickChatText'),
      to: '/chat',
      icon: MessageCircleHeart,
      iconColor: 'text-blue-600',
      featured: true
    },
    {
      title: t('homeQuickMood'),
      text: t('homeQuickMoodText'),
      to: '/mood',
      icon: Smile,
      iconColor: 'text-gold-600',
      accent: 'border-t-gold-400'
    },
    {
      title: t('homeQuickCommunity'),
      text: t('homeQuickCommunityText'),
      to: '/community',
      icon: UsersRound,
      iconColor: 'text-green-600',
      accent: 'border-t-green-500'
    },
    {
      title: t('homeQuickCounsel'),
      text: t('homeQuickCounselText'),
      to: '/counselling',
      icon: HeartHandshake,
      iconColor: 'text-violet-600',
      accent: 'border-t-violet-500'
    },
    {
      title: t('homeQuickCrisis'),
      text: t('homeQuickCrisisText'),
      to: '/crisis',
      icon: LifeBuoy,
      iconColor: 'text-rose-600',
      accent: 'border-t-rose-500',
      urgent: true
    }
  ];

  const featuredAction = quickActions.find((action) => action.featured);
  const otherActions = quickActions.filter((action) => !action.featured);

  const trustBadges = [
    { icon: LockKeyhole, label: t('homeTrustAnonymous') },
    { icon: ShieldCheck, label: t('homeTrustEncrypted') },
    { icon: Languages, label: t('homeTrustBilingual') },
    { icon: LifeBuoy, label: t('homeTrustVerified') }
  ];

  const steps = [
    { step: '01', title: t('homeStep1Title'), text: t('homeStep1Text'), accent: '#078ACB' },
    { step: '02', title: t('homeStep2Title'), text: t('homeStep2Text'), accent: '#FFC15B' },
    { step: '03', title: t('homeStep3Title'), text: t('homeStep3Text'), accent: '#75cc55' }
  ];

  return (
    <div className="space-y-16 pb-12 sm:space-y-20">
      <section className="rounded-2xl border border-blue-100 bg-white px-6 py-8 shadow-card sm:px-10 sm:py-10 lg:px-14 lg:py-12">
        <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="animate-fade-up">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700">
              <Sparkles className="h-4 w-4 text-blue-600 animate-spin-slow" />
              {t('homeHeroEyebrow')}
            </span>
            <h1 className="display-title max-w-3xl text-navy-900">{t('homeHeroTitle')}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-navy-700">{t('homeHeroSubtitle')}</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link to="/chat" className="btn-primary px-6 py-3 text-base shadow-lg shadow-blue-600/25 animate-pulse-glow">
                <MessageCircleHeart className="h-5 w-5 animate-bounce-subtle" />
                <span>{t('homePrimaryCta')}</span>
              </Link>
              {/* A router link to "#..." does not scroll, so this scrolls to the section itself. */}
              <a
                href="#quick-actions"
                className="btn-secondary px-6 py-3 text-base"
                onClick={(event) => {
                  event.preventDefault();
                  const section = document.getElementById('quick-actions');
                  if (!section) return;
                  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
                  // Move keyboard and screen reader focus there too.
                  section.focus({ preventScroll: true });
                }}
              >
                {t('homeSecondaryCta')}
                <ArrowRight className="h-4 w-4 animate-slide-right" />
              </a>
            </div>
            <p className="mt-4 text-sm text-navy-700">
              {t('heroPreferPerson')}{' '}
              <Link to="/counselling" className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-violet-700 underline-offset-2 hover:underline focus-ring sm:min-h-0">
                <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                {t('talkToCounsellor')}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {trustBadges.map((badge, index) => {
                const Icon = badge.icon;
                return (
                  <span key={badge.label} className="inline-flex items-center gap-1.5 py-1.5 pr-4 text-sm font-medium text-navy-700 animate-float-slow" style={{ animationDelay: `${index * 200}ms` }}>
                    <Icon className="h-4 w-4 text-blue-600" />
                    {badge.label}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md animate-fade-up" style={{ animationDelay: '200ms' }}>
            <HeroCompanion />
          </div>
        </div>
      </section>

      <section id="quick-actions" tabIndex={-1} className="relative isolate scroll-mt-28 outline-none">
        <div className="mx-auto mb-10 max-w-2xl text-center animate-fade-up">
          <span className="inline-flex items-center gap-2 px-4 py-2 mb-4 text-sm font-semibold text-blue-700">
            <Sparkles className="h-4 w-4 text-blue-600 animate-spin-slow" />
            {t('homeQuickStart')}
          </span>
          <h2 className="section-title text-navy-900">{t('homeQuickTitle')}</h2>
          <p className="mx-auto mt-3 max-w-xl text-base text-navy-600">{t('homeQuickSubtitle')}</p>
        </div>

        {featuredAction && (
          <Link
            to={featuredAction.to}
            className="group relative flex animate-fade-up flex-col gap-5 border border-blue-200 border-l-4 border-l-blue-600 bg-gradient-to-r from-blue-50 via-white to-white p-6 transition-all duration-300 hover:shadow-card focus-ring sm:flex-row sm:items-center sm:p-7"
          >
            <featuredAction.icon className="h-11 w-11 shrink-0 text-blue-600 transition-transform duration-300 group-hover:scale-105" aria-hidden="true" />
            <div className="flex-1">
              <span className="mb-2 inline-flex items-center gap-1.5 bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800">
                <Sparkles className="h-3.5 w-3.5" />
                {t('homeQuickRecommended')}
              </span>
              <h3 className="text-xl font-semibold leading-snug text-navy-900 sm:text-2xl">{featuredAction.title}</h3>
              <p className="mt-1.5 text-base leading-relaxed text-navy-600">{featuredAction.text}</p>
            </div>
            <span className="btn-primary shrink-0 self-start px-6 py-3 sm:self-center">
              {t('homePrimaryCta')}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {otherActions.map((action, index) => {
            const Icon = action.icon;
            const isCrisis = action.urgent;
            return (
              <Link
                key={action.title}
                to={action.to}
                className={`group flex animate-fade-up flex-col border border-t-[3px] p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card focus-ring ${action.accent} ${
                  isCrisis ? 'border-rose-200 bg-rose-50/60 hover:bg-rose-50' : 'border-blue-100 bg-white hover:bg-blue-50/40'
                }`}
                style={{ animationDelay: `${(index + 1) * 80}ms` }}
              >
                <Icon className={`mb-4 h-8 w-8 ${action.iconColor}`} aria-hidden="true" />
                <h3 className="text-lg font-semibold leading-snug text-navy-900">{action.title}</h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-navy-600">{action.text}</p>
                <span
                  className={`mt-5 inline-flex items-center gap-1.5 text-sm font-semibold ${
                    isCrisis ? 'text-rose-700' : 'text-blue-700'
                  }`}
                >
                  {t('open')}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
        <div
          className="mt-4 flex animate-fade-up items-center gap-3 border border-green-200 bg-green-50/60 px-4 py-3"
          style={{ animationDelay: `${(quickActions.length + 1) * 80}ms` }}
        >
          <ShieldCheck className="h-5 w-5 shrink-0 text-green-700" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-navy-700">{t('homeSafetyNote')}</p>
        </div>
      </section>

      <section aria-labelledby="home-guides" className="animate-fade-up">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="home-guides" className="section-title text-navy-900">{t('homeGuidesTitle')}</h2>
            <p className="mt-2 text-base text-navy-600">{t('homeGuidesText')}</p>
          </div>
          <Link to="/learn" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline focus-ring">
            {t('guidesAll')}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <ul className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {GUIDES.map((guide) => (
            <li key={guide.slug}>
              <Link
                to={`/learn/${guide.slug}`}
                className="group flex h-full items-start gap-3 rounded-xl border border-blue-100 bg-white p-4 transition hover:border-blue-200 hover:bg-blue-50/40 focus-ring"
              >
                <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block font-semibold text-navy-900">{guide[language].h1}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-navy-600">{guide[language].summary}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="animate-fade-up" style={{ animationDelay: '200ms' }}>
        <div className="text-center mb-12">
          <h2 className="section-title text-navy-900">{t('homeStepsTitle')}</h2>
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          {steps.map((step, index) => (
            <article
              key={step.step}
              className="group relative animate-fade-up rounded-2xl border border-blue-100 bg-white p-4 transition-all hover:border-blue-200 hover:shadow-card-hover"
              style={{ animationDelay: `${index * 120}ms` }}
            >
              <AnimatedAvatarVideo step={step.step} title={step.title} description={step.text} accent={step.accent} />
              <div className="relative z-10 mt-5 flex items-start gap-3 px-1 pb-1">
                <span className="font-display text-2xl leading-none" style={{ color: `${step.accent}99` }}>
                  {step.step}
                </span>
                <div>
                  <h3 className="font-display text-xl leading-snug text-navy-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-navy-600">{step.text}</p>
                </div>
              </div>
              <div
                className="absolute bottom-0 left-0 right-0 h-0.5 rounded-b-2xl opacity-0 transition-opacity group-hover:opacity-100"
                style={{ background: `linear-gradient(90deg, transparent, ${step.accent}, transparent)` }}
              />
            </article>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden bg-navy-900 px-6 py-10 sm:px-10 lg:px-14 shadow-lg border border-navy-800">
        <div className="relative flex flex-col items-center gap-4 text-center">
          <h2 className="font-display text-2xl sm:text-3xl text-white">{t('homeCtaTitle')}</h2>
          <p className="text-sm sm:text-base text-blue-100 max-w-xl">{t('homeCtaText')}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/chat" className="btn bg-white text-blue-700 hover:bg-blue-50 px-6 py-3 text-base shadow-lg shadow-white/20 w-full sm:w-auto rounded-none">
              {t('homeCtaButton')}
            </Link>
            <button className="btn border-2 border-white/30 text-white hover:bg-white/10 px-6 py-3 text-base w-full sm:w-auto rounded-none" onClick={openCrisis}>
              <LifeBuoy className="h-5 w-5 mr-2" />
              {t('crisisButton')}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}