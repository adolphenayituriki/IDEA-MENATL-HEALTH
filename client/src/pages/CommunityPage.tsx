import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Clock,
  CheckCheck,
  CornerUpLeft,
  EyeOff,
  Flag,
  Heart,
  HeartHandshake,
  LifeBuoy,
  MessageSquare,
  MessagesSquare,
  Mic,
  MoreVertical,
  Pencil,
  Pin,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  UserPlus,
  UserRound,
  X
} from 'lucide-react';
import { api, getApiError, getApiErrorCode } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import type { Community, CommunityPost, CrisisContact, GroupMe, ReportReason, RiskLevel } from '../types';
import type { TranslationKey } from '../i18n/translations';
import { Alert, EmptyState, LoadingCards, LoadingScreen, Modal, PageHeader } from '../components/ui';
import { GroupAvatar } from '../components/GroupAvatar';
import { SupportCard } from '../components/community/SupportCard';
import { NicknameAvatar } from '../components/community/NicknameAvatar';
import { nameColor } from '../components/community/nicknameColors';
import { GroupNameModal } from '../components/community/GroupNameModal';
import { useDictation } from '../hooks/useSpeech';

/** Full class strings (not built dynamically) so Tailwind keeps them in the CSS. */
const accents = {
  blue: {
    bar: 'bg-blue-600',
    hover: 'hover:border-blue-300 hover:bg-blue-50/40',
    text: 'text-blue-700',
    chip: 'border-blue-100 bg-blue-50 text-blue-700'
  },
  green: {
    bar: 'bg-green-500',
    hover: 'hover:border-green-300 hover:bg-green-50/40',
    text: 'text-green-800',
    chip: 'border-green-100 bg-green-50 text-green-800'
  },
  gold: {
    bar: 'bg-gold-500',
    hover: 'hover:border-gold-300 hover:bg-gold-50/40',
    text: 'text-gold-900',
    chip: 'border-gold-200 bg-gold-50 text-gold-900'
  },
  rose: {
    bar: 'bg-rose-500',
    hover: 'hover:border-rose-300 hover:bg-rose-50/40',
    text: 'text-rose-700',
    chip: 'border-rose-100 bg-rose-50 text-rose-700'
  },
  violet: {
    bar: 'bg-violet-600',
    hover: 'hover:border-violet-300 hover:bg-violet-50/40',
    text: 'text-violet-700',
    chip: 'border-violet-100 bg-violet-50 text-violet-700'
  },
  navy: {
    bar: 'bg-navy-600',
    hover: 'hover:border-navy-300 hover:bg-navy-50/40',
    text: 'text-navy-700',
    chip: 'border-navy-100 bg-navy-50 text-navy-700'
  }
} as const;

type Accent = keyof typeof accents;

const communityAccents: Record<string, Accent> = {
  'school-and-exams': 'blue',
  'grief-and-loss': 'rose',
  'relationships-and-family': 'gold',
  'hope-and-recovery': 'green',
  'anxiety-and-panic': 'navy',
  'depression-and-low-mood': 'blue',
  'ptsd-support': 'navy',
  'trauma-and-healing': 'rose',
  'burnout-and-work-stress': 'gold',
  'stress-and-overwhelm': 'green',
  'gender-based-violence': 'violet'
};

const reportReasons: Array<{ value: ReportReason; label: TranslationKey }> = [
  { value: 'unsafe_advice', label: 'reportUnsafe' },
  { value: 'harassment', label: 'reportHarassment' },
  { value: 'personal_info', label: 'reportPersonal' },
  { value: 'spam', label: 'reportSpam' },
  { value: 'other', label: 'reportOther' }
];

const MAX_LENGTH = 3000;
const rulesKey = (slug: string) => `urumuri.rulesAccepted.${slug}`;

function useRelativeTime() {
  const { t, locale } = useLanguage();
  return useCallback(
    (dateString?: string | null) => {
      if (!dateString) return '';
      const diffMinutes = Math.round((Date.now() - new Date(dateString).getTime()) / 60000);
      if (diffMinutes < 1) return t('justNow');
      const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
      if (diffMinutes < 60) return format.format(-diffMinutes, 'minute');
      if (diffMinutes < 1440) return format.format(-Math.round(diffMinutes / 60), 'hour');
      if (diffMinutes < 10080) return format.format(-Math.round(diffMinutes / 1440), 'day');
      return new Date(dateString).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
    },
    [locale, t]
  );
}

function RulesList({ community }: { community: Community }) {
  const { language } = useLanguage();
  return (
    <ol className="space-y-2.5 text-sm leading-relaxed text-ink">
      {community.rules.map((rule, index) => (
        <li key={rule.en} className="flex gap-2.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
            {index + 1}
          </span>
          <span>{rule[language]}</span>
        </li>
      ))}
    </ol>
  );
}

/** One slim line instead of three big cards: what the groups are, and where to go in an emergency. */
function SafetyStrip() {
  const { t } = useLanguage();
  return (
    <div className="mb-5 flex gap-2 overflow-x-auto pb-1 text-xs font-semibold [scrollbar-width:none] sm:flex-wrap">
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-blue-800">
        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
        {t('stripAnonymous')}
      </span>
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-green-50 px-3 py-1.5 text-green-900">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        {t('stripModerated')}
      </span>
      <Link to="/crisis" className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1.5 text-rose-800 hover:bg-rose-100 focus-ring">
        <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
        {t('stripEmergency')}
        <ArrowRight className="h-3 w-3" aria-hidden="true" />
      </Link>
    </div>
  );
}

export function CommunityPage() {
  const { t, language } = useLanguage();
  const relativeTime = useRelativeTime();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  // Your groups first: pinned ones, then where something new is waiting, then the most recent.
  const mine = useMemo(
    () =>
      communities
        .filter((community) => community.membership)
        .sort(
          (first, second) =>
            Number(second.membership!.pinned) - Number(first.membership!.pinned) ||
            second.membership!.newCount - first.membership!.newCount ||
            new Date(second.lastPostAt || 0).getTime() - new Date(first.lastPostAt || 0).getTime()
        ),
    [communities]
  );

  const visibleCommunities = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return communities;
    return communities.filter((community) =>
      [community.name.en, community.name.rw, community.description.en, community.description.rw].some((value) =>
        value.toLowerCase().includes(needle)
      )
    );
  }, [communities, query]);

  useEffect(() => {
    api.communities
      .list()
      .then(setCommunities)
      .catch(() => setError('failed'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader eyebrow={t('navCommunity')} title={t('communityTitle')} subtitle={t('communitySubtitle')} />
      <SafetyStrip />

      {loading ? (
        <LoadingCards label={t('loading')} />
      ) : error ? (
        <Alert tone="danger">{t('errorGeneric')}</Alert>
      ) : (
        <>
          {mine.length > 0 && (
            <section aria-labelledby="my-groups" className="mb-6">
              <h2 id="my-groups" className="mb-2.5 font-display text-lg text-navy-900 sm:text-xl">{t('myGroups')}</h2>
              <ul className="-mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin] lg:grid lg:grid-cols-3 lg:overflow-visible">
                {mine.map((community) => {
                  const member = community.membership!;
                  return (
                    <li key={community.id} className="w-[78%] shrink-0 snap-start sm:w-[46%] lg:w-auto">
                      <Link
                        to={`/community/${community.slug}`}
                        className={`flex h-full items-center gap-3 rounded-2xl border p-3 transition hover:-translate-y-0.5 hover:shadow-card focus-ring ${
                          member.pinned ? 'border-gold-200 bg-gold-50/70' : 'border-blue-100 bg-white'
                        }`}
                      >
                        <GroupAvatar slug={community.slug} className="h-12 w-12 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1">
                            {member.pinned && <Pin className="h-3.5 w-3.5 shrink-0 text-gold-800" aria-label={t('pinnedGroup')} />}
                            <span className="truncate font-semibold text-navy-900">{community.name[language]}</span>
                          </span>
                          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-navy-700">
                            <NicknameAvatar alias={member.alias} size="sm" />
                            <span className="truncate">{t('youAreName').replace('{name}', member.alias)}</span>
                          </span>
                        </span>
                        {member.newCount > 0 && (
                          <span className="shrink-0 rounded-full bg-blue-700 px-2 py-0.5 text-xs font-bold tabular-nums text-white">
                            {t('newCount').replace('{count}', String(member.newCount))}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-lg text-navy-900 sm:text-xl">
              {mine.length > 0 ? t('allGroups') : t('chooseGroup')}{' '}
              <span className="text-base font-normal text-dusk">({communities.length})</span>
            </h2>
            <label className="relative block sm:w-72">
              <span className="sr-only">{t('findGroup')}</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-dusk" aria-hidden="true" />
              <input
                type="search"
                className="input pl-9"
                placeholder={t('findGroup')}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>

          {visibleCommunities.length === 0 ? (
            <EmptyState title={t('noGroupMatch')} text={t('noGroupMatchText')} />
          ) : (
            <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleCommunities.map((community) => {
                const accent = accents[communityAccents[community.slug] ?? 'blue'];
                const count = community.postCount;
                return (
                  <li key={community.id}>
                    <Link
                      to={`/community/${community.slug}`}
                      className={`panel group relative flex h-full items-start gap-3 overflow-hidden p-3 pl-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card focus-ring sm:p-4 sm:pl-5 ${accent.hover}`}
                    >
                      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${accent.bar}`} />
                      <GroupAvatar
                        slug={community.slug}
                        className="h-12 w-12 shrink-0 origin-bottom transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110 sm:h-14 sm:w-14"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className="font-display text-base leading-snug text-navy-900 sm:text-lg">{community.name[language]}</span>
                          {community.membership && (
                            <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                              <Check className="h-3 w-3" aria-hidden="true" />
                              {t('joinedBadge')}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-sm leading-relaxed text-dusk">{community.description[language]}</span>
                        <span className={`mt-1.5 flex flex-wrap items-center gap-x-2 text-xs font-semibold ${accent.text}`}>
                          {count > 0 ? (
                            <>
                              <span className="inline-flex items-center gap-1">
                                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                                {count} {count === 1 ? t('postSingular') : t('posts')}
                              </span>
                              {community.lastPostAt && (
                                <span className="font-medium text-dusk">· {t('groupActive').replace('{time}', relativeTime(community.lastPostAt))}</span>
                              )}
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-dusk">
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              {t('groupQuiet')}
                            </span>
                          )}
                          {/* A clear "open" cue, so people know the whole card opens the group. */}
                          <span
                            aria-hidden="true"
                            className={`ml-auto inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-colors duration-300 group-hover:border-transparent group-hover:bg-blue-600 group-hover:text-white ${accent.chip}`}
                          >
                            {t('open')}
                            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
                          </span>
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

type SortMode = 'newest' | 'supported';
type FeedFilter = 'all' | 'unanswered' | 'mine';
const SORT_KEY = 'urumuri.groupSort';
const LIVE_EVERY_MS = 4000;
const filterKey = (slug: string) => `urumuri.groupFilter.${slug}`;
const readFilter = (slug: string): FeedFilter => {
  const saved = sessionStorage.getItem(filterKey(slug));
  return saved === 'unanswered' || saved === 'mine' ? saved : 'all';
};
const REPLIES_SHOWN = 2;

interface Thread {
  root: CommunityPost;
  replies: CommunityPost[];
}

/**
 * Groups posts into conversations: each reply sits under the first post of its chain, in the order
 * it was written. A reply whose original is gone (deleted or hidden) starts its own thread.
 */
function buildThreads(posts: CommunityPost[], byId: Map<string, CommunityPost>, sort: SortMode): Thread[] {
  const rootOf = (post: CommunityPost) => {
    let current = post;
    for (let depth = 0; depth < 25 && current.replyToId; depth += 1) {
      const parent = byId.get(current.replyToId);
      if (!parent) break;
      current = parent;
    }
    return current;
  };
  const threads = new Map<string, Thread>();
  for (const post of posts) {
    const root = rootOf(post);
    if (!threads.has(root.id)) threads.set(root.id, { root, replies: [] });
    if (root.id !== post.id) threads.get(root.id)!.replies.push(post);
  }
  const time = (post: CommunityPost) => new Date(post.createdAt || 0).getTime();
  const list = [...threads.values()];
  for (const thread of list) thread.replies.sort((first, second) => time(first) - time(second));
  const support = (thread: Thread) => thread.root.reactions + thread.replies.reduce((sum, reply) => sum + reply.reactions, 0);
  const latest = (thread: Thread) => Math.max(time(thread.root), ...thread.replies.map(time));
  return list.sort(
    (first, second) =>
      Number(second.root.pinned) - Number(first.root.pinned) ||
      (sort === 'supported' ? support(second) - support(first) : 0) ||
      latest(second) - latest(first)
  );
}

const HIDDEN_REASON_KEYS: Record<string, TranslationKey> = {
  encourages_self_harm: 'hiddenEncouragesSelfHarm',
  harassment: 'hiddenHarassment',
  hate: 'hiddenHate',
  unsafe_advice: 'hiddenUnsafeAdvice',
  sexual: 'hiddenSexual',
  personal_info: 'hiddenPersonalInfo',
  spam: 'hiddenSpam'
};
const hiddenReasonKey = (reason: string | null | undefined): TranslationKey => HIDDEN_REASON_KEYS[reason ?? ''] ?? 'hiddenOther';

function PostCard({
  post,
  parent,
  showQuote,
  compact = false,
  isNew = false,
  onReact,
  onReply,
  onReport,
  onKindWord,
  onModerate,
  onEdit,
  onDelete
}: {
  post: CommunityPost;
  parent: CommunityPost | undefined;
  /** Show what this post answers: for replies to a reply, or when the original is gone. */
  showQuote: boolean;
  compact?: boolean;
  /** Written since this person's last visit. */
  isNew?: boolean;
  onReact: (post: CommunityPost) => void;
  onReply: (post: CommunityPost) => void;
  onReport: (post: CommunityPost) => void;
  /** For someone else's post nobody has answered yet: one tap starts a kind reply. */
  onKindWord?: (post: CommunityPost, text: string) => void;
  /** Counsellors: approve a held or hidden post, or keep it hidden. */
  onModerate?: (post: CommunityPost, status: 'published' | 'removed') => void;
  /** Your own messages: change or delete them from the ⋮ menu. */
  onEdit?: (post: CommunityPost) => void;
  onDelete?: (post: CommunityPost) => void;
}) {
  const { t, locale } = useLanguage();
  const relativeTime = useRelativeTime();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  // The ⋮ menu closes on a tap outside it or on Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent | TouchEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);
  const pending = post.status === 'pending';
  const hidden = post.status === 'removed';
  const staffAuthor = post.authorRole === 'counsellor' || post.authorRole === 'team';
  const quiet = pending || hidden;

  // WhatsApp-style chat: others on the left with a coloured circle and their name in colour;
  // your own messages on the right in green. The time sits at the bottom right of each bubble.
  const mine = post.isMine && !staffAuthor;
  const bubbleTone = hidden
    ? 'border border-dashed border-navy-200 bg-navy-50'
    : pending
      ? 'border border-amber-200 bg-amber-50'
      : mine
        ? 'border border-green-200 bg-green-100'
        : staffAuthor
          ? 'border border-green-200 bg-white'
          : 'border border-blue-100/70 bg-white';
  const clock = post.createdAt ? new Date(post.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <div className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
      {!mine &&
        (staffAuthor ? (
          <span aria-hidden="true" className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-800 text-white sm:h-9 sm:w-9">
            <ShieldCheck className="h-4 w-4" />
          </span>
        ) : (
          <span className="mb-0.5">
            <NicknameAvatar alias={post.alias} size="md" solid />
          </span>
        ))}

      <div className={`flex min-w-0 max-w-[85%] flex-col sm:max-w-[75%] ${mine ? 'items-end' : 'items-start'}`}>
        <article
          id={`post-${post.id}`}
          className={`group/post relative min-w-[6.5rem] max-w-full rounded-2xl px-2.5 pb-1 pt-1.5 shadow-sm ${mine ? 'rounded-br-md' : 'rounded-bl-md'} ${bubbleTone}`}
        >
          {showQuote && (
            <a
              href={parent ? `#post-${parent.id}` : undefined}
              className={`mb-1 block rounded-lg border-l-4 px-2 py-0.5 text-xs leading-snug ${
                mine ? 'border-green-600 bg-green-200/60' : 'border-blue-500 bg-blue-50'
              }`}
            >
              {parent ? (
                <>
                  <span className={`block font-bold ${parent.isMine ? 'text-green-800' : nameColor(parent.alias)}`}>
                    {parent.isMine ? t('youBadge') : parent.alias}
                  </span>
                  <span className="line-clamp-1 break-words text-navy-700">{parent.content}</span>
                </>
              ) : (
                <span className="italic text-navy-700">{t('originalUnavailable')}</span>
              )}
            </a>
          )}

          <p className={`whitespace-pre-wrap break-words leading-relaxed text-navy-900 [overflow-wrap:anywhere] ${compact ? 'text-sm' : 'text-[15px]'}`}>
            {!mine && (
              <>
                <span className={`font-bold ${staffAuthor ? 'text-green-800' : nameColor(post.alias)}`}>{post.alias}</span>
                {staffAuthor && (
                  <span className="ml-1 inline-flex translate-y-[-1px] items-center rounded-full bg-green-100 px-1.5 py-px align-middle text-[10px] font-bold uppercase tracking-wide text-green-900">
                    {post.authorRole === 'team' ? t('teamBadge') : t('counsellorBadge')}
                  </span>
                )}
                <span className={`font-bold ${staffAuthor ? 'text-green-800' : nameColor(post.alias)}`}>:</span>{' '}
              </>
            )}
            {post.content}
          </p>

          {post.onlyYou && (
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-green-900">
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              {t('onlyYouReply')}
            </p>
          )}

          {hidden && !onModerate && (
            <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-navy-700">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {t('hiddenOwnNote')} <span className="font-semibold">{t(hiddenReasonKey(post.hiddenReason))}</span>
              </span>
            </p>
          )}
          {pending && !onModerate && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-amber-900">
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              {t('pendingReviewText')}
            </p>
          )}

          {onModerate && quiet && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-lg bg-white/90 p-2 ring-1 ring-navy-100">
              <span className="text-xs font-semibold text-navy-800">
                {hidden ? `${t('hiddenBySafety')}: ${t(hiddenReasonKey(post.hiddenReason))}` : t('pendingReviewBadge')}
              </span>
              <span className="ml-auto flex gap-1.5">
                <button
                  type="button"
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-green-700 px-3 text-xs font-semibold text-white hover:bg-green-800 focus-ring"
                  onClick={() => onModerate(post, 'published')}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('moderateApprove')}
                </button>
                {!hidden && (
                  <button
                    type="button"
                    className="inline-flex min-h-[34px] items-center rounded-full border border-navy-200 bg-white px-3 text-xs font-semibold text-navy-800 hover:bg-navy-50 focus-ring"
                    onClick={() => onModerate(post, 'removed')}
                  >
                    {t('moderateKeepHidden')}
                  </button>
                )}
              </span>
            </div>
          )}

          {/* Bottom line of the bubble: support, reply, report, then the time, like a chat app. */}
          <div className="-mr-1 flex items-center justify-end gap-0">
            {isNew && <span className="mr-auto rounded-full bg-blue-700 px-1.5 py-px text-[10px] font-bold uppercase text-white">{t('newBadge')}</span>}
            {post.pinned && (
              <span className="mr-auto inline-flex items-center gap-0.5 rounded-full bg-gold-100 px-1.5 py-px text-[10px] font-bold uppercase text-gold-900">
                <Pin className="h-2.5 w-2.5" aria-hidden="true" />
                {t('pinnedBadge')}
              </span>
            )}
            {pending && (
              <span className="mr-auto inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-px text-[10px] font-bold uppercase text-amber-900">
                <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                {t('pendingReviewBadge')}
              </span>
            )}
            {!quiet && (
              <>
                <button
                  type="button"
                  className={`inline-flex h-7 items-center gap-1 rounded-full px-1.5 text-xs font-semibold transition focus-ring ${
                    post.reactedByMe ? 'text-rose-600' : 'text-dusk hover:bg-rose-50 hover:text-rose-600'
                  }`}
                  onClick={() => onReact(post)}
                  aria-pressed={post.reactedByMe}
                  aria-label={t('supportAction')}
                  title={t('supportAction')}
                >
                  <Heart className="h-3.5 w-3.5" fill={post.reactedByMe ? 'currentColor' : 'none'} aria-hidden="true" />
                  {post.reactions > 0 && <span className="tabular-nums">{post.reactions}</span>}
                </button>
                <button
                  type="button"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-dusk transition hover:bg-blue-50 hover:text-blue-700 focus-ring"
                  onClick={() => onReply(post)}
                  aria-label={t('reply')}
                  title={t('reply')}
                >
                  <CornerUpLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {!post.isMine && (
                  <button
                    type="button"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-dusk transition hover:bg-clay-50 hover:text-clay-700 focus-ring"
                    onClick={() => onReport(post)}
                    aria-label={t('reportPost')}
                    title={t('reportPost')}
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </>
            )}
            {post.isMine && (onEdit || onDelete) && (
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-dusk transition hover:bg-black/5 hover:text-navy-900 focus-ring"
                  onClick={() => setMenuOpen((open) => !open)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label={t('messageOptions')}
                  title={t('messageOptions')}
                >
                  <MoreVertical className="h-4 w-4" aria-hidden="true" />
                </button>
                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute bottom-full right-0 z-20 mb-1 w-40 overflow-hidden rounded-xl border border-blue-100 bg-white py-1 shadow-lg animate-fade-up"
                  >
                    {onEdit && !hidden && (
                      <button
                        type="button"
                        role="menuitem"
                        className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium text-navy-900 hover:bg-blue-50 focus:bg-blue-50 focus:outline-none"
                        onClick={() => {
                          setMenuOpen(false);
                          onEdit(post);
                        }}
                      >
                        <Pencil className="h-4 w-4 text-blue-700" aria-hidden="true" />
                        {t('editMessage')}
                      </button>
                    )}
                    {onDelete && (
                      <button
                        type="button"
                        role="menuitem"
                        className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-medium text-rose-700 hover:bg-rose-50 focus:bg-rose-50 focus:outline-none"
                        onClick={() => {
                          setMenuOpen(false);
                          onDelete(post);
                        }}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        {t('deleteMessage')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {post.editedAt && <span className="ml-1 text-[10px] italic text-dusk">{t('editedLabel')}</span>}
            <time className="ml-1 pr-1 text-[11px] tabular-nums text-dusk" dateTime={post.createdAt} title={relativeTime(post.createdAt)}>
              {clock}
            </time>
            {mine && !quiet && <CheckCheck className="h-3.5 w-3.5 text-blue-600" aria-label={t('postPublished')} />}
          </div>
        </article>

        {onKindWord && !quiet && !post.isMine && !staffAuthor && (
          <div className="mt-1 flex max-w-full gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
            {(['kindWord1', 'kindWord2', 'kindWord3'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onKindWord(post, t(key))}
                className="shrink-0 rounded-full border border-rose-100 bg-white px-2.5 py-1 text-xs font-medium text-navy-800 shadow-sm transition hover:border-rose-200 hover:bg-rose-50 focus-ring"
                title={t('kindWordsLabel')}
              >
                {t(key)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function CommunityDetailPage() {
  const { slug = '' } = useParams();
  const { t, language, locale } = useLanguage();
  const { openCrisis } = useOutletContext<{ openCrisis: () => void }>();
  const { user } = useAuth();
  // Counsellors and the admin reply by name, and see held or hidden posts to review them here.
  const isStaff = user?.role === 'counsellor' || user?.role === 'admin';
  const [community, setCommunity] = useState<Community | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ tone: 'info' | 'warning'; text: string } | null>(null);
  const [support, setSupport] = useState<{ held: boolean; level: RiskLevel } | null>(null);
  const [contacts, setContacts] = useState<CrisisContact[]>([]);
  const [replyTo, setReplyTo] = useState<CommunityPost | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(() => localStorage.getItem(rulesKey(slug)) === 'true');
  const [reportTarget, setReportTarget] = useState<CommunityPost | null>(null);
  // Your own messages: the one being changed in the write bar, and the one waiting for a delete confirm.
  const [editing, setEditing] = useState<CommunityPost | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CommunityPost | null>(null);
  const [deleting, setDeleting] = useState(false);
  // Messages you deleted here: a live check already on its way must not bring them back.
  const deletedIds = useRef(new Set<string>());
  const [deleteError, setDeleteError] = useState('');
  const [reportReason, setReportReason] = useState<ReportReason>('unsafe_advice');
  const [reporting, setReporting] = useState(false);
  const [composerFocused, setComposerFocused] = useState(false);
  // The chosen order is kept for next time; the filter is kept per group while the app is open.
  const [sort, setSortState] = useState<SortMode>(() => (localStorage.getItem(SORT_KEY) === 'supported' ? 'supported' : 'newest'));
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [me, setMe] = useState<GroupMe | null>(null);
  const [nameOpen, setNameOpen] = useState(false);
  const [filter, setFilterState] = useState<FeedFilter>(() => readFilter(slug));
  const [pinning, setPinning] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);

  // Live: while the group is open, new messages, support and replies appear without refreshing.
  // Checks every few seconds while the tab is visible, and at once when the person comes back to it.
  const [liveNew, setLiveNew] = useState(0);
  const postsRef = useRef<CommunityPost[]>([]);
  const sortRef = useRef<SortMode>(sort);
  useEffect(() => {
    postsRef.current = posts;
    sortRef.current = sort;
  }, [posts, sort]);
  const ready = Boolean(community);
  const nearLatest = (box: HTMLDivElement) =>
    sortRef.current === 'newest' ? box.scrollHeight - box.scrollTop - box.clientHeight < 140 : box.scrollTop < 140;
  const jumpToLatest = () => {
    const box = feedRef.current;
    if (box) box.scrollTo({ top: sortRef.current === 'newest' ? box.scrollHeight : 0, behavior: 'smooth' });
    setLiveNew(0);
  };
  useEffect(() => {
    if (!ready) return;
    let stopped = false;
    let busy = false;
    const check = async () => {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const data = await api.communities.posts(slug, isStaff ? 'all' : undefined);
        if (stopped) return;
        const known = new Set(postsRef.current.map((post) => post.id));
        const arrived = data.posts.filter((post) => !known.has(post.id) && !post.isMine).length;
        const box = feedRef.current;
        const follow = box
          ? sortRef.current === 'newest'
            ? box.scrollHeight - box.scrollTop - box.clientHeight < 140
            : box.scrollTop < 140
          : true;
        setPosts(data.posts.filter((post) => !deletedIds.current.has(post.id)));
        if (arrived > 0) {
          // Reading the latest: follow the new messages. Reading older ones: offer a button instead.
          if (follow) {
            window.requestAnimationFrame(() => {
              const current = feedRef.current;
              if (current) current.scrollTo({ top: sortRef.current === 'newest' ? current.scrollHeight : 0, behavior: 'smooth' });
            });
          } else {
            setLiveNew((count) => count + arrived);
          }
        }
      } catch {
        // Keep what is on screen; the next check tries again.
      } finally {
        busy = false;
      }
    };
    const timer = window.setInterval(() => void check(), LIVE_EVERY_MS);
    const onVisible = () => {
      if (!document.hidden) void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ready, slug, isStaff]);

  // Voice typing: what is heard is added after whatever was already typed, as it is spoken.
  const typedBeforeDictation = useRef('');
  const dictation = useDictation(locale, (heard) => {
    const before = typedBeforeDictation.current;
    setContent(`${before}${before && heard ? ' ' : ''}${heard}`.slice(0, MAX_LENGTH));
  });
  const toggleDictation = () => {
    if (dictation.listening) {
      dictation.stop();
      return;
    }
    typedBeforeDictation.current = content.trim();
    dictation.start();
    composerRef.current?.focus();
  };
  const { failed: dictationFailed, clearFailed: clearDictationFailed } = dictation;
  useEffect(() => {
    if (dictationFailed) {
      setError(t('voiceError'));
      clearDictationFailed();
    }
  }, [dictationFailed, clearDictationFailed, t]);

  // "Newest" reads like a chat app: oldest at the top, the latest just above the write bar, and the
  // window opens at the latest. "Most support" starts at the top, where the most supported are.
  const scrollFeedToLatest = () => {
    const box = feedRef.current;
    if (box) box.scrollTo({ top: sort === 'newest' ? box.scrollHeight : 0, behavior: 'smooth' });
  };
  useEffect(() => {
    const box = feedRef.current;
    if (box) box.scrollTop = sort === 'newest' ? box.scrollHeight : 0;
  }, [sort, filter, loading, slug]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.communities.posts(slug, isStaff ? 'all' : undefined);
      setCommunity(data.community);
      setPosts(data.posts);
      setMe(data.me);
      setError('');
    } catch (loadError) {
      // Shown with the generic text when empty, so changing language does not reload the group.
      setError(getApiError(loadError, ''));
    } finally {
      setLoading(false);
    }
  }, [slug, isStaff]);

  useEffect(() => {
    void load();
    setRulesAccepted(localStorage.getItem(rulesKey(slug)) === 'true');
    setFilterState(readFilter(slug));
  }, [load, slug]);

  const setSort = (mode: SortMode) => {
    setSortState(mode);
    localStorage.setItem(SORT_KEY, mode);
  };
  const setFilter = (mode: FeedFilter) => {
    setFilterState(mode);
    sessionStorage.setItem(filterKey(slug), mode);
  };

  // A "your post is visible" note is good to see, not to keep: it goes after a few seconds.
  useEffect(() => {
    if (notice?.tone !== 'info') return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const postsById = useMemo(() => new Map(posts.map((post) => [post.id, post])), [posts]);
  const threads = useMemo(() => buildThreads(posts, postsById, sort), [posts, postsById, sort]);
  const threadTime = (thread: Thread) => Math.max(...[thread.root, ...thread.replies].map((post) => new Date(post.createdAt || 0).getTime()));
  const dayLabel = (time: number) => {
    const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const daysAgo = Math.round((startOfDay(new Date()) - startOfDay(new Date(time))) / 86_400_000);
    if (daysAgo <= 0) return t('dayToday');
    if (daysAgo === 1) return t('dayYesterday');
    return new Date(time).toLocaleDateString(locale, { weekday: daysAgo < 7 ? 'long' : undefined, day: 'numeric', month: 'short' });
  };
  const visibleCount = posts.filter((post) => post.status !== 'pending' && post.status !== 'removed' && !post.onlyYou && !post.privateReply).length;

  // What is new since the last visit (never your own posts), shown with a "New" badge.
  const lastVisit = me?.joined && me.lastVisitAt ? new Date(me.lastVisitAt).getTime() : null;
  const isNewPost = (post: CommunityPost) => lastVisit !== null && !post.isMine && new Date(post.createdAt || 0).getTime() > lastVisit;
  const newCount = posts.filter(isNewPost).length;

  // Filters: all talks, the ones nobody has answered yet (where a kind word helps most), and yours.
  const unanswered = (thread: Thread) =>
    !thread.root.isMine && thread.replies.length === 0 && thread.root.status !== 'pending' && thread.root.status !== 'removed';
  const minePosts = (thread: Thread) => thread.root.isMine || thread.replies.some((reply) => reply.isMine);
  const filterCounts: Record<FeedFilter, number> = {
    all: threads.length,
    unanswered: threads.filter(unanswered).length,
    mine: threads.filter(minePosts).length
  };
  const shownThreads = filter === 'unanswered' ? threads.filter(unanswered) : filter === 'mine' ? threads.filter(minePosts) : threads;
  const displayThreads = sort === 'newest' ? [...shownThreads].reverse() : shownThreads;

  // Your story here: what you wrote, how many answered you, and the support you received.
  const myPosts = posts.filter((post) => post.isMine);
  const myIds = new Set(myPosts.map((post) => post.id));
  const stats = {
    posts: myPosts.length,
    replies: posts.filter((post) => !post.isMine && post.replyToId && myIds.has(post.replyToId)).length,
    support: myPosts.reduce((sum, post) => sum + post.reactions, 0)
  };

  const togglePin = async () => {
    if (!me?.joined) {
      setNameOpen(true);
      return;
    }
    setPinning(true);
    try {
      setMe(await api.communities.setMembership(slug, { pinned: !me.pinned, language }));
    } catch {
      setError(t('errorGeneric'));
    } finally {
      setPinning(false);
    }
  };

  // A new name shows on your posts here at once (the server renamed them too).
  const nameSaved = (saved: GroupMe) => {
    const before = me?.alias;
    setMe((current) => ({ ...saved, lastVisitAt: current?.lastVisitAt ?? saved.lastVisitAt }));
    if (before && saved.alias && before !== saved.alias) {
      setPosts((current) => current.map((post) => (post.isMine && post.alias === before ? { ...post, alias: saved.alias! } : post)));
    }
  };
  const composerOpen = composerFocused || content.length > 0 || Boolean(replyTo);

  // Counsellors approve a held post (their private replies then show too), or keep it hidden.
  const moderate = async (post: CommunityPost, status: 'published' | 'removed') => {
    try {
      await api.communities.moderate(post.id, status);
      await load();
    } catch {
      setError(t('errorGeneric'));
    }
  };

  const acceptRules = (accepted: boolean) => {    setRulesAccepted(accepted);
    localStorage.setItem(rulesKey(slug), String(accepted));
  };

  const rootIdOf = (post: CommunityPost) => {
    let current = post;
    for (let depth = 0; depth < 25 && current.replyToId; depth += 1) {
      const parent = postsById.get(current.replyToId);
      if (!parent) break;
      current = parent;
    }
    return current.id;
  };

  const publish = async () => {
    if (dictation.listening) dictation.stop();
    if (!content.trim() || posting) return;
    if (!rulesAccepted) {
      setError(t('rulesFirst'));
      return;
    }
    setPosting(true);
    setError('');
    setNotice(null);
    setSupport(null);
    if (editing) {
      // Changing a message: same checks as a new one; the text stays if it is stopped.
      try {
        const result = await api.communities.editPost(editing.id, { content, language });
        setPosts((current) => current.map((post) => (post.id === result.post.id ? result.post : post)));
        setEditing(null);
        setContent('');
        if (result.status !== 'published') setSupport({ held: true, level: result.post.risk?.level ?? 'moderate' });
        else setNotice({ tone: 'info', text: t('messageEdited') });
      } catch (editError) {
        const code = getApiErrorCode(editError);
        if (code?.startsWith('post_blocked_')) {
          setError(`${t('postBlockedIntro')} ${t(hiddenReasonKey(code.slice('post_blocked_'.length)))}. ${t('postBlockedEdit')}`);
        } else {
          setError(getApiError(editError, t('errorGeneric')));
        }
      } finally {
        setPosting(false);
      }
      return;
    }
    try {
      const result = await api.communities.createPost(slug, { content, language, replyToId: replyTo?.id });
      // Keep the conversation open so the new reply is in view.
      if (replyTo) setExpanded((current) => new Set(current).add(rootIdOf(replyTo)));
      setContent('');
      setReplyTo(null);
      setContacts(result.crisisContacts || []);
      setPosts((current) => [result.post, ...current]);
      // A new message goes to the end of the chat; a reply stays where its conversation is.
      if (!replyTo) window.requestAnimationFrame(scrollFeedToLatest);
      // First post here, or the old temporary name ended: say which name the person has now.
      const firstName = result.me?.joined && result.me.alias !== me?.alias ? result.me.alias : null;
      if (result.me) setMe((current) => ({ ...result.me!, lastVisitAt: current?.lastVisitAt ?? result.me!.lastVisitAt }));
      const held = result.status !== 'published';
      const heavy = result.risk.level === 'high' || result.risk.level === 'crisis';
      // Someone who shared something heavy gets one warm card with ways to get help now,
      // not a row of warnings; everyone else gets a short "posted" note (and their new name here).
      if (held || heavy) setSupport({ held, level: result.risk.level });
      else setNotice({ tone: 'info', text: firstName ? t('joinedNotice').replace('{name}', firstName) : t('postPublished') });
      void api.research.track({ event: 'community_post', feature: 'community', language, riskLevel: result.risk.level });
    } catch (postError) {
      // The safety check stopped it: say why, kindly, and keep the text so it can be changed.
      const code = getApiErrorCode(postError);
      if (code?.startsWith('post_blocked_')) {
        setError(`${t('postBlockedIntro')} ${t(hiddenReasonKey(code.slice('post_blocked_'.length)))}. ${t('postBlockedEdit')}`);
      } else {
        setError(getApiError(postError, t('errorGeneric')));
      }
    } finally {
      setPosting(false);
    }
  };

  const react = async (post: CommunityPost) => {
    // Optimistic toggle, then trust the server's count.
    setPosts((current) =>
      current.map((item) =>
        item.id === post.id
          ? { ...item, reactedByMe: !item.reactedByMe, reactions: item.reactions + (item.reactedByMe ? -1 : 1) }
          : item
      )
    );
    try {
      const result = await api.communities.react(post.id);
      setPosts((current) =>
        current.map((item) => (item.id === post.id ? { ...item, reactions: result.reactions, reactedByMe: result.reacted } : item))
      );
    } catch {
      setPosts((current) => current.map((item) => (item.id === post.id ? post : item)));
      setError(t('errorGeneric'));
    }
  };

  const startEdit = (post: CommunityPost) => {
    setReplyTo(null);
    setEditing(post);
    setContent(post.content);
    window.requestAnimationFrame(() => {
      const box = composerRef.current;
      if (!box) return;
      box.focus({ preventScroll: true });
      box.setSelectionRange(post.content.length, post.content.length);
    });
  };

  const cancelEdit = () => {
    setEditing(null);
    setContent('');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await api.communities.deletePost(deleteTarget.id);
      deletedIds.current.add(deleteTarget.id);
      setPosts((current) => current.filter((post) => post.id !== deleteTarget.id));
      if (editing?.id === deleteTarget.id) cancelEdit();
      if (replyTo?.id === deleteTarget.id) setReplyTo(null);
      setDeleteTarget(null);
      setNotice({ tone: 'info', text: t('messageDeleted') });
    } catch (deleteError) {
      // Shown in the window, so the person sees why it did not work.
      setDeleteError(getApiError(deleteError, t('errorGeneric')));
    } finally {
      setDeleting(false);
    }
  };

  const startReply = (post: CommunityPost) => {
    setEditing(null);
    if (editing) setContent('');
    setReplyTo(post);
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    composerRef.current?.focus({ preventScroll: true });
  };

  // The kind words go into the reply box, so the person can add their own before sending.
  const startKindReply = (post: CommunityPost, text: string) => {
    setContent(`${text} `);
    startReply(post);
  };

  const applyStarter = (text: string) => {
    setContent(text);
    window.requestAnimationFrame(() => {
      const box = composerRef.current;
      if (!box) return;
      box.focus();
      box.setSelectionRange(text.length, text.length);
    });
  };

  const openReport = (target: CommunityPost) => {
    setReportReason('unsafe_advice');
    setReportTarget(target);
  };

  const submitReport = async () => {
    if (!reportTarget) return;
    setReporting(true);
    try {
      await api.communities.report(reportTarget.id, reportReason);
      setPosts((current) => current.filter((post) => post.id !== reportTarget.id));
      if (replyTo?.id === reportTarget.id) setReplyTo(null);
      setNotice({ tone: 'info', text: t('reported') });
      setReportTarget(null);
    } catch {
      setError(t('errorGeneric'));
    } finally {
      setReporting(false);
    }
  };

  if (loading && community?.slug !== slug) return <LoadingScreen label={t('loading')} />;

  if (!community) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <Alert tone="danger">{error || t('errorGeneric')}</Alert>
        <Link to="/community" className="btn-primary mt-4">
          <ArrowLeft className="h-4 w-4" />
          {t('backToGroups')}
        </Link>
      </div>
    );
  }

  const starters: TranslationKey[] = ['communityStarterWin', 'communityStarterFeeling', 'communityStarterAdvice'];

  return (
    <div>
      <Link to="/community" className="mb-3 inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-900">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('backToGroups')}
      </Link>

      <header className="panel-strong mb-4 p-3.5 sm:mb-5 sm:p-5">
        <div className="flex items-center gap-3 sm:gap-4">
          <GroupAvatar slug={community.slug} className="h-14 w-14 shrink-0 sm:h-20 sm:w-20" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl leading-tight text-navy-900 sm:text-3xl">{community.name[language]}</h1>
            <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-dusk">{community.description[language]}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-navy-700">
              <span className="inline-flex items-center gap-1"><EyeOff className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />{t('anonymous')}</span>
              <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />{t('moderated')}</span>
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                {visibleCount} {visibleCount === 1 ? t('postSingular') : t('posts')}
              </span>
              <button type="button" className="inline-flex items-center gap-1 font-semibold text-blue-700 underline-offset-2 hover:underline focus-ring lg:hidden" onClick={() => setRulesOpen(true)}>
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {t('communityRules')}
              </button>
            </div>
          </div>
        </div>

        {/* Your name here and the pin: the two things that make this group yours. Staff post by name. */}
        {me && (
          <div className="mt-3 flex items-center gap-2 border-t border-blue-50 pt-3">
            <button
              type="button"
              onClick={() => setNameOpen(true)}
              className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-xl border border-blue-100 bg-white px-2.5 text-left transition hover:border-blue-300 hover:bg-blue-50/60 focus-ring sm:flex-none"
            >
              {me.joined && me.alias ? (
                <>
                  <NicknameAvatar alias={me.alias} size="sm" />
                  <span className="min-w-0">
                    <span className="block text-[11px] leading-tight text-dusk">{t('yourNameHere')}</span>
                    <span className="block truncate text-sm font-semibold leading-tight text-navy-900">{me.alias}</span>
                  </span>
                  <Pencil className="ml-auto h-3.5 w-3.5 shrink-0 text-blue-700 sm:ml-2" aria-hidden="true" />
                  <span className="sr-only">{t('changeName')}</span>
                </>
              ) : (
                <>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white">
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight text-navy-900">{t('joinGroup')}</span>
                    <span className="block truncate text-[11px] leading-tight text-dusk">{t('joinGroupHint')}</span>
                  </span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void togglePin()}
              disabled={pinning}
              aria-pressed={me.pinned}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition focus-ring ${
                me.pinned ? 'border-gold-300 bg-gold-50 text-gold-900' : 'border-blue-100 bg-white text-navy-800 hover:border-gold-300 hover:bg-gold-50/60'
              }`}
              title={t('pinGroupHint')}
            >
              <Pin className="h-4 w-4" fill={me.pinned ? 'currentColor' : 'none'} aria-hidden="true" />
              {me.pinned ? t('pinnedGroup') : t('pinGroup')}
            </button>
          </div>
        )}
        {me?.joined && me.temporary && (
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-navy-700">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-800" aria-hidden="true" />
            <span>
              {t('tempNameNote').replace('{minutes}', String(me.idleMinutes ?? 35))}{' '}
              <Link to="/settings" className="font-semibold text-blue-700 underline underline-offset-2">{t('tempNameSave')}</Link>
            </span>
          </p>
        )}
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <main className="min-w-0 space-y-4">
          {support && (
            <SupportCard
              held={support.held}
              level={support.level}
              contacts={contacts}
              onCrisis={openCrisis}
              onClose={() => setSupport(null)}
            />
          )}

          {/* The conversation: one calm panel with its own top bar, day separators and threads. */}
          <section aria-labelledby="feed-title" className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-card">
            <div className="bg-blue-700 px-3 pb-2.5 pt-3 text-white sm:px-4">
              <div className="flex items-center justify-between gap-2">
                <h2 id="feed-title" className="flex min-w-0 items-center gap-2 font-display text-lg text-white">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15" aria-hidden="true">
                    <MessagesSquare className="h-4 w-4" />
                  </span>
                  <span className="truncate">{t('groupDiscussion')}</span>
                  {newCount > 0 && (
                    <span className="shrink-0 rounded-full bg-gold-400 px-2 py-0.5 font-sans text-[11px] font-bold text-navy-900">
                      {t('newCount').replace('{count}', String(newCount))}
                    </span>
                  )}
                </h2>
                {threads.length > 1 && (
                  <div className="flex shrink-0 rounded-full bg-white/15 p-0.5" role="group" aria-label={t('communitySortLabel')}>
                    {(
                      [
                        { mode: 'newest', label: 'sortNewest', icon: Clock },
                        { mode: 'supported', label: 'sortSupported', icon: Heart }
                      ] as const
                    ).map(({ mode, label, icon: Icon }) => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={sort === mode}
                        onClick={() => setSort(mode)}
                        aria-label={t(label)}
                        title={t(label)}
                        className={`inline-flex min-h-[32px] min-w-[32px] items-center justify-center gap-1 rounded-full px-2 text-xs font-semibold transition focus-ring sm:px-2.5 ${
                          sort === mode ? 'bg-white text-blue-800 shadow-sm' : 'text-white/85 hover:text-white'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">{t(label)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {threads.length > 0 && (
                <div className="mt-2 flex gap-1 overflow-x-auto [scrollbar-width:none]" role="tablist" aria-label={t('feedFilterLabel')}>
                  {(
                    [
                      { key: 'all', label: 'feedAll', icon: MessageSquare },
                      { key: 'unanswered', label: 'feedNeedsReply', icon: HeartHandshake },
                      { key: 'mine', label: 'feedMine', icon: UserRound }
                    ] as const
                  ).map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={filter === key}
                      onClick={() => setFilter(key)}
                      className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition focus-ring ${
                        filter === key ? 'bg-white text-blue-800' : 'text-white/85 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {t(label)}
                      <span
                        className={`min-w-[18px] rounded-full px-1 text-center text-[10px] tabular-nums ${
                          filter === key ? 'bg-blue-100 text-blue-800' : key === 'unanswered' && filterCounts[key] > 0 ? 'bg-gold-400 text-navy-900' : 'bg-white/15 text-white'
                        }`}
                      >
                        {filterCounts[key]}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Fixed-height chat window: the messages scroll inside it, not the whole page. */}
            <div className="relative">
            <div
              ref={feedRef}
              onScroll={(event) => {
                if (liveNew > 0 && nearLatest(event.currentTarget)) setLiveNew(0);
              }}
              tabIndex={0}
              aria-label={t('groupDiscussion')}
              className="h-[62dvh] min-h-[18rem] max-h-[42rem] overflow-y-auto overscroll-contain bg-[linear-gradient(180deg,#eef6fb,#f6f9f4)] px-2 py-3 outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-300 sm:px-4"
            >
              {threads.length === 0 ? (
                <div className="flex flex-col items-center px-4 py-10 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                    <MessageSquare className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <p className="mt-3 max-w-xs text-sm leading-relaxed text-dusk">{t('postsEmpty')}</p>
                  <button type="button" className="btn-primary mt-4" onClick={() => composerRef.current?.focus()}>
                    {t('publishPost')}
                  </button>
                </div>
              ) : shownThreads.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm leading-relaxed text-dusk">
                  {filter === 'unanswered' ? t('feedEmptyNeedsReply') : t('feedEmptyMine')}
                </p>
              ) : (
                <ul>
                  {displayThreads.map(({ root, replies }, index) => {
                    const open = expanded.has(root.id);
                    const shown = open ? replies : replies.slice(-REPLIES_SHOWN);
                    const hidden = replies.length - shown.length;
                    // In "Newest" order, a small day label starts each day: Today, Yesterday, 12 Dec.
                    const day = sort === 'newest' ? dayLabel(threadTime({ root, replies })) : null;
                    const previousDay = sort === 'newest' && index > 0 ? dayLabel(threadTime(displayThreads[index - 1])) : null;
                    return (
                      <li key={root.id}>
                        {day && day !== previousDay ? (
                          <div className="my-2 flex justify-center" aria-hidden="true">
                            <span className="rounded-lg bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-navy-700 shadow-sm">{day}</span>
                          </div>
                        ) : (
                          index > 0 && <div className="h-2.5" aria-hidden="true" />
                        )}
                        <PostCard
                          post={root}
                          parent={root.replyToId ? postsById.get(root.replyToId) : undefined}
                          showQuote={Boolean(root.replyToId)}
                          isNew={isNewPost(root)}
                          onReact={(target) => void react(target)}
                          onReply={startReply}
                          onReport={openReport}
                          onKindWord={replies.length === 0 ? startKindReply : undefined}
                          onModerate={isStaff ? (target, status) => void moderate(target, status) : undefined}
                          onEdit={startEdit}
                          onDelete={setDeleteTarget}
                        />
                        {replies.length > 0 && (
                          <div className="mt-1 space-y-1">
                            {hidden > 0 && (
                              <button
                                type="button"
                                className="ml-11 inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-white/80 px-3 text-xs font-semibold text-blue-700 shadow-sm hover:bg-white focus-ring"
                                onClick={() => setExpanded((current) => new Set(current).add(root.id))}
                              >
                                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                                {t('viewMoreReplies').replace('{count}', String(hidden))}
                              </button>
                            )}
                            {shown.map((reply) => (
                              <PostCard
                                key={reply.id}
                                post={reply}
                                compact
                                parent={reply.replyToId ? postsById.get(reply.replyToId) : undefined}
                                showQuote
                                isNew={isNewPost(reply)}
                                onReact={(target) => void react(target)}
                                onReply={startReply}
                                onReport={openReport}
                                onModerate={isStaff ? (target, status) => void moderate(target, status) : undefined}
                                onEdit={startEdit}
                                onDelete={setDeleteTarget}
                              />
                            ))}
                            {open && replies.length > REPLIES_SHOWN && (
                              <button
                                type="button"
                                className="ml-11 min-h-[32px] px-2 text-xs font-semibold text-dusk hover:text-navy-900 focus-ring"
                                onClick={() =>
                                  setExpanded((current) => {
                                    const next = new Set(current);
                                    next.delete(root.id);
                                    return next;
                                  })
                                }
                              >
                                {t('hideReplies')}
                              </button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {liveNew > 0 && (
              <button
                type="button"
                onClick={jumpToLatest}
                className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-blue-700 px-3.5 py-2 text-xs font-bold text-white shadow-lg transition hover:bg-blue-800 animate-fade-up focus-ring"
              >
                {sort === 'newest' ? <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />}
                {t('liveNewMessages').replace('{count}', String(liveNew))}
              </button>
            )}
            </div>

            {/* Write bar at the bottom of the chat window, as in WhatsApp and other chat apps. */}
            <form
              className="border-t border-blue-100 bg-white px-2.5 pb-2.5 pt-2 sm:px-3"
              onSubmit={(event) => {
                event.preventDefault();
                void publish();
              }}
            >
              {error && <p className="mb-2 text-sm font-medium text-rose-600" role="alert">{error}</p>}
              {notice && (
                <p
                  role="status"
                  className={`mb-2 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium animate-fade-up ${
                    notice.tone === 'info' ? 'bg-green-50 text-green-900' : 'bg-amber-50 text-amber-900'
                  }`}
                >
                  {notice.tone === 'info' ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  {notice.text}
                </p>
              )}

              {editing && (
                <div className="mb-2 flex items-start gap-2 rounded-xl border-l-4 border-gold-500 bg-gold-50 py-1.5 pl-2.5 pr-1">
                  <div className="min-w-0 flex-1 text-xs leading-relaxed">
                    <p className="flex items-center gap-1 font-bold text-gold-900">
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      {t('editingMessage')}
                    </p>
                    <p className="line-clamp-1 break-words text-navy-700">{editing.content}</p>
                  </div>
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gold-900 hover:bg-gold-100 focus-ring"
                    onClick={cancelEdit}
                    aria-label={t('cancelEdit')}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {!content && !replyTo && !editing && (
                <div className="mb-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label={t('communityStartersLabel')}>
                  {starters.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => applyStarter(t(key))}
                      className="shrink-0 rounded-full border border-blue-100 bg-blue-50/60 px-3 py-1 text-xs font-semibold text-navy-800 transition hover:border-blue-300 hover:bg-blue-50 focus-ring"
                    >
                      {t(key).replace(/[\s:…]+$/, '')}…
                    </button>
                  ))}
                </div>
              )}

              {replyTo && (
                <div className="mb-2 flex items-start gap-2 rounded-xl border-l-4 border-blue-500 bg-blue-50 py-1.5 pl-2.5 pr-1">
                  <div className="min-w-0 flex-1 text-xs leading-relaxed">
                    <p className={`font-bold ${replyTo.isMine ? 'text-green-800' : nameColor(replyTo.alias)}`}>
                      {t('replyTo')} {replyTo.isMine ? t('youBadge') : replyTo.alias}
                    </p>
                    <p className="line-clamp-1 break-words text-navy-700">{replyTo.content}</p>
                  </div>
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-blue-700 hover:bg-blue-100 focus-ring"
                    onClick={() => setReplyTo(null)}
                    aria-label={t('cancelReply')}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {!rulesAccepted && (
                <label className="mb-2 flex cursor-pointer items-start gap-2.5 rounded-lg bg-blue-50/70 p-2 text-xs leading-relaxed text-navy-800">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600"
                    checked={rulesAccepted}
                    onChange={(event) => acceptRules(event.target.checked)}
                  />
                  <span>
                    {t('rulesAgree')}{' '}
                    <button type="button" className="font-semibold text-blue-700 underline underline-offset-2" onClick={() => setRulesOpen(true)}>
                      {t('communityRules')}
                    </button>
                  </span>
                </label>
              )}

              <div className="flex items-end gap-2">
                {/* Who you post as: your group name (tap to change), or the counsellor badge. */}
                {isStaff ? (
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-800 text-white"
                    title={`${user?.role === 'admin' ? t('teamBadge') : t('counsellorBadge')}: ${t('postingAsStaff')}`}
                  >
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    <span className="sr-only">{user?.role === 'admin' ? t('teamBadge') : t('counsellorBadge')}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setNameOpen(true)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700 ring-2 ring-white transition hover:ring-blue-200 focus-ring"
                    aria-label={me?.joined && me.alias ? `${t('postingAsName').replace('{name}', me.alias)} · ${t('changeName')}` : t('joinGroup')}
                    title={me?.joined && me.alias ? t('postingAsName').replace('{name}', me.alias) : t('anonymous')}
                  >
                    {me?.joined && me.alias ? <NicknameAvatar alias={me.alias} size="md" solid /> : <EyeOff className="h-5 w-5" aria-hidden="true" />}
                  </button>
                )}

                <label htmlFor="community-post" className="sr-only">
                  {replyTo ? `${t('replyTo')} ${replyTo.alias}` : t('composerTitle')}
                </label>
                <textarea
                  ref={composerRef}
                  id="community-post"
                  className="max-h-40 min-h-[44px] flex-1 resize-none rounded-3xl border border-blue-100 bg-blue-50/40 px-4 py-2.5 text-[15px] leading-snug text-navy-900 transition placeholder:text-dusk focus:border-blue-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 [field-sizing:content]"
                  rows={composerOpen ? 2 : 1}
                  placeholder={dictation.listening ? t('voiceListening') : replyTo ? t('replyPlaceholder') : t('postPlaceholder')}
                  maxLength={MAX_LENGTH}
                  value={content}
                  onFocus={() => setComposerFocused(true)}
                  onBlur={() => setComposerFocused(false)}
                  onChange={(event) => {
                    // Typing takes over from voice, so the next words heard cannot overwrite it.
                    if (dictation.listening) dictation.stop();
                    setContent(event.target.value);
                  }}
                  onKeyDown={(event) => {
                    // Enter adds a new line; Ctrl/Cmd + Enter sends. Avoids sending half-written posts.
                    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                      event.preventDefault();
                      void publish();
                    }
                  }}
                  aria-describedby="community-post-hint"
                />
                {/* Like WhatsApp: an empty box shows the microphone; while listening, stop; with text, send. */}
                {dictation.supported && (dictation.listening || !content.trim()) ? (
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={toggleDictation}
                    aria-pressed={dictation.listening}
                    aria-label={dictation.listening ? t('voiceInputStop') : t('voiceInputStart')}
                    title={dictation.listening ? t('voiceInputStop') : t('voiceInputStart')}
                    className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-md transition focus-ring ${
                      dictation.listening ? 'bg-rose-600 hover:bg-rose-700' : 'bg-blue-700 hover:bg-blue-800'
                    }`}
                  >
                    {dictation.listening && (
                      <span className="absolute inset-0 rounded-full ring-4 ring-rose-300/70 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                    )}
                    {dictation.listening ? <Square className="h-4 w-4 fill-current" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white shadow-md transition hover:bg-blue-800 focus-ring disabled:bg-blue-200 disabled:shadow-none"
                    disabled={posting || !content.trim()}
                    aria-label={editing ? t('saveEdit') : replyTo ? t('reply') : t('publishPost')}
                    title={editing ? t('saveEdit') : replyTo ? t('reply') : t('publishPost')}
                  >
                    {posting ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : editing ? <Check className="h-5 w-5" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                  </button>
                )}
              </div>
              {dictation.listening && (
                <p className="mt-1.5 flex items-center gap-1.5 px-1 text-xs font-semibold text-rose-700" aria-live="polite">
                  <span className="h-2 w-2 rounded-full bg-rose-600 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                  {t('voiceListening')}
                </p>
              )}

              <div className={`mt-1.5 flex items-start justify-between gap-3 px-1 text-[11px] text-dusk ${composerOpen ? '' : 'sr-only'}`}>
                <p id="community-post-hint" className="leading-relaxed">
                  {t('communityDisclaimer')} <span className="hidden sm:inline">{t('sendHint')}</span>
                </p>
                <span className={`shrink-0 tabular-nums ${content.length > MAX_LENGTH - 200 ? 'font-semibold text-rose-600' : ''}`}>
                  {content.length}/{MAX_LENGTH}
                </span>
              </div>
            </form>
          </section>
        </main>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {me?.joined && me.alias && (
            <div className="panel hidden p-4 lg:block">
              <h2 className="mb-3 font-display text-lg text-navy-900">{t('youInGroup')}</h2>
              <div className="flex items-center gap-2.5">
                <NicknameAvatar alias={me.alias} />
                <span className="min-w-0 flex-1 truncate font-semibold text-navy-900">{me.alias}</span>
                <button type="button" className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 focus-ring" onClick={() => setNameOpen(true)}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('changeName')}
                </button>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                {(
                  [
                    { label: 'statYourPosts', value: stats.posts },
                    { label: 'statRepliesToYou', value: stats.replies },
                    { label: 'statSupport', value: stats.support }
                  ] as const
                ).map(({ label, value }) => (
                  <div key={label} className="rounded-xl bg-blue-50/70 px-1 py-2">
                    <dd className="font-display text-xl tabular-nums text-navy-900">{value}</dd>
                    <dt className="text-[11px] leading-tight text-navy-700">{t(label)}</dt>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <div className="panel hidden p-4 lg:block">
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg text-navy-900">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              {t('communityRules')}
            </h2>
            <RulesList community={community} />
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-rose-100 bg-rose-50/70 p-3">
            <LifeBuoy className="h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-xs leading-relaxed text-rose-900">{t('communityHowNotEmergency')}</p>
            <button type="button" className="btn-danger shrink-0 px-3 py-2 text-xs" onClick={openCrisis}>
              {t('getHelpNow')}
            </button>
          </div>
        </aside>

        {me && (
          <GroupNameModal open={nameOpen} slug={slug} me={me} onClose={() => setNameOpen(false)} onSaved={nameSaved} />
        )}
      </div>

      <Modal open={rulesOpen} onClose={() => setRulesOpen(false)} title={t('communityRules')}>
        <RulesList community={community} />
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 p-3 text-xs leading-relaxed text-rose-900">
          <LifeBuoy className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t('requestRiskNotice')}</span>
        </div>
        {!rulesAccepted && (
          <button
            type="button"
            className="btn-primary mt-4 w-full"
            onClick={() => {
              acceptRules(true);
              setRulesOpen(false);
            }}
          >
            {t('rulesAgree')}
          </button>
        )}
      </Modal>

      <Modal open={Boolean(deleteTarget)} onClose={() => { setDeleteTarget(null); setDeleteError(''); }} title={t('deleteMessageTitle')}>
        {deleteTarget && (
          <p className="line-clamp-3 rounded-xl bg-green-50 px-3 py-2 text-sm leading-relaxed text-navy-800">{deleteTarget.content}</p>
        )}
        <p className="mt-3 text-sm leading-relaxed text-dusk">{t('deleteMessageText')}</p>
        {deleteError && <p className="mt-3 text-sm font-medium text-rose-600" role="alert">{deleteError}</p>}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={() => setDeleteTarget(null)}>{t('cancel')}</button>
          <button type="button" className="btn-danger" disabled={deleting} onClick={() => void confirmDelete()}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {deleting ? t('loading') : t('deleteMessage')}
          </button>
        </div>
      </Modal>

      <Modal open={Boolean(reportTarget)} onClose={() => setReportTarget(null)} title={t('reportTitle')}>
        <p className="text-sm leading-relaxed text-dusk">{t('reportIntro')}</p>
        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">{t('reportTitle')}</legend>
          {reportReasons.map((reason) => (
            <label
              key={reason.value}
              className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition ${
                reportReason === reason.value ? 'border-blue-400 bg-blue-50' : 'border-blue-100 bg-white hover:border-blue-200'
              }`}
            >
              <input
                type="radio"
                name="report-reason"
                className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600"
                checked={reportReason === reason.value}
                onChange={() => setReportReason(reason.value)}
              />
              {t(reason.label)}
            </label>
          ))}
        </fieldset>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={() => setReportTarget(null)}>{t('cancel')}</button>
          <button type="button" className="btn-primary" disabled={reporting} onClick={() => void submitReport()}>
            <Flag className="h-4 w-4" />
            {reporting ? t('loading') : t('reportSubmit')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
