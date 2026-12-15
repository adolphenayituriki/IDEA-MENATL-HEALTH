import { Link, useOutletContext } from 'react-router-dom';
import {
  ArrowRight,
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

export function HomePage() {
  const { t } = useLanguage();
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
      iconColor: 'text-gold-600'
    },
    {
      title: t('homeQuickCommunity'),
      text: t('homeQuickCommunityText'),
      to: '/community',
      icon: UsersRound,
      iconColor: 'text-green-600'
    },
    {
      title: t('homeQuickCounsel'),
      text: t('homeQuickCounselText'),
      to: '/counselling',
      icon: HeartHandshake,
      iconColor: 'text-violet-600'
    },
    {
      title: t('homeQuickCrisis'),
      text: t('homeQuickCrisisText'),
      to: '/crisis',
      icon: LifeBuoy,
      iconColor: 'text-rose-600',
      urgent: true
    }
  ];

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
      <section className="rounded-2xl border border-blue-100 bg-white px-6 py-14 shadow-card sm:px-10 lg:px-14 lg:py-20">
        <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 px-4 py-2 mb-6 text-sm font-semibold text-blue-700 animate-pulse-slow">
              <Sparkles className="h-4 w-4 text-blue-600 animate-spin-slow" />
              {t('homeHeroEyebrow')}
            </span>
            <h1 className="display-title max-w-3xl text-navy-900">{t('homeHeroTitle')}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-blue-500">{t('homeHeroSubtitle')}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/chat" className="btn-primary px-6 py-3 text-base shadow-lg shadow-blue-600/25 animate-pulse-glow">
                <MessageCircleHeart className="h-5 w-5 animate-bounce-subtle" />
                <span className="hidden sm:inline">{t('homePrimaryCta')}</span>
              </Link>
              <Link to="#quick-actions" className="btn-secondary px-6 py-3 text-base">
                {t('homeSecondaryCta')}
                <ArrowRight className="h-4 w-4 animate-slide-right" />
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {trustBadges.map((badge, index) => {
                const Icon = badge.icon;
                return (
                  <span key={badge.label} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 animate-float-slow" style={{ animationDelay: `${index * 200}ms` }}>
                    <Icon className="h-3.5 w-3.5 text-blue-600" />
                    {badge.label}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md animate-fade-up" style={{ animationDelay: '200ms' }}>
            <div className="aspect-square max-w-xs mx-auto animate-float-gentle">
              <svg viewBox="0 0 200 200" className="w-full h-full text-blue-100">
                <defs>
                  <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#d1e9f7" />
                    <stop offset="100%" stopColor="#fff1db" />
                  </linearGradient>
                  <filter id="glow">
                    <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                    <feMerge>
                      <feMergeNode in="coloredBlur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <circle cx="100" cy="100" r="90" fill="url(#grad)" opacity="0.3" filter="url(#glow)">
                  <animate attributeName="opacity" values="0.2;0.4;0.2" dur="4s" repeatCount="indefinite" />
                </circle>
                <circle cx="100" cy="100" r="60" fill="none" stroke="#078ACB" strokeWidth="2" strokeDasharray="10,10" opacity="0.5">
                  <animateTransform attributeName="transform" type="rotate" from="0 100 100" to="360 100 100" dur="20s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.3;0.6;0.3" dur="3s" repeatCount="indefinite" />
                </circle>
                <circle cx="100" cy="100" r="35" fill="#078ACB" opacity="0.15">
                  <animate attributeName="r" values="30;40;30" dur="3s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.1;0.25;0.1" dur="3s" repeatCount="indefinite" />
                </circle>
                <g filter="url(#glow)">
                  <path d="M100 70 L100 110 M85 90 L115 90" stroke="#078ACB" strokeWidth="3" strokeLinecap="round" opacity="0.6">
                    <animate attributeName="stroke-width" values="2;4;2" dur="2s" repeatCount="indefinite" />
                  </path>
                  <circle cx="100" cy="90" r="4" fill="#078ACB">
                    <animate attributeName="r" values="3;5;3" dur="1.5s" repeatCount="indefinite" />
                  </circle>
                  <ellipse cx="100" cy="120" rx="12" ry="6" fill="#078ACB" opacity="0.4">
                    <animate attributeName="rx" values="10;14;10" dur="2.5s" repeatCount="indefinite" />
                  </ellipse>
                </g>
              </svg>
            </div>
          </div>
        </div>
      </section>

      <section id="quick-actions" className="relative isolate scroll-mt-28">
        <div className="mx-auto mb-10 max-w-2xl text-center animate-fade-up">
          <span className="inline-flex items-center gap-2 px-4 py-2 mb-4 text-sm font-semibold text-blue-700">
            <Sparkles className="h-4 w-4 text-blue-600 animate-spin-slow" />
            {t('homeQuickStart')}
          </span>
          <h2 className="section-title text-navy-900">{t('homeQuickTitle')}</h2>
          <p className="muted mx-auto mt-3 max-w-xl text-blue-500">{t('homeQuickSubtitle')}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 bg-blue-50/70 px-3 py-1.5 text-[11px] font-semibold text-blue-600">
              <LockKeyhole className="h-3 w-3" />
              {t('homeTrustAnonymous')}
            </span>
            <span className="inline-flex items-center gap-1.5 bg-blue-50/70 px-3 py-1.5 text-[11px] font-semibold text-blue-600">
              <Sparkles className="h-3 w-3 text-gold-500" />
              {t('homeQuickAnytime')}
            </span>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {quickActions.map((action, index) => {
            const Icon = action.icon;
            const isCrisis = action.urgent;
            return (
              <Link
                key={action.title}
                to={action.to}
                className={`group relative flex animate-fade-up flex-col bg-white p-5 shadow-sm border border-blue-100 transition-all duration-300 hover:bg-blue-50 hover:shadow-card focus-ring ${
                  action.featured ? 'sm:col-span-2 sm:p-6 bg-blue-50' : ''
                }`}
                style={{ animationDelay: `${index * 80}ms` }}
              >
                {action.featured && (
                  <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 bg-blue-100 px-2.5 py-1 text-[10px] font-semibold text-blue-700">
                    <Sparkles className="h-3 w-3" />
                    {t('homeQuickRecommended')}
                  </span>
                )}
                <span
                  className={`relative mb-4 flex items-center justify-center transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105 ${
                    action.featured ? 'h-14 w-14' : 'h-12 w-12'
                  } ${action.iconColor} bg-white/50 p-1.5`}
                >
                  <Icon className="h-7 w-7" aria-hidden="true" />
                </span>
                <div className="relative flex flex-1 flex-col">
                  <h3 className="font-semibold leading-snug text-navy-900">{action.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-blue-500">{action.text}</p>
                  <span
                    className={`mt-4 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                      isCrisis ? 'text-rose-700' : 'text-blue-600'
                    }`}
                  >
                    {t('open')}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
        <div
          className="mt-6 flex animate-fade-up flex-col gap-3 border border-blue-100 bg-blue-50/40 p-4 sm:flex-row sm:items-center sm:justify-between"
          style={{ animationDelay: `${(quickActions.length + 1) * 80}ms` }}
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center text-green-700">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <p className="text-xs leading-relaxed text-blue-600">{t('homeSafetyNote')}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 self-start bg-white px-3 py-1.5 text-[11px] font-semibold text-blue-600 sm:self-auto">
            <Sparkles className="h-3 w-3 text-gold-500" />
            {t('homeQuickAnytime')}
          </span>
        </div>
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
                  <p className="mt-2 text-sm leading-relaxed text-blue-500">{step.text}</p>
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