import { Suspense, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  Compass,
  EyeOff,
  HeartHandshake,
  House,
  Info,
  KeyRound,
  Languages,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  LogIn,
  Menu,
  MessageCircleHeart,
  MessagesSquare,
  NotebookPen,
  Pause,
  Phone,
  Play,
  Settings,
  ShieldCheck,
  Smile,
  UserRound,
  Users,
  Wind,
  X,
  type LucideIcon
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { CrisisDialog } from './CrisisDialog';
import { LoadingScreen, Logo } from './ui';
import { LockScreen } from './PrivateKey';
import { LanguageToggle } from './LanguageToggle';
import { InstallApp, OfflineBanner, WakingBanner } from './PwaBits';
import { PageErrorBoundary } from './PageErrorBoundary';
import { NewMessageToast } from './NewMessageToast';
import { useTitleCount, useUnreadMessages } from '../hooks/useUnreadMessages';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  description?: string;
  danger?: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  items: NavItem[];
}

type BreathPhase = 'in' | 'hold' | 'out';

// Shared look for the top-level navigation buttons and links.
const navTrigger =
  'relative flex h-11 items-center gap-2 px-4 text-[15px] font-semibold transition focus-ring';
const navIdle = 'text-navy-800 hover:bg-blue-50 hover:text-blue-700';
// Lists (mobile menu, account menu): a soft tint.
const navActive = 'bg-blue-50 text-blue-700';
// Top bar: soft tint, bold blue label and a short bar under it.
const navTopActive =
  "bg-blue-50 font-bold text-blue-700 after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-blue-600 after:content-['']";

/** Small red number next to a menu item: how many conversations are waiting. */
function CountPill({ count, label }: { count: number; label: string }) {
  return (
    <span className="ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-bold text-white">
      {count > 9 ? '9+' : count}
      <span className="sr-only"> · {label.replace('{count}', String(count))}</span>
    </span>
  );
}

export function Layout() {
  const { t } = useLanguage();
  const { user, lock } = useAuth();
  const location = useLocation();

  // Messages waiting for this person: a badge on the account button, a number in the tab title,
  // and a short note when a new one arrives. Not checked while the device is locked.
  const inbox = useUnreadMessages(Boolean(user && !user.locked));
  useTitleCount(inbox.total);
  const inboxPath = inbox.role === 'staff' ? '/dashboard' : '/counselling';
  const { refresh: refreshInbox, fresh: inboxFresh, dismiss: dismissInbox } = inbox;
  // Moving between pages (for example after answering) updates the badge straight away.
  useEffect(() => {
    void refreshInbox();
  }, [location.pathname, refreshInbox]);
  // Already looking at the conversations (or at the group with the new reply): no note is needed.
  const onInboxPage = location.pathname === inboxPath;
  const groupPath = inbox.groupSlug ? `/community/${inbox.groupSlug}` : null;
  const onToastPage = inboxFresh === 'group' ? location.pathname === groupPath : onInboxPage;
  useEffect(() => {
    if (inboxFresh && onToastPage) dismissInbox();
  }, [inboxFresh, onToastPage, dismissInbox]);
  const headerRef = useRef<HTMLElement>(null);
  const hoverOpenedAt = useRef(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [crisisOpen, setCrisisOpen] = useState(false);
  // One open menu at a time: a nav group id, or 'user' for the account menu.
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [breatheOpen, setBreatheOpen] = useState(false);
  const [breatheRunning, setBreatheRunning] = useState(false);
  const [phase, setPhase] = useState<BreathPhase>('in');

  const closeAll = () => {
    setOpenMenu(null);
    setMobileOpen(false);
    setBreatheOpen(false);
    setBreatheRunning(false);
  };

  useEffect(() => {
    closeAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname]);

  // The header becomes slimmer and gets a shadow once the page scrolls.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Anything open in the header closes on Escape or on a click/tap outside it.
  const anythingOpen = openMenu !== null || mobileOpen || breatheOpen;
  useEffect(() => {
    if (!anythingOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) closeAll();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeAll();
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [anythingOpen]);

  useEffect(() => {
    if (!breatheOpen || !breatheRunning) return;
    const durations: Record<BreathPhase, number> = { in: 4000, hold: 4000, out: 6000 };
    const timer = window.setTimeout(() => {
      setPhase((current) => (current === 'in' ? 'hold' : current === 'hold' ? 'out' : 'in'));
    }, durations[phase]);
    return () => window.clearTimeout(timer);
  }, [breatheOpen, breatheRunning, phase]);

  const navGroups: NavGroup[] = [
    {
      id: 'self-help',
      label: t('navSelfHelp'),
      icon: Smile,
      items: [
        { to: '/chat', label: t('navChat'), icon: MessageCircleHeart, description: t('navChatDesc') },
        { to: '/journal', label: t('navJournal'), icon: NotebookPen, description: t('navJournalDesc') },
        { to: '/mood', label: t('navMood'), icon: Smile, description: t('navMoodDesc') },
        { to: '/career', label: t('navCareer'), icon: Compass, description: t('navCareerDesc') },
        { to: '/learn', label: t('navLearn'), icon: BookOpen, description: t('navLearnDesc') }
      ]
    },
    {
      id: 'support',
      label: t('navSupport'),
      icon: Users,
      items: [
        { to: '/community', label: t('navCommunity'), icon: Users, description: t('navCommunityDesc') },
        { to: '/counselling', label: t('navCounselling'), icon: HeartHandshake, description: t('navCounsellingDesc') },
        { to: '/crisis', label: t('navCrisis'), icon: LifeBuoy, description: t('navCrisisDesc'), danger: true }
      ]
    }
  ];

  const accountLinks: NavItem[] = [
    { to: '/settings', label: t('navSettings'), icon: Settings },
    { to: '/feedback', label: t('navFeedback'), icon: ClipboardCheck }
  ];
  const isStaff = user?.role === 'counsellor' || user?.role === 'admin';
  if (isStaff) {
    accountLinks.unshift({ to: '/dashboard', label: t('navDashboard'), icon: LayoutDashboard });
  }
  // Counsellors and therapists find their sign-in in the account menu, the mobile menu and the footer.
  const staffSignIn: NavItem = { to: '/dashboard', label: t('counsellorSignIn'), icon: LogIn };
  if (user?.role === 'admin') {
    accountLinks.unshift({ to: '/admin', label: t('navAdmin'), icon: ShieldCheck });
  }

  const isActive = (to: string) =>
    location.pathname === to || (to !== '/' && location.pathname.startsWith(`${to}/`));

  const breatheLabel = t(phase === 'in' ? 'breatheIn' : phase === 'hold' ? 'breatheHold' : 'breatheOut');

  const closeBreathe = () => {
    setBreatheOpen(false);
    setBreatheRunning(false);
  };

  const openCrisis = () => {
    closeAll();
    setCrisisOpen(true);
  };

  const toggleBreathe = () => {
    const next = !breatheOpen;
    setBreatheOpen(next);
    setBreatheRunning(next);
    if (next) setPhase('in');
    setOpenMenu(null);
    setMobileOpen(false);
  };

  // Mouse users get hover menus; touch and keyboard users open them with a tap or Enter.
  const hoverOpen = (id: string) => (event: ReactPointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    if (openMenu !== id) hoverOpenedAt.current = Date.now();
    setOpenMenu(id);
    closeBreathe();
  };
  const hoverClose = (id: string) => (event: ReactPointerEvent) => {
    if (event.pointerType === 'mouse') setOpenMenu((current) => (current === id ? null : current));
  };
  const toggleMenu = (id: string) => {
    // A click right after hover opened the menu should not immediately close it again.
    if (openMenu === id && Date.now() - hoverOpenedAt.current < 400) return;
    setOpenMenu(openMenu === id ? null : id);
    setMobileOpen(false);
    closeBreathe();
  };

  const footerQuickLinks: NavItem[] = [
    { to: '/chat', label: t('navChat'), icon: MessageCircleHeart },
    { to: '/mood', label: t('navMood'), icon: Smile },
    { to: '/journal', label: t('navJournal'), icon: NotebookPen },
    { to: '/community', label: t('navCommunity'), icon: Users },
    { to: '/counselling', label: t('navCounselling'), icon: HeartHandshake },
    { to: '/career', label: t('navCareer'), icon: Compass },
    { to: '/learn', label: t('navLearn'), icon: BookOpen }
  ];

  const footerSupportLinks: NavItem[] = [
    { to: '/crisis', label: t('navCrisis'), icon: LifeBuoy },
    { to: '/about', label: t('navAbout'), icon: Info },
    { to: '/settings', label: t('navSettings'), icon: Settings },
    { to: '/feedback', label: t('navFeedback'), icon: ClipboardCheck },
    ...(isStaff ? [] : [staffSignIn])
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {t('skipToContent')}
      </a>

      <header
        ref={headerRef}
        className={`sticky top-0 z-40 border-b transition-[background-color,box-shadow,border-color] duration-300 ${
          scrolled
            ? 'border-blue-100 bg-white/95 shadow-md shadow-blue-900/5 backdrop-blur-xl'
            : 'border-blue-100/70 bg-white/90 backdrop-blur-md'
        }`}
      >
        {/* Layout: the logo and its name first, navigation next, then quiet tools and the account on the right. */}
        <div
          className={`page-shell relative flex items-center gap-2 transition-[height] duration-300 max-[359px]:gap-1.5 sm:gap-3 ${
            scrolled ? 'h-[76px]' : 'h-[84px] sm:h-[100px]'
          }`}
        >
          <Link to="/" aria-label={`${t('brandName')} – ${t('navHome')}`} className="group flex shrink-0 items-center gap-4 rounded-2xl py-1.5 pr-1 focus-ring">
            {/* A little smaller than the bar, so the logo has space above and below it. */}
            <Logo
              size={scrolled ? 'md' : 'xl'}
              className={`group-hover:scale-[1.03] max-[359px]:!h-10 ${scrolled ? '!h-12' : '!h-12 sm:!h-[3.75rem]'}`}
            />
            {/* Hidden on small laptops (lg), where the full menu needs the room; back from xl. */}
            <span aria-hidden="true" className="hidden h-10 w-px bg-blue-100 sm:block lg:hidden xl:block" />
            <span className="hidden max-w-[9rem] text-xs font-semibold leading-snug text-blue-600 sm:block lg:hidden xl:block">{t('headerSubtitle')}</span>
          </Link>

          <nav className="ml-6 hidden items-center gap-1.5 lg:flex xl:ml-10" aria-label="Main navigation">
            <NavLink to="/" end className={`${navTrigger} ${location.pathname === '/' ? navTopActive : navIdle}`}>
              <House className="h-[18px] w-[18px]" aria-hidden="true" />
              {t('navHome')}
            </NavLink>

            {navGroups.map((group) => {
              const groupActive = group.items.some((item) => isActive(item.to));
              const open = openMenu === group.id;
              return (
                <div
                  key={group.id}
                  className="relative"
                  onPointerEnter={hoverOpen(group.id)}
                  onPointerLeave={hoverClose(group.id)}
                >
                  <button
                    type="button"
                    className={`${navTrigger} ${groupActive ? navTopActive : open ? 'bg-blue-50 text-blue-700' : navIdle}`}
                    onClick={() => toggleMenu(group.id)}
                    aria-expanded={open}
                    aria-controls={`nav-menu-${group.id}`}
                  >
                    <group.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    <span className="whitespace-nowrap">{group.label}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {open && (
                    // pt-2 instead of a margin: the gap stays part of the hover area, so the menu
                    // does not close while the pointer travels from the button into it.
                    <div id={`nav-menu-${group.id}`} className="absolute left-1/2 top-full z-50 w-80 -translate-x-1/2 pt-2">
                      <div className="overflow-hidden rounded-2xl border border-blue-100 bg-white p-2 shadow-xl shadow-blue-900/10 animate-fade-up">
                        {group.items.map((item) => {
                          const active = isActive(item.to);
                          return (
                            <NavLink
                              key={item.to}
                              to={item.to}
                              onClick={() => setOpenMenu(null)}
                              className={`flex items-start gap-3 rounded-xl px-3 py-2.5 transition focus-ring ${
                                active ? (item.danger ? 'bg-rose-50' : 'bg-blue-50') : item.danger ? 'hover:bg-rose-50' : 'hover:bg-blue-50/70'
                              }`}
                            >
                              <item.icon
                                className={`mt-0.5 h-5 w-5 shrink-0 ${item.danger ? 'text-rose-600' : 'text-blue-600'}`}
                                aria-hidden="true"
                              />
                              <span className="min-w-0">
                                <span className={`block text-sm font-semibold ${item.danger ? 'text-rose-700' : 'text-navy-900'}`}>
                                  {item.label}
                                </span>
                                {item.description && (
                                  <span className="mt-0.5 block text-xs leading-snug text-dusk">{item.description}</span>
                                )}
                              </span>
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            <NavLink to="/about" className={`${navTrigger} ${isActive('/about') ? navTopActive : navIdle}`}>
              <Info className="h-[18px] w-[18px]" aria-hidden="true" />
              {t('navAbout')}
            </NavLink>
          </nav>

          {/* Narrow gaps on phones, so the bar fits a 320px screen without scrolling sideways. */}
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
            <div className="relative">
              <button
                type="button"
                className={`group inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold transition focus-ring max-[359px]:px-2.5 ${
                  breatheOpen ? 'bg-blue-50 text-blue-700' : 'text-navy-700 hover:bg-blue-50 hover:text-blue-700'
                }`}
                onClick={toggleBreathe}
                aria-label={t('breatheShort')}
                aria-haspopup="dialog"
                aria-expanded={breatheOpen}
                title={t('breatheShort')}
              >
                <Wind className={`h-4 w-4 transition-transform duration-300 group-hover:rotate-12 ${breatheOpen ? 'animate-pulse-slow' : ''}`} />
                <span className="hidden xl:inline">{t('breatheShort')}</span>
              </button>

              {breatheOpen && (
                <div
                  role="dialog"
                  aria-label={t('breatheTitle')}
                  className="fixed left-3 right-3 top-[84px] z-50 w-auto overflow-hidden rounded-2xl border border-blue-100 bg-white/95 p-4 shadow-2xl shadow-blue-900/15 backdrop-blur-xl animate-fade-up sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-72"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-navy-900">
                        <span aria-hidden="true" className="text-base">
                          🌿
                        </span>
                        {t('breatheTitle')}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-dusk">{t('breatheSubtitle')}</p>
                    </div>
                    <button
                      type="button"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-navy-600 transition hover:bg-blue-50 hover:text-blue-700 focus-ring"
                      onClick={closeBreathe}
                      aria-label={t('close')}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 flex justify-center">
                    <div
                      className="breath-circle relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-blue-100 via-white to-gold-50 shadow-inner shadow-blue-200/40"
                      data-phase={phase}
                      data-running={breatheRunning}
                    >
                      <div className="absolute inset-3 rounded-full border border-blue-200/70" aria-hidden="true" />
                      <div className="absolute inset-7 rounded-full bg-white/60" aria-hidden="true" />
                      <span className="relative text-center text-sm font-semibold text-blue-700" aria-live="polite">
                        {breatheRunning ? breatheLabel : t('breathePaused')}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-blue-600 px-4 text-xs font-semibold text-white shadow-sm shadow-blue-600/25 transition hover:bg-blue-700 focus-ring"
                      onClick={() => setBreatheRunning((running) => !running)}
                    >
                      {breatheRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
                      {breatheRunning ? t('breathePause') : t('breatheStart')}
                    </button>
                    <span className="text-xs font-medium text-dusk">{t('breatheHint')}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Both languages are always visible, so it is clear which one is active. */}
            <div className="hidden sm:block">
              <LanguageToggle />
            </div>
            <div className="sm:hidden">
              <LanguageToggle variant="compact" />
            </div>

            <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-blue-100 sm:block" />

            {/* Crisis help lives in Support → Crisis help, the mobile menu and the footer, not in this bar. */}
            <div className="relative">
              <button
                type="button"
                className={`relative flex h-10 w-10 items-center justify-center rounded-full border text-sm font-bold text-blue-700 transition focus-ring max-[359px]:h-9 max-[359px]:w-9 ${
                  openMenu === 'user' || accountLinks.some((item) => isActive(item.to))
                    ? 'border-blue-200 bg-blue-50'
                    : 'border-blue-100 bg-white hover:bg-blue-50'
                }`}
                onClick={() => toggleMenu('user')}
                aria-label={inbox.total > 0 ? `${t('navAccount')} · ${t('unreadCount').replace('{count}', String(inbox.total))}` : t('navAccount')}
                aria-expanded={openMenu === 'user'}
                aria-controls="nav-menu-user"
              >
                {user?.method === 'key' ? (
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <UserRound className="h-5 w-5" aria-hidden="true" />
                )}
                {inbox.total > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white ring-2 ring-white"
                  >
                    {inbox.total > 9 ? '9+' : inbox.total}
                  </span>
                )}
              </button>

              {openMenu === 'user' && (
                <div id="nav-menu-user" className="absolute right-0 top-full z-50 w-72 pt-2">
                  <div className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-xl shadow-blue-900/10 animate-fade-up">
                    <div className="flex items-start gap-3 border-b border-blue-100 bg-blue-50/50 px-4 py-3">
                      {user?.method === 'key' ? (
                        <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
                      ) : (
                        <EyeOff className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-navy-900">
                          {user && !user.anonymous
                            ? user.method === 'key'
                              ? t('signedInPrivate')
                              : t('signedInEmail')
                            : t('anonymousSession')}
                        </p>
                        {user && user.role !== 'user' && (
                          <p className="mt-0.5 truncate text-xs capitalize text-dusk">{user.role}</p>
                        )}
                        <p className="mt-1 text-xs leading-snug text-dusk">{t('anonymousSessionNote')}</p>
                      </div>
                    </div>
                    {/* The two things people most often come here for: a counsellor, or the counsellor sign-in. */}
                    {!isStaff && (
                      <div className="space-y-2 border-b border-blue-100 p-3">
                        <Link to="/counselling" onClick={() => setOpenMenu(null)} className="btn-primary w-full justify-center">
                          <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                          {t('talkToCounsellor')}
                          {inbox.count > 0 && <CountPill count={inbox.count} label={t('unreadCount')} />}
                        </Link>
                        <Link to={staffSignIn.to} onClick={() => setOpenMenu(null)} className="btn-secondary w-full justify-center">
                          <LogIn className="h-4 w-4" aria-hidden="true" />
                          {staffSignIn.label}
                        </Link>
                      </div>
                    )}
                    <div className="p-2">
                      {inbox.groupCount > 0 && inbox.groupSlug && (
                        <Link
                          to={`/community/${inbox.groupSlug}`}
                          onClick={() => setOpenMenu(null)}
                          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-ring ${navIdle}`}
                        >
                          <MessagesSquare className="h-4 w-4 text-blue-600" aria-hidden="true" />
                          {t('groupRepliesLink')}
                          <CountPill count={inbox.groupCount} label={t('unreadCount')} />
                        </Link>
                      )}
                      {user?.pinEnabled && !user.locked && (
                        <button
                          type="button"
                          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-ring ${navIdle}`}
                          onClick={() => {
                            setOpenMenu(null);
                            void lock();
                          }}
                        >
                          <Lock className="h-4 w-4 text-blue-600" aria-hidden="true" />
                          {t('lockNow')}
                        </button>
                      )}
                      {accountLinks.map((item) => (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => setOpenMenu(null)}
                          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-ring ${
                            isActive(item.to) ? navActive : navIdle
                          }`}
                        >
                          <item.icon className="h-4 w-4 text-blue-600" aria-hidden="true" />
                          {item.label}
                          {item.to === '/dashboard' && inbox.count > 0 && <CountPill count={inbox.count} label={t('unreadCount')} />}
                        </NavLink>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-blue-100 bg-white text-blue-700 transition hover:border-blue-200 hover:bg-blue-50 focus-ring max-[359px]:h-9 max-[359px]:w-9 lg:hidden"
              onClick={() => {
                setMobileOpen((open) => !open);
                setOpenMenu(null);
                closeBreathe();
              }}
              aria-label={t('menu')}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div id="mobile-menu" className="max-h-[calc(100vh-4.5rem)] overflow-y-auto border-t border-blue-100 bg-white lg:hidden">
            <div className="page-shell py-4">
              <div className="mb-3 grid grid-cols-2 gap-2">
                {isStaff ? (
                  <Link to="/dashboard" className="btn-primary col-span-2 justify-center py-3">
                    <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
                    {t('navDashboard')}
                    {inbox.count > 0 && <CountPill count={inbox.count} label={t('unreadCount')} />}
                  </Link>
                ) : (
                  <>
                    <Link to="/counselling" className="btn-primary justify-center px-2 py-3 text-sm">
                      <HeartHandshake className="h-5 w-5 shrink-0" aria-hidden="true" />
                      {t('talkToCounsellor')}
                      {inbox.count > 0 && <CountPill count={inbox.count} label={t('unreadCount')} />}
                    </Link>
                    <Link to="/dashboard" className="btn-secondary justify-center px-2 py-3 text-sm">
                      <LogIn className="h-5 w-5 shrink-0" aria-hidden="true" />
                      {t('counsellorSignIn')}
                    </Link>
                  </>
                )}
              </div>
              <NavLink
                to="/"
                end
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive('/') ? navActive : navIdle}`}
              >
                <House className="h-5 w-5 text-blue-600" aria-hidden="true" />
                {t('navHome')}
              </NavLink>
              <NavLink
                to="/about"
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive('/about') ? navActive : navIdle}`}
              >
                <Info className={`h-5 w-5 ${'text-blue-600'}`} aria-hidden="true" />
                {t('navAbout')}
              </NavLink>

              <div className="mt-3 space-y-4">
                {navGroups.map((group) => (
                  <div key={group.id}>
                    <p className="px-3 text-xs font-bold uppercase tracking-[0.16em] text-dusk">{group.label}</p>
                    <div className="mt-1 grid gap-1 sm:grid-cols-2">
                      {group.items.map((item) => (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          className={`flex items-start gap-3 rounded-xl px-3 py-2.5 transition ${
                            isActive(item.to) ? (item.danger ? 'bg-rose-50' : 'bg-blue-50') : 'hover:bg-blue-50/70'
                          }`}
                        >
                          <item.icon
                            className={`mt-0.5 h-5 w-5 shrink-0 ${item.danger ? 'text-rose-600' : 'text-blue-600'}`}
                            aria-hidden="true"
                          />
                          <span className="min-w-0">
                            <span className={`block text-sm font-semibold ${item.danger ? 'text-rose-700' : 'text-navy-900'}`}>
                              {item.label}
                            </span>
                            {item.description && <span className="block text-xs leading-snug text-dusk">{item.description}</span>}
                          </span>
                        </NavLink>
                      ))}
                    </div>
                  </div>
                ))}

                <div>
                  <p className="px-3 text-xs font-bold uppercase tracking-[0.16em] text-dusk">{t('navAccount')}</p>
                  <div className="mt-1 grid gap-1 sm:grid-cols-2">
                    {accountLinks.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                          isActive(item.to) ? navActive : navIdle
                        }`}
                      >
                        <item.icon className="h-5 w-5 text-blue-600" aria-hidden="true" />
                        {item.label}
                      </NavLink>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2 border-t border-blue-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <Languages className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                  <span className="text-xs font-semibold uppercase tracking-wide text-dusk">{t('languageSection')}</span>
                </div>
                <LanguageToggle variant="wide" />
              </div>
              <InstallApp className="mt-4" />
            </div>
          </div>
        )}
      </header>
      <OfflineBanner />
      <WakingBanner />

      <main id="main-content" tabIndex={-1} className="flex-1 py-8 outline-none sm:py-12">
        <div className="page-shell">
          <PageErrorBoundary key={location.pathname} onCrisis={openCrisis}>
            <Suspense fallback={<LoadingScreen label={t('loading')} />}>
              <div className="animate-fade-up" key={location.pathname}>
                {/* A locked account shows only the PIN screen; crisis help stays reachable. */}
                {user?.locked && location.pathname !== '/crisis' ? (
                  <LockScreen onCrisis={openCrisis} />
                ) : (
                  <Outlet context={{ openCrisis }} />
                )}
              </div>
            </Suspense>
          </PageErrorBoundary>
        </div>
      </main>

      {/* Pages that fill the screen with their own workspace, and staff pages, do not need the footer. */}
      {!['/community', '/chat', '/journal', '/career', '/mood', '/counselling', '/dashboard', '/admin', '/staff'].some((path) => location.pathname.startsWith(path)) && (
        <footer className="relative mt-16 overflow-hidden border-t border-blue-100 bg-gradient-to-b from-white to-blue-50/70">
          <div aria-hidden="true" className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-blue-200/30 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 bottom-0 h-48 w-48 rounded-full bg-gold-200/25 blur-3xl animate-pulse-slow" />

          <div className="page-shell relative py-10 sm:py-14">
            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.35fr]">
              <div className="max-w-sm">
                <Link to="/" className="inline-flex items-center gap-3 rounded-2xl focus-ring" aria-label={t('brandName')}>
                  <Logo size="2xl" />
                </Link>
                <p className="mt-5 text-sm leading-relaxed text-navy-700">{t('footerDisclaimer')}</p>
                <InstallApp className="mt-5" />
              </div>

              <nav aria-label={t('navQuickLinks')}>
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-navy-900">{t('navQuickLinks')}</h3>
                <span aria-hidden="true" className="mt-2 block h-0.5 w-8 rounded-full bg-gradient-to-r from-blue-500 to-gold-400" />
                <ul className="mt-4 space-y-1 text-sm">
                  {footerQuickLinks.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className={({ isActive: active }) =>
                          `group -ml-2 flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 py-1.5 transition sm:min-h-0 focus-ring ${
                            active ? 'font-semibold text-blue-700' : 'text-navy-700 hover:text-blue-700'
                          }`
                        }
                      >
                        <span aria-hidden="true" className="text-navy-600 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100">
                          ›
                        </span>
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>

              <nav aria-label={t('navSupport')}>
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-navy-900">{t('navSupport')}</h3>
                <span aria-hidden="true" className="mt-2 block h-0.5 w-8 rounded-full bg-gradient-to-r from-green-400 to-blue-500" />
                <ul className="mt-4 space-y-1 text-sm">
                  {footerSupportLinks.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className={({ isActive: active }) =>
                          `group -ml-2 flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 py-1.5 transition sm:min-h-0 focus-ring ${
                            active ? 'font-semibold text-blue-700' : 'text-navy-700 hover:text-blue-700'
                          }`
                        }
                      >
                        <span aria-hidden="true" className="text-navy-600 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100">
                          ›
                        </span>
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="rounded-2xl border border-rose-200/80 bg-rose-50/80 p-4 shadow-sm shadow-rose-600/5 sm:col-span-2 lg:col-span-1">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white shadow-sm shadow-rose-600/30">
                    <LifeBuoy className="h-4 w-4" />
                  </span>
                  <h3 className="font-semibold text-rose-700">{t('navEmergency')}</h3>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-rose-900/70">{t('footerEmergencyNote')}</p>
                <div className="mt-3 space-y-2">
                  <button type="button" className="btn-danger w-full justify-center px-4 py-2.5 text-sm" onClick={openCrisis}>
                    <LifeBuoy className="h-4 w-4" />
                    {t('crisisButton')}
                  </button>
                  <a
                    href="tel:112"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus-ring"
                  >
                    <Phone className="h-4 w-4" />
                    {t('footerCall112')}
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom strip: a full-width brand band under the links. */}
          <div className="relative border-t-2 border-gold-400 bg-gradient-to-r from-navy-900 via-blue-900 to-navy-900 text-white">
            <div className="page-shell flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-white/80">
                © {new Date().getFullYear()} Nzigira Wellness TrustPoint. {t('footerRights')}
                <span aria-hidden="true"> · </span>
                <Link to="/dashboard" className="font-semibold text-gold-300 underline-offset-2 hover:text-gold-200 hover:underline focus-ring">
                  {t('forCounsellors')}
                </Link>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-green-300 ring-1 ring-white/20">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {t('footerPrivacyFirst')}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-gold-300 ring-1 ring-white/20">
                  <Languages className="h-3.5 w-3.5" />
                  {t('footerBilingual')}
                </span>
              </div>
            </div>
          </div>
        </footer>
      )}

      <CrisisDialog open={crisisOpen} onClose={() => setCrisisOpen(false)} />
      {inboxFresh && !onToastPage && (
        <NewMessageToast
          kind={inboxFresh === 'group' ? 'group' : inbox.role}
          groupSlug={inbox.groupSlug}
          onClose={dismissInbox}
        />
      )}
    </div>
  );
}
