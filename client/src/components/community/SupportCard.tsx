import { Link } from 'react-router-dom';
import { ArrowRight, HeartHandshake, LifeBuoy, MessageCircle, Phone, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { CrisisContact, RiskLevel } from '../../types';

/**
 * Shown to someone right after they share something heavy in a group. One calm card instead of a
 * row of warnings: thanks first, what happens to their post, then real people and help they can
 * reach now. Call buttons only when the words suggest they may be unsafe.
 */
export function SupportCard({
  held,
  level,
  contacts,
  onCrisis,
  onClose
}: {
  /** The post waits for a counsellor before the group sees it. */
  held: boolean;
  level: RiskLevel;
  contacts: CrisisContact[];
  onCrisis: () => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const unsafe = level === 'high' || level === 'crisis';
  const callable = contacts.filter((contact) => /\d/.test(contact.phone)).slice(0, 2);

  return (
    <section
      role="status"
      aria-labelledby="support-card-title"
      className="animate-fade-up rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 via-white to-gold-50/60 p-4 shadow-card sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-rose-600 shadow-sm ring-1 ring-rose-100">
          <HeartHandshake className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="support-card-title" className="font-display text-lg leading-snug text-navy-900">
            {t('supportCardTitle')}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-navy-700">{held ? t('supportCardHeld') : t('supportCardShared')}</p>
          {level === 'crisis' && <p className="mt-2 text-sm font-semibold text-rose-700">{t('riskBannerCrisis')}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('close')}
          className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-dusk transition hover:bg-white hover:text-navy-900 focus-ring"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-4 text-sm font-semibold text-navy-900">{t('supportCardNow')}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Link
          to="/counselling"
          className="group flex items-center gap-3 rounded-xl border border-blue-100 bg-white p-3 transition hover:border-blue-300 hover:shadow-sm focus-ring"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-navy-900">{t('supportCounsellor')}</span>
            <span className="block text-xs text-dusk">{t('supportCounsellorText')}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-blue-700 transition group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
        <Link
          to="/chat"
          className="group flex items-center gap-3 rounded-xl border border-blue-100 bg-white p-3 transition hover:border-blue-300 hover:shadow-sm focus-ring"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gold-50 text-gold-800">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-navy-900">{t('supportCompanion')}</span>
            <span className="block text-xs text-dusk">{t('supportCompanionText')}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-blue-700 transition group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>

      {unsafe && (
        <div className="mt-3 rounded-xl border border-rose-100 bg-rose-50/70 p-3">
          <p className="text-sm leading-relaxed text-rose-900">{t('supportUnsafe')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {callable.map((contact) => (
              <a
                key={contact.id}
                href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-rose-700 px-4 text-sm font-semibold text-white transition hover:bg-rose-800 focus-ring"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                {t('supportCall')} {contact.phone}
                <span className="font-normal opacity-90">· {contact.name}</span>
              </a>
            ))}
            <button
              type="button"
              onClick={onCrisis}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-800 transition hover:bg-rose-50 focus-ring"
            >
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
              {t('supportAllContacts')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
