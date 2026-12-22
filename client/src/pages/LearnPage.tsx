import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, HeartHandshake, LifeBuoy, MessageCircleHeart, Phone, Users } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Alert } from '../components/ui';
import { GUIDES, GUIDES_INDEX, findGuide, type Guide } from '../seo/guides';

const NEXT_ICON: Record<Guide['next'], typeof MessageCircleHeart> = {
  '/chat': MessageCircleHeart,
  '/counselling': HeartHandshake,
  '/crisis': LifeBuoy,
  '/community': Users,
  '/journal': BookOpen
};

/** Mental health guides: the list at /learn and one guide at /learn/:slug, in both languages. */
export function LearnPage() {
  const { slug } = useParams();
  const { t, language } = useLanguage();
  const guide = findGuide(slug);

  const nextLabel: Record<Guide['next'], string> = {
    '/chat': t('homeQuickChat'),
    '/counselling': t('talkToCounsellor'),
    '/crisis': t('navCrisis'),
    '/community': t('navCommunity'),
    '/journal': t('navJournal')
  };

  // Every guide ends with the same three ways to reach support.
  const supportLinks = (
    <div className="grid gap-2 sm:grid-cols-3">
      <Link to="/chat" className="btn-secondary justify-center">
        <MessageCircleHeart className="h-4 w-4" aria-hidden="true" />
        {t('homeQuickChat')}
      </Link>
      <Link to="/counselling" className="btn-secondary justify-center">
        <HeartHandshake className="h-4 w-4" aria-hidden="true" />
        {t('talkToCounsellor')}
      </Link>
      <a href="tel:112" className="btn-danger justify-center">
        <Phone className="h-4 w-4" aria-hidden="true" />
        {t('footerCall112')}
      </a>
    </div>
  );

  if (slug && !guide) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 text-center">
        <p className="text-navy-700">{t('notFoundText')}</p>
        <Link to="/learn" className="btn-primary">{t('guidesAll')}</Link>
      </div>
    );
  }

  if (!guide) {
    const index = GUIDES_INDEX[language];
    return (
      <div className="space-y-8">
        <header className="max-w-3xl">
          <p className="eyebrow">{t('navLearn')}</p>
          <h1 className="section-title mt-2">{index.h1}</h1>
          {index.intro.map((text) => (
            <p key={text} className="muted mt-3">{text}</p>
          ))}
        </header>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {GUIDES.map((item) => {
            const copy = item[language];
            const Icon = NEXT_ICON[item.next];
            return (
              <li key={item.slug}>
                <Link
                  to={`/learn/${item.slug}`}
                  className="group flex h-full flex-col rounded-2xl border border-blue-100 bg-white p-5 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-card focus-ring"
                >
                  <Icon className="h-6 w-6 text-blue-600" aria-hidden="true" />
                  <h2 className="mt-3 font-display text-lg font-semibold leading-snug text-navy-900">{copy.h1}</h2>
                  <p className="mt-1.5 flex-1 text-sm leading-relaxed text-navy-600">{copy.summary}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700">
                    {t('guideRead')}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Alert tone="info">{t('guidesDisclaimer')}</Alert>
      </div>
    );
  }

  const copy = guide[language];
  const NextIcon = NEXT_ICON[guide.next];
  const others = GUIDES.filter((item) => item.slug !== guide.slug).slice(0, 3);

  return (
    <article className="mx-auto max-w-3xl">
      <nav aria-label={t('navLearn')} className="mb-4">
        <Link to="/learn" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline focus-ring">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('guidesAll')}
        </Link>
      </nav>

      <h1 className="section-title">{copy.h1}</h1>
      {copy.intro.map((text) => (
        <p key={text} className="mt-4 text-base leading-relaxed text-navy-800 sm:text-lg">{text}</p>
      ))}

      {copy.sections.map((section) => (
        <section key={section.heading} className="mt-8">
          <h2 className="font-display text-xl font-semibold text-navy-900 sm:text-2xl">{section.heading}</h2>
          {section.text && <p className="mt-2 leading-relaxed text-navy-800">{section.text}</p>}
          {section.items && (
            <ul className="mt-3 space-y-2">
              {section.items.map((item) => (
                <li key={item} className="flex gap-3 leading-relaxed text-navy-800">
                  <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <div className="mt-8 rounded-2xl border border-blue-200 bg-blue-50/60 p-5">
        <p className="font-semibold text-navy-900">{t('guideNextTitle')}</p>
        <Link to={guide.next} className="btn-primary mt-3 w-full justify-center sm:w-auto">
          <NextIcon className="h-4 w-4" aria-hidden="true" />
          {nextLabel[guide.next]}
        </Link>
      </div>

      <section className="mt-8">
        <h2 className="font-display text-xl font-semibold text-navy-900">{t('faqTitle')}</h2>
        <div className="mt-3 space-y-2">
          {copy.faq.map((item) => (
            <details key={item.q} className="group rounded-xl border border-blue-100 bg-white px-4 py-3">
              <summary className="cursor-pointer list-none font-semibold text-navy-900 marker:hidden">{item.q}</summary>
              <p className="mt-2 leading-relaxed text-navy-700">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-8 space-y-3">
        <Alert tone="warning" title={t('guideEmergencyTitle')}>{t('guideEmergencyText')}</Alert>
        {supportLinks}
      </section>

      <p className="mt-6 text-xs leading-relaxed text-navy-600">
        {t('guideSources')}:{' '}
        {guide.sources.map((source, index) => (
          <span key={source.url}>
            {index > 0 && ' · '}
            <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-blue-700 underline-offset-2 hover:underline">
              {source.name}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </span>
        ))}
        . {t('guidesDisclaimer')}
      </p>

      <section className="mt-10 border-t border-blue-100 pt-6">
        <h2 className="font-display text-lg font-semibold text-navy-900">{t('guidesMore')}</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {others.map((item) => (
            <li key={item.slug}>
              <Link to={`/learn/${item.slug}`} className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-blue-100 bg-white px-4 py-3 text-sm font-semibold text-navy-900 transition hover:bg-blue-50 focus-ring">
                {item[language].h1}
                <ArrowRight className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
