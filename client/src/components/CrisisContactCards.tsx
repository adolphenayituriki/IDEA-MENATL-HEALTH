import { ExternalLink, Phone, ShieldCheck } from 'lucide-react';
import type { CrisisContact } from '../types';
import { useLanguage } from '../context/LanguageContext';

export function CrisisContactCards({ contacts, compact = false }: { contacts: CrisisContact[]; compact?: boolean }) {
  const { language, t, locale } = useLanguage();
  return (
    <div className={`grid gap-3 ${compact ? '' : 'sm:grid-cols-2'}`}>
      {contacts.map((contact) => (
        <div key={contact.id} className="rounded-lg border border-sage-100 bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-ink">{contact.name}</p>
              <p className="text-xs uppercase tracking-[0.14em] text-dusk">{contact.category}</p>
            </div>
            <ShieldCheck className="h-4 w-4 text-sage-600" />
          </div>
          <p className="mt-2 text-sm leading-relaxed text-dusk">{contact.description[language]}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a href={`tel:${contact.phone}`} className="btn-primary px-4 py-2">
              <Phone className="h-3.5 w-3.5" />
              {t('call')} {contact.phone}
            </a>
            {contact.verifiedAt && (
              <span className="text-xs text-dusk">
                {t('verifiedOn')} {new Date(contact.verifiedAt).toLocaleDateString(locale)}
              </span>
            )}
          </div>
          <a
            href={contact.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex min-h-[40px] items-center gap-1 text-sm font-medium text-blue-700 underline-offset-2 hover:underline"
          >
            {t('source')}
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      ))}
    </div>
  );
}
