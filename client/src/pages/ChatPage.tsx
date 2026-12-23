import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BatteryLow,
  EyeOff,
  GraduationCap,
  HeartHandshake,
  History,
  LifeBuoy,
  MessageCircle,
  Mic,
  Plus,
  Save,
  ShieldAlert,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Trophy,
  UserRound,
  Volume2,
  VolumeX,
  X,
  type LucideIcon
} from 'lucide-react';
import { useDictation, useSpeaker } from '../hooks/useSpeech';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../i18n/translations';
import type { ChatMessage, ChatSession, CrisisContact, RiskInfo } from '../types';
import { Alert, Modal, PageHeader, Spinner } from '../components/ui';
import { CrisisContactCards } from '../components/CrisisContactCards';
import { useAuth } from '../context/AuthContext';
import { SaveHistoryButton, useSaveHistory } from '../context/SaveHistoryContext';

const MAX_LENGTH = 4000;
// Titles the server gives a conversation before its first message; not worth showing.
const DEFAULT_TITLES = ['New conversation', 'Ibiganiro bishya'];
const RUN_GAP_MS = 5 * 60 * 1000;
// Typed requests to keep the history, in English or Kinyarwanda.
const SAVE_COMMAND =
  /^(please\s+)?save\s+(my\s+|this\s+)?(history|chats?|conversations?|data)(\s+please)?[.!]*$|^bika\s+(amateka|ibiganiro)(\s+(yanjye|byanjye|byacu))?[.!]*$/i;
// Typed requests to open a history saved before.
const OPEN_COMMAND =
  /^(please\s+)?(open|restore|load|show)\s+(my\s+)?(saved\s+)?(history|chats?|conversations?)(\s+please)?[.!]*$|^fungura\s+(amateka|ibiganiro)(\s+(yanjye|byanjye))?[.!]*$/i;
const NUDGE_KEY = 'urumuri.saveNudge';
const AUTO_VOICE_KEY = 'urumuri.autoVoice';

/** What is read aloud for a reply: the answer, then its safety note if there is one. */
const spokenText = (message: ChatMessage) =>
  [message.text, message.safetyNotice].filter(Boolean).join('. ');

const dayKey = (dateString?: string) => (dateString ? new Date(dateString).toDateString() : '');

function sameRun(a: ChatMessage, b: ChatMessage) {
  if (a.role !== b.role) return false;
  if (!a.createdAt || !b.createdAt) return true;
  return Math.abs(new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) < RUN_GAP_MS;
}

const starters: Array<{ icon: LucideIcon; topic: TranslationKey; text: { en: string; rw: string } }> = [
  {
    icon: GraduationCap,
    topic: 'starterExams',
    text: {
      en: 'I feel anxious about exams and cannot sleep.',
      rw: 'Mpangayikishijwe n’ibizamini kandi sinsinzira neza.'
    }
  },
  {
    icon: UserRound,
    topic: 'starterLonely',
    text: {
      en: 'I feel lonely since I moved to Kigali.',
      rw: 'Numva mfite irungu kuva naza i Kigali.'
    }
  },
  {
    icon: BatteryLow,
    topic: 'starterTired',
    text: {
      en: 'I want to understand why I feel so tired.',
      rw: 'Ndashaka kumenya impamvu mpora numva naniwe cyane.'
    }
  },
  {
    icon: Trophy,
    topic: 'starterWin',
    text: {
      en: 'I had a small win today and want to share it.',
      rw: 'Uyu munsi nagize intsinzi nto, ndashaka kuyisangiza.'
    }
  }
];

/** The companion's face in the chat: a soft gradient circle, used next to its messages. */
function CompanionAvatar({ size = 'h-9 w-9' }: { size?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 via-blue-500 to-green-400 text-white shadow-sm ${size}`}
    >
      <Sparkles className="h-1/2 w-1/2" />
    </span>
  );
}

function TypingIndicator({ label }: { label: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <CompanionAvatar size="mt-0.5 h-8 w-8" />
      <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-blue-100 bg-white px-4 py-3.5 shadow-card">
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            className="h-2 w-2 rounded-full bg-blue-400 animate-bounce motion-reduce:animate-none"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
        <span className="sr-only">{label}</span>
      </div>
    </div>
  );
}

type SessionGroup = 'conversationsToday' | 'conversationsYesterday' | 'conversationsEarlier';

function groupOf(dateString?: string): SessionGroup {
  if (!dateString) return 'conversationsEarlier';
  const date = new Date(dateString);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  if (date >= startOfToday) return 'conversationsToday';
  if (date >= new Date(startOfToday.getTime() - 86400000)) return 'conversationsYesterday';
  return 'conversationsEarlier';
}

export function ChatPage() {
  const { t, language, locale } = useLanguage();
  const { openCrisis } = useOutletContext<{ openCrisis: () => void }>();
  const { user } = useAuth();
  const { openSaveHistory, openRestoreHistory, saved } = useSaveHistory();
  const [nudgeDismissed, setNudgeDismissed] = useState(() => localStorage.getItem(NUDGE_KEY) === 'dismissed');
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [contacts, setContacts] = useState<CrisisContact[]>([]);
  const [risk, setRisk] = useState<RiskInfo | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ChatSession | null>(null);
  const [awayFromBottom, setAwayFromBottom] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // A conversation created just now has no history to fetch, and fetching it could
  // wipe the message that is being sent into it.
  const freshSessionId = useRef<string | null>(null);

  // Voice: dictation adds what is heard after whatever was already typed.
  const [autoVoice, setAutoVoice] = useState(() => localStorage.getItem(AUTO_VOICE_KEY) === 'on');
  const typedBeforeDictation = useRef('');
  const dictation = useDictation(locale, (heard) => {
    const before = typedBeforeDictation.current;
    setInput(`${before}${before && heard ? ' ' : ''}${heard}`.slice(0, MAX_LENGTH));
  });
  const speaker = useSpeaker(locale);

  const toggleDictation = () => {
    if (dictation.listening) {
      dictation.stop();
      return;
    }
    speaker.stop();
    typedBeforeDictation.current = input.trim();
    dictation.start();
    textareaRef.current?.focus();
  };

  const toggleAutoVoice = () => {
    const next = !autoVoice;
    setAutoVoice(next);
    localStorage.setItem(AUTO_VOICE_KEY, next ? 'on' : 'off');
    if (!next) speaker.stop();
  };

  const { failed: dictationFailed, clearFailed: clearDictationFailed } = dictation;
  useEffect(() => {
    if (dictationFailed) {
      setError(t('voiceError'));
      clearDictationFailed();
    }
  }, [dictationFailed, clearDictationFailed, t]);

  // Switching conversations silences a reply that is being read.
  const stopSpeaking = speaker.stop;
  useEffect(() => {
    stopSpeaking();
  }, [activeId, stopSpeaking]);

  // Error texts are read when they happen, so changing language does not reload the conversation.
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const loadSessions = useCallback(async () => {
    try {
      const list = await api.chat.list();
      setSessions(list);
      setActiveId((current) => current ?? list[0]?.id ?? null);
    } catch {
      setError(tRef.current('errorGeneric'));
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    if (freshSessionId.current === activeId) return;
    let cancelled = false;
    setLoadingMessages(true);
    setError('');
    setContacts([]);
    api.chat
      .messages(activeId)
      .then((list) => {
        if (cancelled) return;
        setMessages(list);
        const lastRisk = [...list].reverse().find((message) => message.risk?.level && message.risk.level !== 'low');
        setRisk(lastRisk?.risk || null);
      })
      .catch(() => !cancelled && setError(tRef.current('errorGeneric')))
      .finally(() => !cancelled && setLoadingMessages(false));
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  // Keep the newest message in view, scrolling only the conversation (not the whole page).
  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
  }, [messages, sending, contacts]);

  // The message box grows with what is typed, up to a limit, then scrolls.
  useEffect(() => {
    const box = textareaRef.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, 180)}px`;
  }, [input]);

  const startNewConversation = () => {
    setActiveId(null);
    setMessages([]);
    setRisk(null);
    setContacts([]);
    setError('');
    setSidebarOpen(false);
    textareaRef.current?.focus();
  };

  const createSession = async () => {
    try {
      const session = await api.chat.create(language);
      freshSessionId.current = session.id;
      setSessions((current) => [session, ...current]);
      setActiveId(session.id);
      return session;
    } catch (createError) {
      setError(getApiError(createError, t('chatError')));
      return null;
    }
  };

  /** "Did this help?" Tapping the same answer again clears it. Never blocks the conversation. */
  const rateReply = async (message: ChatMessage, helpful: boolean) => {
    const next = message.helpful === helpful ? null : helpful;
    const previous = message.helpful ?? null;
    const setHelpful = (value: boolean | null) =>
      setMessages((current) => current.map((item) => (item.id === message.id ? { ...item, helpful: value } : item)));
    setHelpful(next);
    try {
      await api.chat.rateReply(message.id, next);
    } catch {
      setHelpful(previous);
    }
  };

  const sendMessage = async (text: string) => {    const clean = text.trim();
    if (!clean || sending) return;
    // "Save my history" and "Open my history" are handled here and never sent to the companion.
    if (SAVE_COMMAND.test(clean) || OPEN_COMMAND.test(clean)) {
      setInput('');
      if (SAVE_COMMAND.test(clean)) openSaveHistory();
      else openRestoreHistory();
      return;
    }
    if (dictation.listening) dictation.stop();
    speaker.stop();
    if (autoVoice) speaker.unlock();
    setSending(true);
    setError('');

    // Show the message straight away; it is replaced by the saved copy when the reply arrives.
    const tempId = `pending-${Date.now()}`;
    setMessages((current) => [
      ...current,
      { id: tempId, role: 'user', text: clean, language, createdAt: new Date().toISOString() }
    ]);
    setInput('');

    try {
      let sessionId = activeId;
      if (!sessionId) {
        const session = await createSession();
        if (!session) throw new Error('session');
        sessionId = session.id;
      }
      const response = await api.chat.send(sessionId, { text: clean, language });
      setMessages((current) => [...current.filter((message) => message.id !== tempId), response.userMessage, response.reply]);
      if (autoVoice) speaker.speak(response.reply.id, spokenText(response.reply));
      setRisk(response.risk);
      setContacts(response.risk.level === 'high' || response.risk.level === 'crisis' ? response.crisisContacts || [] : []);
      setSessions((current) =>
        current.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                title: response.sessionTitle || session.title,
                updatedAt: new Date().toISOString(),
                lastRiskLevel: response.risk.level,
                escalated: response.risk.level === 'high' || response.risk.level === 'crisis'
              }
            : session
        )
      );
      void api.research.track({
        event: 'chat_message',
        feature: 'companion',
        language,
        riskLevel: response.risk.level
      });
    } catch (sendError) {
      // Nothing is lost: the text goes back into the box so it can be sent again.
      setMessages((current) => current.filter((message) => message.id !== tempId));
      setInput(clean);
      setError(getApiError(sendError, t('chatError')));
    } finally {
      freshSessionId.current = null;
      setSending(false);
    }
  };

  const confirmDelete = async () => {
    const target = pendingDelete;
    if (!target) return;
    setPendingDelete(null);
    try {
      await api.chat.remove(target.id);
      const remaining = sessions.filter((session) => session.id !== target.id);
      setSessions(remaining);
      if (activeId === target.id) {
        setActiveId(remaining[0]?.id || null);
        if (!remaining[0]) {
          setMessages([]);
          setRisk(null);
          setContacts([]);
        }
      }
    } catch {
      setError(t('errorGeneric'));
    }
  };

  const showRiskBanner = risk && (risk.level === 'high' || risk.level === 'crisis');
  const bannerText = risk?.level === 'crisis' ? t('riskBannerCrisis') : t('riskBannerHigh');
  const lastAssistantId = [...messages].reverse().find((message) => message.role === 'assistant')?.id;
  // After a couple of messages, a guest is offered to keep the conversation (never during a crisis).
  const showSaveNudge =
    Boolean(user?.anonymous) &&
    !saved &&
    !nudgeDismissed &&
    !sending &&
    !showRiskBanner &&
    messages.filter((message) => message.role === 'user' && !message.id.startsWith('pending-')).length >= 2;
  const remaining = MAX_LENGTH - input.length;
  const activeSession = sessions.find((session) => session.id === activeId);

  const groupedSessions = (['conversationsToday', 'conversationsYesterday', 'conversationsEarlier'] as SessionGroup[])
    .map((group) => ({ group, items: sessions.filter((session) => groupOf(session.updatedAt) === group) }))
    .filter(({ items }) => items.length > 0);

  const dayLabel = (dateString?: string) => {
    const group = groupOf(dateString);
    if (group !== 'conversationsEarlier') return t(group);
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...(date.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {})
    });
  };

  const formatTime = (dateString?: string) =>
    dateString ? new Date(dateString).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <div>
      <PageHeader
        eyebrow={t('aiCompanion')}
        title={t('chatTitle')}
        subtitle={t('chatSubtitle')}
        action={
          <button type="button" className="btn-primary hidden lg:inline-flex" onClick={startNewConversation}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t('newConversation')}
          </button>
        }
      />

      <div className="relative grid h-[calc(100dvh-7rem)] min-h-[520px] overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-card lg:grid-cols-[280px_1fr]">
        {/* Conversation list: a column on large screens, a slide-in drawer on smaller ones. */}
        <aside
          aria-label={t('conversations')}
          className={`absolute inset-y-0 left-0 z-30 flex w-72 max-w-[85%] flex-col border-r border-blue-100 bg-white transition-[transform,visibility] duration-300 lg:visible lg:static lg:z-auto lg:w-auto lg:max-w-none lg:translate-x-0 lg:bg-blue-50/40 ${
            sidebarOpen ? 'visible translate-x-0 shadow-2xl' : 'invisible -translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-blue-100 px-4 py-3">
            <h2 className="font-semibold text-navy-900">{t('conversations')}</h2>
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-full text-navy-700 hover:bg-blue-50 focus-ring lg:hidden"
              onClick={() => setSidebarOpen(false)}
              aria-label={t('close')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-3">
            <button type="button" className="btn-primary w-full justify-center" onClick={startNewConversation}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('newConversation')}
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-2 pb-3" aria-label={t('conversations')}>
            {loadingSessions ? (
              <div className="p-3">
                <Spinner label={t('loading')} />
              </div>
            ) : sessions.length === 0 ? (
              <p className="px-3 py-4 text-sm text-dusk">{t('noConversations')}</p>
            ) : (
              groupedSessions.map(({ group, items }) => (
                <div key={group} className="mb-3">
                  <p className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-[0.14em] text-dusk">{t(group)}</p>
                  <ul className="space-y-0.5">
                    {items.map((session) => {
                      const active = activeId === session.id;
                      return (
                        <li key={session.id} className="group relative">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveId(session.id);
                              setSidebarOpen(false);
                            }}
                            aria-current={active ? 'true' : undefined}
                            className={`w-full rounded-xl py-2.5 pl-3 pr-10 text-left transition focus-ring ${
                              active ? 'bg-white shadow-sm ring-1 ring-blue-200' : 'hover:bg-white/80'
                            }`}
                          >
                            <span className={`block truncate text-sm ${active ? 'font-semibold text-navy-900' : 'font-medium text-navy-700'}`}>
                              {session.title}
                            </span>
                            <span className="mt-1 flex items-center gap-2 text-xs text-dusk">
                              {group === 'conversationsEarlier'
                                ? session.updatedAt
                                  ? new Date(session.updatedAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' })
                                  : ''
                                : formatTime(session.updatedAt)}
                              {/* No risk labels here: model scores are for counsellors to review, not
                                  something to label a person's own conversations with. A gentle
                                  marker shows where support was offered. */}
                              {session.escalated && (
                                <span className="inline-flex items-center gap-1 text-rose-700">
                                  <LifeBuoy className="h-3 w-3" aria-hidden="true" />
                                  {t('supportOffered')}
                                </span>
                              )}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(session)}
                            aria-label={`${t('deleteConversation')}: ${session.title}`}
                            title={t('deleteConversation')}
                            className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-dusk transition hover:bg-rose-50 hover:text-rose-600 focus-ring lg:opacity-0 lg:focus:opacity-100 lg:group-hover:opacity-100"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </nav>
        </aside>

        {sidebarOpen && (
          <div className="absolute inset-0 z-20 bg-ink/40 lg:hidden" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
        )}

        <section className="flex min-h-0 min-w-0 flex-col" aria-label={t('aiCompanion')}>
          <div className="flex items-center gap-3 border-b border-blue-100 px-3 py-2.5 sm:px-5">
            <button
              type="button"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue-100 text-navy-700 hover:bg-blue-50 focus-ring lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label={t('openConversations')}
            >
              <MessageCircle className="h-5 w-5" />
            </button>
            <CompanionAvatar size="h-10 w-10" />
            <div className="min-w-0 flex-1">
              <p className="flex min-w-0 items-baseline gap-2">
                <span className="font-semibold text-navy-900">{t('companionName')}</span>
                {activeSession && !DEFAULT_TITLES.includes(activeSession.title) && (
                  <span className="hidden truncate text-sm text-dusk sm:inline">{activeSession.title}</span>
                )}
              </p>
              <p className="mt-0.5 flex items-center gap-2 text-xs text-dusk">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-green-500" aria-hidden="true" />
                  <span className="truncate">{t('companionOnline')}</span>
                </span>
                <span className="hidden shrink-0 items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 sm:inline-flex">
                  <EyeOff className="h-3 w-3" aria-hidden="true" />
                  {t('private')}
                </span>
              </p>
            </div>
            <SaveHistoryButton compact />
            <button type="button" className="btn-danger shrink-0 px-3 py-2" onClick={openCrisis}>
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t('crisisButton')}</span>
              <span className="sr-only sm:hidden">{t('crisisButton')}</span>
            </button>
          </div>

          <div className="relative min-h-0 flex-1">
          <div
            ref={scrollRef}
            onScroll={(event) => {
              const box = event.currentTarget;
              setAwayFromBottom(box.scrollHeight - box.scrollTop - box.clientHeight > 240);
            }}
            className="h-full overflow-y-auto bg-gradient-to-b from-blue-50/40 to-white px-3 py-5 sm:px-6"
          >
            {loadingMessages ? (
              <div className="flex h-full items-center justify-center">
                <Spinner label={t('loading')} />
              </div>
            ) : messages.length === 0 ? (
              <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center py-6 text-center">
                <CompanionAvatar size="mx-auto h-16 w-16" />
                <h2 className="mt-5 font-display text-2xl text-navy-900 sm:text-3xl">{t('chatEmptyTitle')}</h2>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-dusk sm:text-base">{t('chatEmptyText')}</p>

                <ul className="mx-auto mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs font-medium text-navy-700">
                  {[
                    { icon: HeartHandshake, text: t('chatPromiseListen') },
                    { icon: EyeOff, text: t('chatPromisePrivate') },
                    { icon: LifeBuoy, text: t('chatPromiseHuman') }
                  ].map(({ icon: Icon, text }) => (
                    <li key={text} className="flex items-center gap-1.5">
                      <Icon className="h-4 w-4 text-blue-600" aria-hidden="true" />
                      {text}
                    </li>
                  ))}
                </ul>

                {user?.anonymous && (
                  <p className="mt-5 text-sm text-dusk">
                    {t('savedBefore')}{' '}
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-semibold text-blue-700 underline-offset-2 hover:underline focus-ring"
                      onClick={openRestoreHistory}
                    >
                      <History className="h-4 w-4" aria-hidden="true" />
                      {t('openHistory')}
                    </button>
                  </p>
                )}

                <p className="mb-3 mt-8 text-left text-sm font-semibold text-navy-900">{t('chatStartersLabel')}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {starters.map(({ icon: Icon, topic, text }) => (
                    <button
                      key={topic}
                      type="button"
                      disabled={sending}
                      className="group flex items-start gap-3 rounded-2xl border border-blue-100 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-card focus-ring disabled:opacity-60"
                      onClick={() => void sendMessage(text[language])}
                    >
                      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 transition-transform group-hover:scale-110" aria-hidden="true" />
                      <span>
                        <span className="block text-xs font-bold uppercase tracking-wide text-blue-700">{t(topic)}</span>
                        <span className="mt-1 block text-sm leading-relaxed text-ink">{text[language]}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl" role="log" aria-live="polite" aria-label={t('conversations')}>
                {messages.map((message, index) => {
                  const mine = message.role === 'user';
                  const pending = message.id.startsWith('pending-');
                  const previous = messages[index - 1];
                  const next = messages[index + 1];
                  const newDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
                  // Messages from the same sender a few minutes apart read as one block:
                  // one avatar at the top, one time at the bottom.
                  const startsRun = newDay || !sameRun(previous, message);
                  const endsRun = !next || dayKey(next.createdAt) !== dayKey(message.createdAt) || !sameRun(message, next);
                  return (
                    <div key={message.id}>
                      {newDay && (
                        <div className="my-5 flex items-center gap-3 first:mt-0" role="separator">
                          <span className="h-px flex-1 bg-blue-100" />
                          <span className="rounded-full border border-blue-100 bg-white px-3 py-1 text-xs font-semibold text-dusk">
                            {dayLabel(message.createdAt)}
                          </span>
                          <span className="h-px flex-1 bg-blue-100" />
                        </div>
                      )}
                    <div className={`flex items-start gap-2.5 animate-fade-up ${mine ? 'justify-end' : 'justify-start'} ${startsRun ? 'mt-5 first:mt-0' : 'mt-1.5'}`}>
                      {!mine && (startsRun ? <CompanionAvatar size="mt-0.5 h-8 w-8" /> : <span className="w-8 shrink-0" aria-hidden="true" />)}
                      <div className={`flex max-w-[85%] flex-col sm:max-w-[75%] ${mine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed sm:text-[15px] ${
                            mine
                              ? `rounded-br-md bg-blue-600 text-white shadow-md shadow-blue-600/20 ${pending ? 'opacity-70' : ''}`
                              : 'rounded-bl-md border border-blue-100 bg-white text-ink shadow-card'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{message.text}</p>
                          {!mine && message.safetyNotice && (
                            <p className="mt-3 rounded-xl border border-gold-200 bg-gold-50 px-3 py-2 text-xs leading-relaxed text-navy-900">
                              <span className="font-semibold">{t('safetyNoticeLabel')}: </span>
                              {message.safetyNotice}
                            </p>
                          )}
                        </div>
                        {mine
                          ? endsRun && <span className="mt-1 px-1 text-xs text-dusk">{formatTime(message.createdAt)}</span>
                          : (
                              <div className="mt-0.5 flex items-center gap-1">
                                {speaker.supported && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      speaker.speakingId === message.id ? speaker.stop() : speaker.speak(message.id, spokenText(message))
                                    }
                                    aria-pressed={speaker.speakingId === message.id}
                                    aria-label={speaker.speakingId === message.id ? t('voiceReplyStop') : t('voiceReply')}
                                    title={speaker.speakingId === message.id ? t('voiceReplyStop') : t('voiceReply')}
                                    className={`flex h-9 w-9 items-center justify-center rounded-full transition focus-ring ${
                                      speaker.speakingId === message.id ? 'bg-blue-100 text-blue-700' : 'text-dusk hover:bg-blue-50 hover:text-blue-700'
                                    }`}
                                  >
                                    {speaker.speakingId === message.id ? (
                                      <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                                    ) : (
                                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                                    )}
                                  </button>
                                )}
                                {endsRun && <span className="px-1 text-xs text-dusk">{formatTime(message.createdAt)}</span>}
                                {/^[a-f\d]{24}$/i.test(message.id) && (
                                  <div className="ml-1 flex items-center" role="group" aria-label={t('replyHelpfulQuestion')}>
                                    {([true, false] as const).map((value) => {
                                      const Icon = value ? ThumbsUp : ThumbsDown;
                                      const chosen = message.helpful === value;
                                      const label = value ? t('replyHelpfulYes') : t('replyHelpfulNo');
                                      return (
                                        <button
                                          key={String(value)}
                                          type="button"
                                          onClick={() => void rateReply(message, value)}
                                          aria-pressed={chosen}
                                          aria-label={label}
                                          title={label}
                                          className={`flex h-9 w-9 items-center justify-center rounded-full transition focus-ring ${
                                            chosen ? 'bg-blue-100 text-blue-700' : 'text-dusk hover:bg-blue-50 hover:text-blue-700'
                                          }`}
                                        >
                                          <Icon className={`h-4 w-4 ${chosen ? 'fill-current' : ''}`} aria-hidden="true" />
                                        </button>
                                      );
                                    })}
                                    {message.helpful != null && message.id === lastAssistantId && (
                                      <span className="px-1 text-xs text-dusk" role="status">{t('replyHelpfulThanks')}</span>
                                    )}
                                  </div>
                                )}                              </div>
                            )}
                        {/* Quick replies belong to the latest answer only; older ones would be out of context. */}
                        {!mine && message.id === lastAssistantId && message.suggestions && message.suggestions.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {message.suggestions.map((suggestion) => (
                              <button
                                key={suggestion}
                                type="button"
                                disabled={sending}
                                onClick={() => void sendMessage(suggestion)}
                                className="min-h-[40px] rounded-full border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-700 transition hover:border-blue-400 hover:bg-blue-50 focus-ring disabled:opacity-50"
                              >
                                {suggestion}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    </div>
                  );
                })}

                {sending && (
                  <div className="mt-5">
                    <TypingIndicator label={t('companionWriting')} />
                  </div>
                )}

                {showRiskBanner && (
                  <div className="mt-5">
                  <Alert tone={risk?.level === 'crisis' ? 'danger' : 'warning'} title={t('safetyNote')}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm">{bannerText}</p>
                      <button type="button" className="btn-danger shrink-0" onClick={openCrisis}>
                        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                        {t('showCrisisContacts')}
                      </button>
                    </div>
                    <div className="mt-3 flex flex-col gap-2 border-t border-black/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm">{t('riskBannerCounsellor')}</p>
                      <Link to="/counselling" className="btn-secondary shrink-0">
                        <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                        {t('talkToCounsellor')}
                      </Link>
                    </div>
                  </Alert>
                  </div>
                )}
                {contacts.length > 0 && (
                  <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50/60 p-4 animate-fade-up">
                    <p className="mb-3 font-display text-xl text-rose-900">{t('crisisPanelTitle')}</p>
                    <CrisisContactCards contacts={contacts} compact />
                  </div>
                )}
                {showSaveNudge && (
                  <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 animate-fade-up sm:flex-row sm:items-center">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-blue-600 shadow-sm">
                      <Save className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-navy-900">{t('saveNudgeTitle')}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-dusk">{t('saveNudgeText')}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        className="rounded-full px-3 py-2 text-xs font-semibold text-dusk transition hover:bg-white focus-ring"
                        onClick={() => {
                          localStorage.setItem(NUDGE_KEY, 'dismissed');
                          setNudgeDismissed(true);
                        }}
                      >
                        {t('notNow')}
                      </button>
                      <button type="button" className="btn-primary px-4 py-2 text-xs" onClick={openSaveHistory}>
                        <Save className="h-4 w-4" aria-hidden="true" />
                        {t('saveHistory')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          {awayFromBottom && messages.length > 0 && (
            <button
              type="button"
              onClick={() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })}
              className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-blue-200 bg-white px-4 py-2 text-xs font-semibold text-blue-700 shadow-lg shadow-blue-900/10 transition hover:bg-blue-50 focus-ring animate-fade-up"
            >
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
              {t('jumpToLatest')}
            </button>
          )}
          </div>

          <div className="border-t border-blue-100 bg-white p-3 sm:px-5 sm:py-4">
            {error && (
              <div role="alert" className="mx-auto mb-3 flex max-w-3xl items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="flex-1">{error}</span>
                <button type="button" onClick={() => setError('')} aria-label={t('close')} className="rounded-full p-0.5 hover:bg-rose-100 focus-ring">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <form
              className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-blue-200 bg-white p-1.5 pl-4 shadow-sm transition focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100"
              onSubmit={(event) => {
                event.preventDefault();
                void sendMessage(input);
              }}
            >
              <label htmlFor="chat-input" className="sr-only">
                {t('chatPlaceholder')}
              </label>
              <textarea
                id="chat-input"
                ref={textareaRef}
                className="max-h-[180px] min-h-[44px] flex-1 resize-none border-0 bg-transparent py-2.5 text-[15px] leading-relaxed text-ink outline-none placeholder:text-dusk/70"
                rows={1}
                maxLength={MAX_LENGTH}
                placeholder={dictation.listening ? t('voiceListening') : t('chatPlaceholder')}
                value={input}
                onChange={(event) => {
                  // Typing takes over from dictation, so the next words heard cannot overwrite it.
                  if (dictation.listening) dictation.stop();
                  setInput(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void sendMessage(input);
                  }
                }}
              />
              {dictation.supported && (
                <button
                  type="button"
                  onClick={toggleDictation}
                  disabled={sending}
                  aria-pressed={dictation.listening}
                  aria-label={dictation.listening ? t('voiceInputStop') : t('voiceInputStart')}
                  title={dictation.listening ? t('voiceInputStop') : t('voiceInputStart')}
                  className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition focus-ring disabled:opacity-50 ${
                    dictation.listening ? 'bg-rose-50 text-rose-600' : 'text-navy-700 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  {dictation.listening && (
                    <span
                      className="absolute inset-1 rounded-xl ring-2 ring-rose-300 animate-pulse motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  )}
                  {dictation.listening ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-5 w-5" />}
                </button>
              )}
              <button
                type="submit"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700 focus-ring disabled:cursor-not-allowed disabled:bg-blue-200 disabled:shadow-none"
                disabled={sending || !input.trim()}
                aria-label={t('send')}
              >
                <ArrowUp className="h-5 w-5" />
              </button>
            </form>
            <div className="mx-auto mt-2 flex max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-xs text-dusk">
              <span>{t('chatDisclaimer')}</span>
              {dictation.listening && (
                <span className="sr-only" aria-live="polite">
                  {t('voiceListening')}
                </span>
              )}
              {speaker.supported && (
                <button
                  type="button"
                  onClick={toggleAutoVoice}
                  aria-pressed={autoVoice}
                  className={`-my-1 inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 font-semibold transition focus-ring ${
                    autoVoice ? 'bg-blue-50 text-blue-700' : 'text-dusk hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  {autoVoice ? <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> : <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />}
                  {autoVoice ? t('autoVoiceRepliesOn') : t('autoVoiceRepliesOff')}
                </button>
              )}
              {remaining < 500 ? (
                <span className={remaining < 100 ? 'font-semibold text-rose-700' : ''} aria-live="polite">
                  {remaining} {t('charactersLeft')}
                </span>
              ) : (
                <span className="hidden sm:inline">{t('chatComposerHint')}</span>
              )}
            </div>
          </div>
        </section>
      </div>

      <Modal open={pendingDelete !== null} onClose={() => setPendingDelete(null)} title={t('deleteConversation')}>
        <p className="text-sm leading-relaxed text-ink">{t('confirmDeleteConversation')}</p>
        {pendingDelete && <p className="mt-2 truncate text-sm font-semibold text-navy-900">“{pendingDelete.title}”</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => setPendingDelete(null)}>
            {t('cancel')}
          </button>
          <button type="button" className="btn-danger" onClick={() => void confirmDelete()}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {t('delete')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
