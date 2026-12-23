import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, EyeOff, Pin, RefreshCw } from 'lucide-react';
import { api, getApiErrorCode } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import type { GroupMe } from '../../types';
import type { TranslationKey } from '../../i18n/translations';
import { Modal } from '../ui';
import { NicknameAvatar } from './NicknameAvatar';

const ALIAS_ERRORS: Record<string, TranslationKey> = {
  alias_length: 'aliasErrorLength',
  alias_characters: 'aliasErrorCharacters',
  alias_reserved: 'aliasErrorReserved',
  alias_not_kind: 'aliasErrorNotKind',
  alias_taken: 'aliasErrorTaken'
};

/**
 * Choose the name you keep in one group: tap an idea, shuffle for more, or write your own.
 * Joining here also lets the person pin the group in the same step.
 */
export function GroupNameModal({
  open,
  slug,
  me,
  onClose,
  onSaved
}: {
  open: boolean;
  slug: string;
  me: GroupMe | null;
  onClose: () => void;
  onSaved: (me: GroupMe) => void;
}) {
  const { t, language } = useLanguage();
  const joined = Boolean(me?.joined);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [pin, setPin] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);

  const shuffle = useCallback(async () => {
    try {
      setIdeas(await api.communities.nameIdeas(slug, language));
    } catch {
      setIdeas([]);
    }
  }, [slug, language]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setConfirmLeave(false);
    setPin(Boolean(me?.pinned));
    setName(me?.alias ?? '');
    void shuffle();
    // Reset only when the window opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Not joined and nothing typed: the first idea is picked, so one tap on Join is enough.
  useEffect(() => {
    if (open && !joined && !name && ideas[0]) setName(ideas[0]);
  }, [open, joined, name, ideas]);

  const save = async () => {
    const alias = name.trim().replace(/\s+/g, ' ');
    if (!alias) return;
    setSaving(true);
    setError('');
    try {
      const saved = await api.communities.setMembership(slug, {
        alias: alias === me?.alias ? undefined : alias,
        pinned: pin,
        language
      });
      onSaved(saved);
      onClose();
    } catch (saveError) {
      setError(t(ALIAS_ERRORS[getApiErrorCode(saveError) ?? ''] ?? 'errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  const leave = async () => {
    setSaving(true);
    try {
      onSaved(await api.communities.leave(slug));
      onClose();
    } catch {
      setError(t('errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  const preview = name.trim() || '?';

  return (
    <Modal open={open} onClose={onClose} title={joined ? t('groupNameTitle') : t('groupJoinTitle')}>
      <div className="flex items-center gap-3 rounded-2xl bg-blue-50/70 p-3">
        <NicknameAvatar alias={preview} size="lg" />
        <div className="min-w-0">
          <p className="truncate font-display text-lg text-navy-900">{preview}</p>
          <p className="flex items-center gap-1 text-xs text-navy-700">
            <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('groupNameIntro')}
          </p>
        </div>
      </div>

      {me?.temporary && (
        <p className="mt-2 rounded-xl bg-gold-50 px-3 py-2 text-xs leading-relaxed text-navy-800">
          {t('tempNameNote').replace('{minutes}', String(me.idleMinutes ?? 35))}{' '}
          <Link to="/settings" className="font-semibold text-blue-700 underline underline-offset-2" onClick={onClose}>
            {t('tempNameSave')}
          </Link>
        </p>
      )}

      <div className="mt-4 flex items-center justify-between">
        <p className="text-sm font-semibold text-navy-900">{t('groupNameIdeas')}</p>
        <button
          type="button"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 focus-ring"
          onClick={() => void shuffle()}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          {t('groupNameShuffle')}
        </button>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {ideas.map((idea) => {
          const chosen = idea === name;
          return (
            <button
              key={idea}
              type="button"
              aria-pressed={chosen}
              onClick={() => setName(idea)}
              className={`inline-flex min-h-[36px] items-center gap-1 rounded-full border px-3 text-sm font-medium transition focus-ring ${
                chosen ? 'border-blue-700 bg-blue-700 text-white' : 'border-blue-100 bg-white text-navy-800 hover:border-blue-300 hover:bg-blue-50'
              }`}
            >
              {chosen && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              {idea}
            </button>
          );
        })}
      </div>

      <label className="mt-4 block text-sm font-semibold text-navy-900" htmlFor="group-name">
        {t('groupNameOwn')}
      </label>
      <input
        id="group-name"
        className="input mt-1.5"
        maxLength={24}
        value={name}
        autoComplete="off"
        onChange={(event) => setName(event.target.value)}
        aria-describedby="group-name-error"
      />
      {error && (
        <p id="group-name-error" className="mt-1.5 text-sm font-medium text-rose-600" role="alert">
          {error}
        </p>
      )}

      <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-gold-200 bg-gold-50/60 p-3 text-sm text-navy-900">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600" checked={pin} onChange={(event) => setPin(event.target.checked)} />
        <span>
          <span className="flex items-center gap-1 font-semibold">
            <Pin className="h-3.5 w-3.5" aria-hidden="true" />
            {t('pinGroupLabel')}
          </span>
          <span className="block text-xs text-navy-700">{t('pinGroupHint')}</span>
        </span>
      </label>

      <button type="button" className="btn-primary mt-4 w-full" disabled={saving || !name.trim()} onClick={() => void save()}>
        <Check className="h-4 w-4" aria-hidden="true" />
        {saving ? t('loading') : joined ? t('groupNameSave') : t('groupNameJoin')}
      </button>

      {joined && (
        <div className="mt-3 text-center">
          {confirmLeave ? (
            <p className="text-xs leading-relaxed text-navy-700">
              {t('leaveGroupHint')}{' '}
              <button type="button" className="font-semibold text-rose-700 underline underline-offset-2" onClick={() => void leave()}>
                {t('leaveGroup')}
              </button>
            </p>
          ) : (
            <button type="button" className="min-h-[36px] text-xs font-semibold text-dusk hover:text-rose-700" onClick={() => setConfirmLeave(true)}>
              {t('leaveGroup')}
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}
