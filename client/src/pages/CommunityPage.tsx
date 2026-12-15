import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  CornerDownRight,
  EyeOff,
  Flag,
  Heart,
  LifeBuoy,
  MessageSquare,
  Pin,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  X
} from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { Community, CommunityPost, CrisisContact, ReportReason, RiskInfo } from '../types';
import type { TranslationKey } from '../i18n/translations';
import { Alert, EmptyState, LoadingCards, LoadingScreen, Modal, PageHeader } from '../components/ui';
import { CrisisContactCards } from '../components/CrisisContactCards';
import { GroupAvatar } from '../components/GroupAvatar';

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
  'stress-and-overwhelm': 'green'
};

const nicknameColors = [
  'bg-blue-100 text-blue-800',
  'bg-green-100 text-green-800',
  'bg-gold-100 text-gold-800',
  'bg-rose-100 text-rose-800',
  'bg-navy-100 text-navy-800'
];

const reportReasons: Array<{ value: ReportReason; label: TranslationKey }> = [
  { value: 'unsafe_advice', label: 'reportUnsafe' },
  { value: 'harassment', label: 'reportHarassment' },
  { value: 'personal_info', label: 'reportPersonal' },
  { value: 'spam', label: 'reportSpam' },
  { value: 'other', label: 'reportOther' }
];

const MAX_LENGTH = 3000;
const rulesKey = (slug: string) => `urumuri.rulesAccepted.${slug}`;


/** Colour comes from the nickname so the same nickname always looks the same. */
function NicknameAvatar({ alias }: { alias: string }) {
  const hash = [...alias].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (
    <span
      aria-hidden="true"
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${nicknameColors[hash % nicknameColors.length]}`}
    >
      {alias.charAt(0).toUpperCase()}
    </span>
  );
}

function useRelativeTime() {
  const { t, locale } = useLanguage();
  return useCallback(
    (dateString?: string) => {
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

function HowItWorks({ onCrisis }: { onCrisis?: () => void }) {
  const { t } = useLanguage();
  const items = [
    { icon: EyeOff, text: t('communityHowAnon') },
    { icon: ShieldCheck, text: t('communityHowModerated') },
    { icon: LifeBuoy, text: t('communityHowNotEmergency') }
  ];
  return (
    <div className="panel p-4 sm:p-5">
      <h2 className="mb-3 font-display text-lg text-navy-900">{t('communityHowTitle')}</h2>
      <ul className="space-y-3">
        {items.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-3 text-sm leading-relaxed text-ink">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Icon className="h-4 w-4" />
            </span>
            <span className="pt-1">{text}</span>
          </li>
        ))}
      </ul>
      {onCrisis && (
        <button type="button" className="btn-danger mt-4 w-full" onClick={onCrisis}>
          <LifeBuoy className="h-4 w-4" />
          {t('crisisButton')}
        </button>
      )}
    </div>
  );
}

function RulesList({ community }: { community: Community }) {
  const { language } = useLanguage();
  return (
    <ol className="space-y-2.5 text-sm leading-relaxed text-ink">
      {community.rules.map((rule, index) => (
        <li key={rule.en} className="flex gap-2.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[11px] font-semibold text-blue-700">
            {index + 1}
          </span>
          <span>{rule[language]}</span>
        </li>
      ))}
    </ol>
  );
}

export function CommunityPage() {
  const { t, language } = useLanguage();
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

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
      .catch(() => setError(t('errorGeneric')))
      .finally(() => setLoading(false));
  }, [t]);

  return (
    <div>
      <PageHeader eyebrow={t('navCommunity')} title={t('communityTitle')} subtitle={t('communitySubtitle')} />

      {/*
        The cards cycle through the three colours automatically. Each starts at a different
        point of the 12 s cycle, so at any moment all three show different colours.
        Hover or keyboard focus pauses a card so it can be read calmly; people who ask their
        device for reduced motion see the static colours instead.
      */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: EyeOff,
            text: t('communityHowAnon'),
            colors: 'bg-blue-700 text-white [animation-delay:0s]'
          },
          {
            icon: ShieldCheck,
            text: t('communityHowModerated'),
            colors: 'bg-green-300 text-navy-900 [animation-delay:-4s]'
          },
          {
            icon: LifeBuoy,
            text: t('communityHowNotEmergency'),
            link: '/crisis',
            colors: 'bg-rose-600 text-white [animation-delay:-8s]'
          }
        ].map(({ icon: Icon, text, link, colors }) => (
          <div
            key={text}
            className={`flex items-start gap-3 rounded-none p-4 text-sm font-medium leading-relaxed shadow-card animate-color-cycle hover:[animation-play-state:paused] focus-within:[animation-play-state:paused] motion-reduce:animate-none ${colors}`}
          >
            <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {text}
              {link && (
                <Link to={link} className="ml-1 font-bold underline decoration-2 underline-offset-4 focus-ring">
                  {t('navCrisis')}
                </Link>
              )}
            </span>
          </div>
        ))}
      </div>

      {loading ? (
        <LoadingCards label={t('loading')} />
      ) : error ? (
        <Alert tone="danger">{error}</Alert>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-xl text-navy-900">
              {t('chooseGroup')}{' '}
              <span className="text-base font-normal text-dusk">({communities.length})</span>
            </h2>
            <label className="relative block sm:w-72">
              <span className="sr-only">{t('findGroup')}</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-dusk"
                aria-hidden="true"
              />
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
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visibleCommunities.map((community) => {
                const accent = accents[communityAccents[community.slug] ?? 'blue'];
                const count = community.postCount;
                return (
                  <Link
                    key={community.id}
                    to={`/community/${community.slug}`}
                    className={`panel group relative flex flex-col overflow-hidden rounded-t-none p-4 pt-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-card focus-ring sm:p-5 sm:pt-6 ${accent.hover}`}
                  >
                    <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1.5 ${accent.bar}`} />
                    <div className="mb-4 flex items-start justify-between gap-4">
                      <GroupAvatar
                        slug={community.slug}
                        className="h-16 w-16 origin-bottom transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110"
                      />
                      {count > 0 ? (
                        <span className={`chip ${accent.chip}`}>
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          {count} {count === 1 ? t('postSingular') : t('posts')}
                        </span>
                      ) : (
                        <span className="chip border-dashed border-navy-200 bg-white text-dusk">
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('groupQuiet')}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-xl text-navy-900 sm:text-2xl">{community.name[language]}</h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-dusk">{community.description[language]}</p>
                    <p className={`mt-5 flex items-center gap-2 text-sm font-semibold ${accent.text}`}>
                      {t('openGroup')}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function PostCard({
  post,
  parent,
  hasParent,
  onReact,
  onReply,
  onReport
}: {
  post: CommunityPost;
  parent: CommunityPost | undefined;
  hasParent: boolean;
  onReact: (post: CommunityPost) => void;
  onReply: (post: CommunityPost) => void;
  onReport: (post: CommunityPost) => void;
}) {
  const { t } = useLanguage();
  const relativeTime = useRelativeTime();
  const pending = post.status === 'pending';
  const canInteract = !pending;

  return (
    <article
      id={`post-${post.id}`}
      className={`panel p-4 transition-colors sm:p-5 ${pending ? 'border-l-4 border-l-amber-400 bg-amber-50/40' : ''} ${
        post.isMine && !pending ? 'border-l-4 border-l-blue-300' : ''
      }`}
    >
      <header className="flex items-start gap-3">
        <NicknameAvatar alias={post.alias} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-semibold text-navy-900">{post.alias}</span>
            {post.isMine && <span className="chip border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] text-blue-700">{t('youBadge')}</span>}
            {post.pinned && (
              <span className="chip px-2 py-0.5 text-[11px]">
                <Pin className="h-3 w-3" />
                {t('pinnedBadge')}
              </span>
            )}
            {pending && (
              <span className="chip border-amber-200 bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">
                <Clock className="h-3 w-3" />
                {t('pendingReviewBadge')}
              </span>
            )}
          </div>
          <time className="text-xs text-dusk" dateTime={post.createdAt}>{relativeTime(post.createdAt)}</time>
        </div>
      </header>

      {hasParent && (
        <a
          href={parent ? `#post-${parent.id}` : undefined}
          className="mt-3 flex gap-2 rounded-lg border-l-2 border-blue-300 bg-blue-50/70 px-3 py-2 text-xs leading-relaxed text-blue-900"
        >
          <CornerDownRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" />
          {parent ? (
            <span className="min-w-0">
              <span className="font-semibold">{t('replyTo')} {parent.alias}: </span>
              <span className="line-clamp-2 break-words">{parent.content}</span>
            </span>
          ) : (
            <span className="italic">{t('originalUnavailable')}</span>
          )}
        </a>
      )}

      <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-navy-900 [overflow-wrap:anywhere]">
        {post.content}
      </p>

      {pending ? (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-amber-800">
          <EyeOff className="h-3.5 w-3.5" />
          {t('pendingReviewText')}
        </p>
      ) : (
        <footer className="mt-3 flex flex-wrap items-center gap-1 border-t border-blue-50 pt-2">
          <button
            type="button"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition focus-ring ${
              post.reactedByMe ? 'bg-rose-50 text-rose-600' : 'text-dusk hover:bg-rose-50 hover:text-rose-600'
            }`}
            onClick={() => onReact(post)}
            aria-pressed={post.reactedByMe}
            disabled={!canInteract}
          >
            <Heart className="h-4 w-4" fill={post.reactedByMe ? 'currentColor' : 'none'} />
            {t('supportAction')}
            <span className="tabular-nums">· {post.reactions}</span>
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-dusk transition hover:bg-blue-50 hover:text-blue-700 focus-ring"
            onClick={() => onReply(post)}
          >
            <MessageSquare className="h-4 w-4" />
            {t('reply')}
          </button>
          {!post.isMine && (
            <button
              type="button"
              className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-dusk transition hover:bg-clay-50 hover:text-clay-700 focus-ring"
              onClick={() => onReport(post)}
            >
              <Flag className="h-3.5 w-3.5" />
              {t('reportPost')}
            </button>
          )}
        </footer>
      )}
    </article>
  );
}

export function CommunityDetailPage() {
  const { slug = '' } = useParams();
  const { t, language } = useLanguage();
  const { openCrisis } = useOutletContext<{ openCrisis: () => void }>();
  const [community, setCommunity] = useState<Community | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ tone: 'info' | 'warning'; text: string } | null>(null);
  const [risk, setRisk] = useState<RiskInfo | null>(null);
  const [contacts, setContacts] = useState<CrisisContact[]>([]);
  const [replyTo, setReplyTo] = useState<CommunityPost | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(() => localStorage.getItem(rulesKey(slug)) === 'true');
  const [reportTarget, setReportTarget] = useState<CommunityPost | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>('unsafe_advice');
  const [reporting, setReporting] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.communities.posts(slug);
      setCommunity(data.community);
      setPosts(data.posts);
      setError('');
    } catch (loadError) {
      setError(getApiError(loadError, t('errorGeneric')));
    } finally {
      setLoading(false);
    }
  }, [slug, t]);

  useEffect(() => {
    void load();
    setRulesAccepted(localStorage.getItem(rulesKey(slug)) === 'true');
  }, [load, slug]);

  const postsById = useMemo(() => new Map(posts.map((post) => [post.id, post])), [posts]);

  const acceptRules = (accepted: boolean) => {
    setRulesAccepted(accepted);
    localStorage.setItem(rulesKey(slug), String(accepted));
  };

  const publish = async () => {
    if (!content.trim() || posting) return;
    if (!rulesAccepted) {
      setError(t('rulesFirst'));
      return;
    }
    setPosting(true);
    setError('');
    setNotice(null);
    setRisk(null);
    try {
      const result = await api.communities.createPost(slug, { content, language, replyToId: replyTo?.id });
      setContent('');
      setReplyTo(null);
      setRisk(result.risk);
      setContacts(result.crisisContacts || []);
      setPosts((current) => [result.post, ...current]);
      setNotice(
        result.status === 'published'
          ? { tone: 'info', text: t('postPublished') }
          : { tone: 'warning', text: t('riskModerationNotice') }
      );
      void api.research.track({ event: 'community_post', feature: 'community', language, riskLevel: result.risk.level });
    } catch (postError) {
      setError(getApiError(postError, t('errorGeneric')));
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

  const startReply = (post: CommunityPost) => {
    setReplyTo(post);
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    composerRef.current?.focus({ preventScroll: true });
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

  if (loading) return <LoadingScreen label={t('loading')} />;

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

  const highRisk = risk?.level === 'high' || risk?.level === 'crisis';

  return (
    <div>
      <Link to="/community" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-800">
        <ArrowLeft className="h-4 w-4" />
        {t('backToGroups')}
      </Link>

      <header className="panel-strong mb-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
        <GroupAvatar slug={community.slug} className="h-20 w-20" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl text-navy-900 sm:text-3xl">{community.name[language]}</h1>
          <p className="mt-1 text-sm leading-relaxed text-dusk">{community.description[language]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="chip bg-white"><EyeOff className="h-3.5 w-3.5" />{t('anonymous')}</span>
            <span className="chip bg-white"><ShieldCheck className="h-3.5 w-3.5" />{t('moderated')}</span>
            <span className="chip bg-white"><MessageSquare className="h-3.5 w-3.5" />{posts.filter((post) => post.status !== 'pending').length} {t('posts')}</span>
          </div>
        </div>
        <button type="button" className="btn-secondary shrink-0 lg:hidden" onClick={() => setRulesOpen(true)}>
          <ShieldCheck className="h-4 w-4" />
          {t('communityRules')}
        </button>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <main className="min-w-0 space-y-5">
          <form
            className="panel-strong p-4 sm:p-5"
            onSubmit={(event) => {
              event.preventDefault();
              void publish();
            }}
          >
            <label htmlFor="community-post" className="font-display text-lg text-navy-900">
              {t('composerTitle')}
            </label>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-blue-700">
              <EyeOff className="h-3.5 w-3.5" />
              {t('postingAs')}
            </p>

            {replyTo && (
              <div className="mt-3 flex items-start justify-between gap-2 rounded-lg border-l-2 border-blue-400 bg-blue-50 px-3 py-2">
                <p className="min-w-0 text-xs leading-relaxed text-blue-900">
                  <span className="font-semibold">{t('replyTo')} {replyTo.alias}: </span>
                  <span className="line-clamp-2 break-words">{replyTo.content}</span>
                </p>
                <button
                  type="button"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-blue-600 hover:bg-blue-100 focus-ring"
                  onClick={() => setReplyTo(null)}
                  aria-label={t('cancelReply')}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <textarea
              ref={composerRef}
              id="community-post"
              className="input mt-3 min-h-28 resize-y text-[15px]"
              placeholder={replyTo ? t('replyPlaceholder') : t('postPlaceholder')}
              maxLength={MAX_LENGTH}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              onKeyDown={(event) => {
                // Enter adds a new line; Ctrl/Cmd + Enter sends. Avoids sending half-written posts.
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  void publish();
                }
              }}
              aria-describedby="community-post-hint"
            />
            <p id="community-post-hint" className="mt-1 text-xs text-dusk">{t('communityDisclaimer')}</p>

            {!rulesAccepted && (
              <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-lg border border-blue-100 bg-white p-3 text-sm leading-relaxed">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600"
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

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span className="hidden text-xs text-dusk sm:inline">{t('sendHint')}</span>
              <span className="flex items-center gap-3">
                <span className={`text-xs tabular-nums ${content.length > MAX_LENGTH - 200 ? 'text-rose-600' : 'text-dusk'}`}>
                  {content.length}/{MAX_LENGTH}
                </span>
                <button className="btn-primary" disabled={posting || !content.trim()}>
                  <Send className="h-4 w-4" />
                  {posting ? t('loading') : replyTo ? t('reply') : t('publishPost')}
                </button>
              </span>
            </div>

            {error && <p className="mt-3 text-sm font-medium text-rose-600" role="alert">{error}</p>}
          </form>

          {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
          {highRisk && (
            <div className="space-y-3">
              <Alert tone="danger" title={t('safetyNote')}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p>{risk?.level === 'crisis' ? t('riskBannerCrisis') : t('riskBannerHigh')}</p>
                  <button type="button" className="btn-danger shrink-0" onClick={openCrisis}>
                    <LifeBuoy className="h-4 w-4" />
                    {t('showCrisisContacts')}
                  </button>
                </div>
              </Alert>
              {contacts.length > 0 && <CrisisContactCards contacts={contacts} compact />}
            </div>
          )}

          <section aria-labelledby="feed-title">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 id="feed-title" className="font-display text-xl text-navy-900">{t('groupDiscussion')}</h2>
              <span className="text-xs text-dusk">{t('newestFirst')}</span>
            </div>
            {posts.length === 0 ? (
              <EmptyState
                title={t('groupDiscussion')}
                text={t('postsEmpty')}
                action={
                  <button type="button" className="btn-primary" onClick={() => composerRef.current?.focus()}>
                    {t('publishPost')}
                  </button>
                }
              />
            ) : (
              <div className="space-y-3">
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    parent={post.replyToId ? postsById.get(post.replyToId) : undefined}
                    hasParent={Boolean(post.replyToId)}
                    onReact={(target) => void react(target)}
                    onReply={startReply}
                    onReport={(target) => {
                      setReportReason('unsafe_advice');
                      setReportTarget(target);
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        </main>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="panel hidden p-4 sm:p-5 lg:block">
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg text-navy-900">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              {t('communityRules')}
            </h2>
            <RulesList community={community} />
          </div>
          <HowItWorks onCrisis={openCrisis} />
        </aside>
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
                className="h-4 w-4 accent-blue-600"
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
