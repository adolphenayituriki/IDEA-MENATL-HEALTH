import { useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Feather,
  LifeBuoy,
  Lock,
  PenLine,
  Plus,
  Search,
  Shuffle,
  Trash2,
  X
} from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../i18n/translations';
import type { JournalEntry, JournalPrompt, RiskInfo } from '../types';
import { Alert, EmptyState, Modal, PageHeader, Spinner } from '../components/ui';
import { SaveHistoryButton } from '../context/SaveHistoryContext';

const FREE_WRITE_ID = 'free-write';
const MAX_LENGTH = 8000;
const MAX_TAGS = 8;

const moods: Array<{ value: number; face: string; label: TranslationKey }> = [
  { value: 1, face: '😞', label: 'moodVeryLow' },
  { value: 2, face: '😕', label: 'moodLow' },
  { value: 3, face: '😐', label: 'moodOkay' },
  { value: 4, face: '🙂', label: 'moodGood' },
  { value: 5, face: '😄', label: 'moodVeryGood' }
];

const faceFor = (value?: number | null) => moods.find((mood) => mood.value === value);

/** One saved entry: long text is folded so the list stays easy to scan. */
function EntryCard({
  entry,
  onDelete,
  onTag
}: {
  entry: JournalEntry;
  onDelete: () => void;
  onTag: (tag: string) => void;
}) {
  const { t, locale } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const mood = faceFor(entry.mood);
  const long = entry.content.length > 320 || entry.content.split('\n').length > 5;
  const date = entry.createdAt ? new Date(entry.createdAt) : null;
  const supportOffered = entry.risk?.level === 'high' || entry.risk?.level === 'crisis';

  return (
    <article className="group rounded-2xl border border-blue-100 bg-white p-4 shadow-sm transition hover:border-blue-200 hover:shadow-card sm:p-5">
      <header className="flex items-start gap-3">
        {date && (
          <div className="flex w-12 shrink-0 flex-col items-center rounded-xl border border-blue-100 py-1.5 text-center">
            <span className="text-xs font-bold uppercase tracking-wide text-blue-700">
              {date.toLocaleDateString(locale, { month: 'short' })}
            </span>
            <span className="font-display text-xl leading-tight text-navy-900">{date.getDate()}</span>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs text-dusk">
            {date?.toLocaleDateString(locale, { weekday: 'long' })}
            {date && ` · ${date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}`}
          </p>
          {entry.promptId !== FREE_WRITE_ID && (
            <p className="mt-1 text-sm font-semibold leading-snug text-navy-900">{entry.prompt}</p>
          )}
          {mood && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-navy-700">
              <span aria-hidden="true" className="text-base leading-none">
                {mood.face}
              </span>
              {t(mood.label)}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onDelete}
          aria-label={t('deleteEntry')}
          title={t('deleteEntry')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-dusk transition hover:bg-rose-50 hover:text-rose-600 focus-ring sm:opacity-0 sm:focus:opacity-100 sm:group-hover:opacity-100"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </header>

      <p
        className={`mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink ${
          long && !expanded ? 'line-clamp-5' : ''
        }`}
      >
        {entry.content}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          className="mt-1 text-sm font-semibold text-blue-700 hover:underline focus-ring"
          aria-expanded={expanded}
        >
          {expanded ? t('journalShowLess') : t('journalReadMore')}
        </button>
      )}

      {(entry.tags.length > 0 || supportOffered) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {entry.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onTag(tag)}
              className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 transition hover:bg-blue-100 focus-ring"
            >
              #{tag}
            </button>
          ))}
          {/* Model scores are for counsellors to review; the writer only sees that help was offered. */}
          {supportOffered && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
              <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
              {t('supportOffered')}
            </span>
          )}
        </div>
      )}
    </article>
  );
}

export function JournalPage() {
  const { t, language, locale } = useLanguage();
  const { openCrisis } = useOutletContext<{ openCrisis: () => void }>();
  const [prompts, setPrompts] = useState<JournalPrompt[]>([]);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [promptIndex, setPromptIndex] = useState(0);
  const [freeWrite, setFreeWrite] = useState(false);
  const [content, setContent] = useState('');
  const [mood, setMood] = useState<number | undefined>();
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [risk, setRisk] = useState<RiskInfo | null>(null);
  const [query, setQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState<JournalEntry | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const guidedPrompts = useMemo(() => prompts.filter((prompt) => prompt.id !== FREE_WRITE_ID), [prompts]);
  const freePrompt = prompts.find((prompt) => prompt.id === FREE_WRITE_ID);
  const currentPrompt = freeWrite && freePrompt ? freePrompt : guidedPrompts[promptIndex];

  // Entries load once. Changing language only swaps the prompts, quietly, so what is written stays on screen.
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    api.journal
      .list()
      .then(setEntries)
      .catch(() => setError(tRef.current('errorGeneric')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    api.journal
      .prompts(language)
      .then((promptList) => active && setPrompts(promptList))
      .catch(() => active && setError(tRef.current('errorGeneric')));
    return () => {
      active = false;
    };
  }, [language]);

  // The writing area grows with the text so the whole entry stays visible.
  useEffect(() => {
    const box = textareaRef.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.max(box.scrollHeight, 220)}px`;
  }, [content]);

  // Warn before closing the tab with unsaved writing.
  useEffect(() => {
    if (!content.trim()) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [content]);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 4000);
    return () => window.clearTimeout(timer);
  }, [saved]);

  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  const addTag = (raw: string) => {
    const tag = raw.trim().replace(/^#/, '').toLowerCase().slice(0, 32);
    if (!tag || tags.includes(tag) || tags.length >= MAX_TAGS) return;
    setTags((current) => [...current, tag]);
  };

  const tagIdeas = t('journalTagIdeas')
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag && !tags.includes(tag));

  const saveEntry = async () => {
    if (!currentPrompt || !content.trim() || saving) return;
    setSaving(true);
    setError('');
    setSaved(false);
    const pendingTag = tagDraft.trim();
    const finalTags = pendingTag && !tags.includes(pendingTag.toLowerCase()) ? [...tags, pendingTag.toLowerCase()] : tags;
    try {
      const result = await api.journal.create({
        promptId: currentPrompt.id,
        content,
        mood,
        tags: finalTags.slice(0, MAX_TAGS),
        language
      });
      setEntries((current) => [result.entry, ...current]);
      setContent('');
      setMood(undefined);
      setTags([]);
      setTagDraft('');
      setRisk(result.risk);
      setSaved(true);
      void api.research.track({ event: 'journal_created', feature: 'journal', language, riskLevel: result.risk.level });
    } catch (saveError) {
      setError(getApiError(saveError, t('errorGeneric')));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    const target = pendingDelete;
    if (!target) return;
    setPendingDelete(null);
    try {
      await api.journal.remove(target.id);
      setEntries((current) => current.filter((entry) => entry.id !== target.id));
    } catch {
      setError(t('errorGeneric'));
    }
  };

  const filteredEntries = useMemo(() => {
    const needle = query.trim().toLowerCase().replace(/^#/, '');
    if (!needle) return entries;
    return entries.filter(
      (entry) =>
        entry.content.toLowerCase().includes(needle) ||
        entry.prompt.toLowerCase().includes(needle) ||
        entry.tags.some((tag) => tag.toLowerCase().includes(needle))
    );
  }, [entries, query]);

  // Entries are grouped under month headings ("December 2026").
  const groupedEntries = useMemo(() => {
    const groups: Array<{ label: string; items: JournalEntry[] }> = [];
    for (const entry of filteredEntries) {
      const label = entry.createdAt
        ? new Date(entry.createdAt).toLocaleDateString(locale, { month: 'long', year: 'numeric' })
        : '';
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.items.push(entry);
      else groups.push({ label, items: [entry] });
    }
    return groups;
  }, [filteredEntries, locale]);

  const stats = useMemo(() => {
    const weekAgo = Date.now() - 7 * 86400000;
    const thisWeek = entries.filter((entry) => entry.createdAt && new Date(entry.createdAt).getTime() >= weekAgo).length;
    const withMood = entries.slice(0, 14).filter((entry) => entry.mood);
    const average = withMood.length
      ? Math.round(withMood.reduce((sum, entry) => sum + (entry.mood || 0), 0) / withMood.length)
      : undefined;
    return { thisWeek, average: faceFor(average) };
  }, [entries]);

  const today = new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div>
      <PageHeader eyebrow={t('navJournal')} title={t('journalTitle')} subtitle={t('journalSubtitle')} action={<SaveHistoryButton />} />

      <div className="grid items-start gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <form
          className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-card xl:sticky xl:top-24"
          onSubmit={(event) => {
            event.preventDefault();
            void saveEntry();
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-blue-100 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5">
              <PenLine className="h-5 w-5 text-blue-600" aria-hidden="true" />
              <div>
                <h2 className="font-semibold text-navy-900">{t('journalNewEntry')}</h2>
                <p className="text-xs capitalize text-dusk">{today}</p>
              </div>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-dusk">
              <Lock className="h-3.5 w-3.5 text-green-700" aria-hidden="true" />
              <span className="max-w-[16rem]">{t('journalPrivacyNote')}</span>
            </p>
          </div>

          {loading ? (
            <div className="p-6">
              <Spinner label={t('loading')} />
            </div>
          ) : (
            <div className="p-4 sm:p-6">
              {freePrompt && (
                <div role="group" aria-label={t('promptsTitle')} className="mb-4 inline-flex rounded-full border border-blue-100 bg-blue-50/60 p-1">
                  {[
                    { free: false, label: t('journalGuided'), icon: PenLine },
                    { free: true, label: t('journalFreeWrite'), icon: Feather }
                  ].map(({ free, label, icon: Icon }) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={freeWrite === free}
                      onClick={() => setFreeWrite(free)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition focus-ring ${
                        freeWrite === free ? 'bg-white text-blue-700 shadow-sm' : 'text-navy-700 hover:text-blue-700'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {/* The question being answered, shown large so it guides the writing. */}
              <div className="rounded-2xl bg-gradient-to-br from-blue-50 via-white to-gold-50 p-4 sm:p-5">
                {freeWrite ? (
                  <p className="font-display text-lg leading-snug text-navy-900 sm:text-xl">{t('journalFreeWriteHint')}</p>
                ) : (
                  <>
                    <p className="font-display text-lg leading-snug text-navy-900 sm:text-xl" aria-live="polite">
                      {currentPrompt?.prompt}
                    </p>
                    {guidedPrompts.length > 1 && (
                      <div className="mt-3 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPromptIndex((index) => (index - 1 + guidedPrompts.length) % guidedPrompts.length)}
                          className="flex h-11 w-11 items-center justify-center rounded-full text-navy-700 transition hover:bg-white focus-ring"
                          aria-label={t('journalPreviousPrompt')}
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <span className="min-w-[3rem] text-center text-xs font-semibold text-dusk">
                          {promptIndex + 1} / {guidedPrompts.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPromptIndex((index) => (index + 1) % guidedPrompts.length)}
                          className="flex h-11 w-11 items-center justify-center rounded-full text-navy-700 transition hover:bg-white focus-ring"
                          aria-label={t('journalAnotherPrompt')}
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPromptIndex((index) => {
                              const next = Math.floor(Math.random() * (guidedPrompts.length - 1));
                              return next >= index ? next + 1 : next;
                            })
                          }
                          className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold text-blue-700 transition hover:bg-white focus-ring"
                        >
                          <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('journalAnotherPrompt')}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>

              <label htmlFor="journal-content" className="sr-only">
                {currentPrompt?.prompt || t('entryPlaceholder')}
              </label>
              <textarea
                id="journal-content"
                ref={textareaRef}
                className="mt-4 block min-h-[220px] w-full resize-none rounded-xl border border-blue-100 bg-white px-4 py-3 text-[15px] leading-7 text-ink outline-none transition placeholder:text-dusk/70 focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
                placeholder={t('entryPlaceholder')}
                maxLength={MAX_LENGTH}
                value={content}
                onChange={(event) => {
                  setContent(event.target.value);
                  // A new entry has started: the button must offer to save it, not say "saved".
                  setSaved(false);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                    event.preventDefault();
                    void saveEntry();
                  }
                }}
              />
              <div className="mt-1.5 flex justify-between px-1 text-xs text-dusk">
                <span>
                  {words} {t('journalWords')}
                </span>
                <span className={MAX_LENGTH - content.length < 300 ? 'font-semibold text-rose-700' : ''}>
                  {content.length > 0 && MAX_LENGTH - content.length < 1000
                    ? `${MAX_LENGTH - content.length} ${t('charactersLeft')}`
                    : t('journalSaveHint')}
                </span>
              </div>

              <fieldset className="mt-5">
                <legend className="text-sm font-semibold text-navy-900">
                  {t('journalMoodQuestion')} <span className="font-normal text-dusk">({t('optional')})</span>
                </legend>
                <div className="mt-2 grid grid-cols-5 gap-2">
                  {moods.map((option) => {
                    const active = mood === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setMood(active ? undefined : option.value)}
                        className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2 transition focus-ring ${
                          active
                            ? 'border-blue-500 bg-blue-50 shadow-sm'
                            : 'border-blue-100 bg-white hover:border-blue-300 hover:bg-blue-50/50'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`text-2xl leading-none transition ${active ? 'scale-110' : mood ? 'opacity-50 grayscale' : ''}`}
                        >
                          {option.face}
                        </span>
                        <span className={`text-center text-xs leading-tight ${active ? 'font-semibold text-blue-700' : 'text-dusk'}`}>
                          {t(option.label)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="mt-5">
                <label htmlFor="journal-tags" className="text-sm font-semibold text-navy-900">
                  {t('tagsLabel')} <span className="font-normal text-dusk">({t('optional')})</span>
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-blue-100 bg-white px-2.5 py-2 transition focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100">
                  {tags.map((tag) => (
                    <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-blue-50 py-1 pl-2.5 pr-1 text-xs font-medium text-blue-700">
                      #{tag}
                      <button
                        type="button"
                        onClick={() => setTags((current) => current.filter((item) => item !== tag))}
                        className="rounded-full p-0.5 hover:bg-blue-100 focus-ring"
                        aria-label={`${t('removeTag')}: ${tag}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    id="journal-tags"
                    className="min-h-[36px] min-w-[8rem] flex-1 bg-transparent px-1 py-1 text-base outline-none sm:text-sm placeholder:text-dusk/70"
                    value={tagDraft}
                    disabled={tags.length >= MAX_TAGS}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (value.endsWith(',')) {
                        addTag(value.slice(0, -1));
                        setTagDraft('');
                      } else {
                        setTagDraft(value);
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        addTag(tagDraft);
                        setTagDraft('');
                      } else if (event.key === 'Backspace' && !tagDraft && tags.length) {
                        setTags((current) => current.slice(0, -1));
                      }
                    }}
                    placeholder={tags.length ? '' : t('journalTagAdd')}
                  />
                </div>
                {tagIdeas.length > 0 && tags.length < MAX_TAGS && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wide text-dusk">{t('journalSuggestedTags')}</span>
                    {tagIdeas.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => addTag(tag)}
                        className="inline-flex items-center gap-0.5 min-h-[40px] rounded-full border border-dashed border-blue-200 px-3 py-1.5 text-sm text-navy-700 transition hover:border-blue-400 hover:bg-blue-50 focus-ring"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        {tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {error && (
                <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  {error}
                </p>
              )}
              {risk && (risk.level === 'high' || risk.level === 'crisis') && (
                <div className="mt-4">
                  <Alert tone="danger" title={t('safetyNote')}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p>{risk.level === 'crisis' ? t('riskBannerCrisis') : t('riskBannerHigh')}</p>
                      <button type="button" className="btn-danger shrink-0" onClick={openCrisis}>
                        <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                        {t('showCrisisContacts')}
                      </button>
                    </div>
                  </Alert>
                </div>
              )}

              <button type="submit" className="btn-primary mt-5 w-full justify-center py-3" disabled={saving || !content.trim()}>
                {saved ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
                {saving ? t('loading') : saved ? t('journalSaved') : t('saveEntry')}
              </button>
              <p className="sr-only" aria-live="polite">
                {saved ? t('journalSaved') : ''}
              </p>
            </div>
          )}
        </form>

        <section aria-labelledby="journal-entries-title">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="journal-entries-title" className="font-display text-2xl text-navy-900">
              {t('entriesTitle')} <span className="text-base font-normal text-dusk">({entries.length})</span>
            </h2>
          </div>

          {entries.length > 0 && (
            <>
              <div className="mb-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-blue-100 bg-white p-3.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-dusk">{t('journalThisWeek')}</p>
                  <p className="mt-1 font-display text-2xl text-navy-900">{stats.thisWeek}</p>
                </div>
                <div className="rounded-2xl border border-blue-100 bg-white p-3.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-dusk">{t('journalAverageMood')}</p>
                  <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-navy-900">
                    {stats.average ? (
                      <>
                        <span aria-hidden="true" className="text-2xl leading-none">
                          {stats.average.face}
                        </span>
                        {t(stats.average.label)}
                      </>
                    ) : (
                      <span className="font-display text-2xl">–</span>
                    )}
                  </p>
                </div>
              </div>

              <label className="relative mb-4 block">
                <span className="sr-only">{t('journalSearch')}</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-dusk" aria-hidden="true" />
                <input
                  type="search"
                  className="input pl-9 pr-9"
                  placeholder={t('journalSearch')}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label={t('journalClearSearch')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-dusk hover:bg-blue-50 focus-ring"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </label>
            </>
          )}

          {loading ? (
            <Spinner label={t('loading')} />
          ) : entries.length === 0 ? (
            <EmptyState title={t('entriesTitle')} text={t('noEntries')} />
          ) : filteredEntries.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-blue-200 p-6 text-center text-sm text-dusk">{t('journalNoMatch')}</p>
          ) : (
            <div className="space-y-6">
              {groupedEntries.map((group) => (
                <div key={group.label}>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-dusk">{group.label}</h3>
                  <div className="space-y-3">
                    {group.items.map((entry) => (
                      <EntryCard key={entry.id} entry={entry} onDelete={() => setPendingDelete(entry)} onTag={(tag) => setQuery(tag)} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <Modal open={pendingDelete !== null} onClose={() => setPendingDelete(null)} title={t('journalDeleteTitle')}>
        <p className="text-sm leading-relaxed text-ink">{t('journalDeleteText')}</p>
        {pendingDelete && (
          <p className="mt-3 line-clamp-3 rounded-xl bg-blue-50/60 px-3 py-2 text-sm italic text-navy-700">{pendingDelete.content}</p>
        )}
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
