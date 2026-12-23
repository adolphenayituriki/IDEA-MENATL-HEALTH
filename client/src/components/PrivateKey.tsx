import { useEffect, useId, useState, type FormEvent } from 'react';
import axios from 'axios';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  LifeBuoy,
  Lock,
  LockKeyhole,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  TriangleAlert
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../i18n/translations';
import { Modal } from './ui';

type T = (key: TranslationKey) => string;

/** Same rule as the server: no repeated digit (1111) and no straight run (1234, 9876). */
function isWeakPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  const steps = [...pin].slice(1).map((digit, index) => Number(digit) - Number(pin[index]));
  return steps.every((step) => step === 1) || steps.every((step) => step === -1);
}

const validPin = (pin: string) => /^\d{4,6}$/.test(pin);

/** Turns the server's answer into a message in the user's language. */
function pinError(error: unknown, t: T): string {
  if (axios.isAxiosError(error)) {
    const code = error.response?.data?.code;
    if (code === 'wrong_pin') return t('pinWrong');
    if (code === 'invalid_key_or_pin') return t('keyWrong');
    if (code === 'pin_locked_out') return t('pinLockedOut');
    if (code === 'weak_pin') return t('pinWeak');
  }
  return t('errorGeneric');
}

/** Checks a new PIN and its confirmation; returns an error message or ''. */
function checkNewPin(pin: string, confirm: string, t: T): string {
  if (!validPin(pin)) return t('pinFormat');
  if (isWeakPin(pin)) return t('pinWeak');
  if (pin !== confirm) return t('pinMismatch');
  return '';
}

export function PinField({
  label,
  value,
  onChange,
  autoFocus = false,
  large = false
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  large?: boolean;
}) {
  const { t } = useLanguage();
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          // A password field keeps the digits hidden from anyone looking over the shoulder.
          type={visible ? 'text' : 'password'}
          inputMode="numeric"
          autoComplete="off"
          pattern="\d{4,6}"
          maxLength={6}
          autoFocus={autoFocus}
          className={`input pr-11 font-mono tracking-[0.4em] ${large ? 'py-3 text-center text-2xl' : 'text-lg'}`}
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
        />
        <button
          type="button"
          className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-dusk transition hover:bg-blue-50 hover:text-blue-700 focus-ring"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? t('hidePin') : t('showPin')}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

/** Shows a newly created key once, with copy and save, and asks the user to confirm they kept it. */
export function KeyRevealModal({ privateKey, onClose }: { privateKey: string | null; onClose: () => void }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setCopied(false);
    setSaved(false);
  }, [privateKey]);

  const copy = async () => {
    if (!privateKey) return;
    try {
      await navigator.clipboard.writeText(privateKey);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const download = () => {
    if (!privateKey) return;
    const blob = new Blob([`${t('keyFileText')}\n\n${privateKey}\n`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nzigira-private-key.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal open={Boolean(privateKey)} onClose={onClose} title={t('keyRevealTitle')} closeable={saved}>
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-dusk">{t('keyRevealText')}</p>
        <div className="rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/60 px-4 py-5 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">{t('keyLabel')}</p>
          <p className="mt-2 select-all break-words font-mono text-navy-900" data-private-key>
            {(() => {
              // New keys: "nzigira-" small, the six characters to remember big. Older keys show as they are.
              const match = privateKey?.match(/^(nzigira-|urumuri-)(.+)$/);
              return match ? (
                <>
                  <span className="text-lg font-semibold text-navy-500 sm:text-xl">{match[1]}</span>
                  <span className="text-3xl font-bold tracking-[0.12em] sm:text-4xl">{match[2]}</span>
                </>
              ) : (
                <span className="text-2xl font-bold tracking-wide sm:text-3xl">{privateKey}</span>
              );
            })()}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-navy-600">{t('keyRememberTip')}</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" className="btn-secondary w-full" onClick={() => void copy()}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? t('keyCopied') : t('keyCopy')}
          </button>
          <button type="button" className="btn-secondary w-full" onClick={download}>
            <Download className="h-4 w-4" />
            {t('keyDownload')}
          </button>
        </div>
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {t('keyNoReset')}
        </div>
        <label className="flex cursor-pointer items-start gap-3 text-sm font-medium text-ink">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600"
            checked={saved}
            onChange={(event) => setSaved(event.target.checked)}
          />
          {t('keySavedConfirm')}
        </label>
        <button type="button" className="btn-primary w-full" disabled={!saved} onClick={onClose}>
          {t('keyDone')}
        </button>
      </div>
    </Modal>
  );
}

/** Replaces the page while a PIN-protected account is locked on this device. */
export function LockScreen({ onCrisis }: { onCrisis: () => void }) {
  const { t } = useLanguage();
  const { unlock, logout } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!validPin(pin)) {
      setError(t('pinFormat'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      await unlock(pin);
    } catch (unlockError) {
      setError(pinError(unlockError, t));
      setPin('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="panel-strong p-6 text-center sm:p-8">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-lg shadow-blue-600/25">
          <Lock className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-semibold text-navy-900 sm:text-3xl">{t('lockTitle')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-dusk">{t('lockText')}</p>

        <form className="mt-6 space-y-3 text-left" onSubmit={submit}>
          <PinField label={t('pinEnter')} value={pin} onChange={setPin} autoFocus large />
          {error && (
            <p className="text-sm font-medium text-clay-700" role="alert">
              {error}
            </p>
          )}
          <button className="btn-primary w-full" disabled={busy || pin.length < 4}>
            <LockKeyhole className="h-4 w-4" />
            {busy ? t('loading') : t('unlockButton')}
          </button>
        </form>

        <div className="mt-6 border-t border-blue-100 pt-5 text-left">
          <p className="text-xs leading-relaxed text-dusk">{t('lockForgot')}</p>
          <button type="button" className="btn-secondary mt-3 w-full" onClick={() => void logout()}>
            <LogOut className="h-4 w-4" />
            {t('lockGuest')}
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3">
        <p className="text-sm font-medium text-rose-900">{t('lockCrisisNote')}</p>
        <button
          type="button"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-rose-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
          onClick={onCrisis}
        >
          <LifeBuoy className="h-4 w-4" aria-hidden="true" />
          {t('crisisShort')}
        </button>
      </div>
    </div>
  );
}

/** Settings, for guests: create a private key with a PIN, or open history with an existing key. */
export type KeyMode = 'create' | 'restore';

export function PrivateKeyStart({
  onCreated,
  onRestored,
  initialMode = 'create',
  onModeChange
}: {
  /** Signing in swaps this form out, so the parent shows the new key. */
  onCreated: (privateKey: string) => void;
  onRestored: (message: string) => void;
  /** "Save my history" starts on create, "Open my history" on restore. */
  initialMode?: KeyMode;
  onModeChange?: (mode: KeyMode) => void;
}) {
  const { t, language } = useLanguage();
  const { createKey, restoreKey } = useAuth();
  const [mode, setMode] = useState<KeyMode>(initialMode);
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [keyText, setKeyText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const switchMode = (next: KeyMode) => {
    setMode(next);
    onModeChange?.(next);
    setPin('');
    setConfirm('');
    setError('');
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (mode === 'create') {
      const problem = checkNewPin(pin, confirm, t);
      if (problem) {
        setError(problem);
        return;
      }
    } else if (!validPin(pin)) {
      setError(t('pinFormat'));
      return;
    }
    setBusy(true);
    try {
      if (mode === 'create') {
        const created = await createKey(pin, language);
        if (created.privateKey) onCreated(created.privateKey);
      } else {
        await restoreKey(keyText, pin);
        onRestored(t('keyRestored'));
      }
    } catch (submitError) {
      setError(pinError(submitError, t));
      setBusy(false);
    }
  };

  return (
    <div>
      {/* Which task: first, so the person sees both choices before any detail. */}
      <div className="grid grid-cols-2 rounded-xl bg-blue-50 p-1" role="group">
        {(['create', 'restore'] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            className={`rounded-lg px-2 py-2 text-sm font-semibold leading-tight transition focus-ring ${
              mode === value ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-600 hover:text-navy-900'
            }`}
            onClick={() => switchMode(value)}
          >
            {value === 'create' ? t('keyCreateMode') : t('keyRestoreMode')}
          </button>
        ))}
      </div>

      {mode === 'create' ? (
        // Three short steps in one row instead of three paragraphs.
        <ol className="mt-4 grid grid-cols-3 gap-2 text-center">
          {(
            [
              [KeyRound, 'keyStep1'],
              [LockKeyhole, 'keyStep2'],
              [Smartphone, 'keyStep3']
            ] as const
          ).map(([Icon, key], index) => (
            <li key={key} className="flex flex-col items-center gap-1.5 rounded-xl border border-blue-100 bg-white px-1.5 py-2.5">
              <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-700 text-[10px] font-bold text-white">
                  {index + 1}
                </span>
              </span>
              <span className="text-xs font-medium leading-tight text-navy-800">{t(key)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-xs leading-relaxed text-navy-600">{t('keyRestoreText')}</p>
      )}

      <form className="mt-4 space-y-3" onSubmit={submit}>
        {mode === 'create' && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-slate-50 px-3 py-2 text-xs text-navy-700">
            {t('keyLooksLike')}
            <span className="font-mono text-sm font-semibold text-navy-900">
              <span className="text-navy-500">nzigira-</span>k7m4q2
            </span>
          </p>
        )}
        {mode === 'restore' && (
          <div>
            <label className="label" htmlFor="private-key-input">
              {t('keyLabel')}
            </label>
            <input
              id="private-key-input"
              className="input font-mono text-lg lowercase tracking-wider"
              placeholder="nzigira-k7m4q2"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={60}
              value={keyText}
              onChange={(event) => setKeyText(event.target.value)}
              required
            />
            <p className="mt-1 text-xs text-navy-600">{t('keyTypeHint')}</p>
          </div>
        )}
        {/* New PIN and its confirmation side by side on wider screens. */}
        <div className={mode === 'create' ? 'grid gap-3 sm:grid-cols-2' : ''}>
          <PinField label={mode === 'create' ? t('pinLabel') : t('pinEnter')} value={pin} onChange={setPin} />
          {mode === 'create' && <PinField label={t('pinConfirmLabel')} value={confirm} onChange={setConfirm} />}
        </div>
        {error && (
          <p className="text-sm font-medium text-clay-700" role="alert">
            {error}
          </p>
        )}
        <button className="btn-primary w-full" disabled={busy}>
          <KeyRound className="h-4 w-4" />
          {busy ? t('loading') : mode === 'create' ? t('keyCreateButton') : t('keyRestoreButton')}
        </button>
        {mode === 'create' && (
          <p className="flex items-start gap-2 text-xs leading-relaxed text-navy-600">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
            {t('keyNoReset')}
          </p>
        )}
      </form>
    </div>
  );
}

/** For an older email account with no PIN yet: add one, so its history is kept under a PIN too. */
export function AddPinForm({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage();
  const { refresh } = useAuth();
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = checkNewPin(pin, confirm, t);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.auth.setPin({ newPin: pin });
      await refresh();
      onDone();
    } catch (pinSetError) {
      setError(pinError(pinSetError, t));
      setBusy(false);
    }
  };

  return (
    <form className="space-y-3" onSubmit={submit}>
      <p className="text-sm leading-relaxed text-dusk">{t('addPinText')}</p>
      <PinField label={t('pinLabel')} value={pin} onChange={setPin} autoFocus />
      <PinField label={t('pinConfirmLabel')} value={confirm} onChange={setConfirm} />
      {error && <p className="text-sm font-medium text-clay-700" role="alert">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>
        <LockKeyhole className="h-4 w-4" />
        {busy ? t('loading') : t('addPin')}
      </button>
    </form>
  );
}

/** Settings, when signed in: lock now, add or change the PIN, make a new key, sign out. */
export function SignedInSecurity({ onNotice }: { onNotice: (message: string) => void }) {
  const { t } = useLanguage();
  const { user, lock, logout, refresh } = useAuth();
  const [panel, setPanel] = useState<'none' | 'pin' | 'key'>('none');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);

  if (!user || user.anonymous) return null;
  const isKey = user.method === 'key';
  const hasPin = Boolean(user.pinEnabled);

  const open = (next: 'pin' | 'key') => {
    setPanel(panel === next ? 'none' : next);
    setCurrentPin('');
    setNewPin('');
    setConfirm('');
    setError('');
  };

  const submitPin = async (event: FormEvent) => {
    event.preventDefault();
    const problem = (hasPin && !validPin(currentPin) ? t('pinFormat') : '') || checkNewPin(newPin, confirm, t);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.auth.setPin({ currentPin: hasPin ? currentPin : undefined, newPin });
      await refresh();
      setPanel('none');
      onNotice(hasPin ? t('pinChanged') : t('pinAdded'));
    } catch (pinChangeError) {
      setError(pinError(pinChangeError, t));
    } finally {
      setBusy(false);
    }
  };

  const submitNewKey = async (event: FormEvent) => {
    event.preventDefault();
    if (!validPin(currentPin)) {
      setError(t('pinFormat'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { privateKey } = await api.auth.rotateKey(currentPin);
      setPanel('none');
      setRevealed(privateKey);
    } catch (rotateError) {
      setError(pinError(rotateError, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 rounded-lg bg-blue-50 p-4 text-sm text-navy-900">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
        <div>
          <p className="font-semibold">{isKey ? t('signedInPrivate') : t('signedInEmail')}</p>
          <p className="mt-1 text-xs leading-relaxed text-dusk">
            {isKey ? t('keyAccountActive') : user.role === 'user' ? t('accountActive') : t('counsellorAccess')}
          </p>
        </div>
      </div>

      {hasPin && (
        <div>
          <button type="button" className="btn-secondary w-full justify-start" onClick={() => void lock()}>
            <Lock className="h-4 w-4" />
            {t('lockNow')}
          </button>
          <p className="mt-1.5 text-xs leading-relaxed text-dusk">{t('lockNowText')}</p>
        </div>
      )}

      <div className="rounded-xl border border-blue-100">
        <button
          type="button"
          className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-navy-900"
          aria-expanded={panel === 'pin'}
          onClick={() => open('pin')}
        >
          <LockKeyhole className="h-4 w-4 text-blue-600" />
          {hasPin ? t('changePin') : t('addPin')}
        </button>
        {panel === 'pin' && (
          <form className="space-y-3 border-t border-blue-100 px-4 py-4" onSubmit={submitPin}>
            {!hasPin && <p className="text-xs leading-relaxed text-dusk">{t('addPinText')}</p>}
            {hasPin && <PinField label={t('currentPin')} value={currentPin} onChange={setCurrentPin} autoFocus />}
            <PinField label={hasPin ? t('newPin') : t('pinLabel')} value={newPin} onChange={setNewPin} autoFocus={!hasPin} />
            <PinField label={t('pinConfirmLabel')} value={confirm} onChange={setConfirm} />
            {error && <p className="text-sm font-medium text-clay-700" role="alert">{error}</p>}
            <button className="btn-primary w-full" disabled={busy}>
              {busy ? t('loading') : t('save')}
            </button>
          </form>
        )}
      </div>

      {hasPin && (
        <div className="rounded-xl border border-blue-100">
          <button
            type="button"
            className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-navy-900"
            aria-expanded={panel === 'key'}
            onClick={() => open('key')}
          >
            <RefreshCw className="h-4 w-4 text-blue-600" />
            {t('newKey')}
          </button>
          {panel === 'key' && (
            <form className="space-y-3 border-t border-blue-100 px-4 py-4" onSubmit={submitNewKey}>
              <p className="text-xs leading-relaxed text-dusk">{t('newKeyText')}</p>
              <PinField label={t('pinEnter')} value={currentPin} onChange={setCurrentPin} autoFocus />
              {error && <p className="text-sm font-medium text-clay-700" role="alert">{error}</p>}
              <button className="btn-primary w-full" disabled={busy}>
                <KeyRound className="h-4 w-4" />
                {busy ? t('loading') : t('newKeyButton')}
              </button>
            </form>
          )}
        </div>
      )}

      <div>
        <button
          type="button"
          className="btn-secondary w-full justify-start"
          onClick={() => void logout().then(() => onNotice(t('signOutSuccess')))}
        >
          <LogOut className="h-4 w-4" />
          {isKey ? t('signOutDevice') : t('signOut')}
        </button>
        {isKey && <p className="mt-1.5 text-xs leading-relaxed text-dusk">{t('signOutKeyText')}</p>}
      </div>

      <KeyRevealModal privateKey={revealed} onClose={() => setRevealed(null)} />
    </div>
  );
}
