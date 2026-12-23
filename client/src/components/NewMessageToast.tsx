import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareText, MessagesSquare, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../i18n/translations';

type Kind = 'staff' | 'user' | 'group';

const COPY: Record<Kind, { title: TranslationKey; open: TranslationKey }> = {
  staff: { title: 'newMessageStaffTitle', open: 'newMessageStaffOpen' },
  user: { title: 'newMessageUserTitle', open: 'newMessageUserOpen' },
  group: { title: 'groupReplyTitle', open: 'groupReplyOpen' }
};

/**
 * Small note at the bottom of the screen when something new arrives: a counselling message, or a
 * reply to your post in a peer group. Says only that it arrived, never what it says.
 */
export function NewMessageToast({ kind, groupSlug, onClose }: { kind: Kind; groupSlug?: string | null; onClose: () => void }) {
  const { t } = useLanguage();
  const Icon = kind === 'group' ? MessagesSquare : MessageSquareText;
  const to = kind === 'group' ? `/community/${groupSlug ?? ''}` : kind === 'staff' ? '/dashboard' : '/counselling';

  useEffect(() => {
    const timer = window.setTimeout(onClose, 15_000);
    return () => window.clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-3 z-[55] mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-blue-200 bg-white p-3 shadow-xl shadow-blue-900/15 animate-fade-up sm:inset-x-auto sm:right-4 sm:bottom-4"
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${kind === 'group' ? 'bg-rose-600' : 'bg-blue-600'}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-navy-900">{t(COPY[kind].title)}</p>
        <Link to={to} onClick={onClose} className="text-sm font-semibold text-blue-700 underline-offset-2 hover:underline focus-ring">
          {t(COPY[kind].open)}
        </Link>
      </div>
      <button
        type="button"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-navy-500 transition hover:bg-blue-50 focus-ring"
        onClick={onClose}
        aria-label={t('close')}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
