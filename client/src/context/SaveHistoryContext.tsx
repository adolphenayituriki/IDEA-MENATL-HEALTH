import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, History, Lock, Save, Settings, ShieldCheck } from 'lucide-react';
import { useAuth } from './AuthContext';
import { useLanguage } from './LanguageContext';
import { Modal } from '../components/ui';
import { AddPinForm, KeyRevealModal, PrivateKeyStart, type KeyMode } from '../components/PrivateKey';

/**
 * "Save my history" and "Open my history" from anywhere (companion, journal, mood): one
 * dialog that saves the current anonymous history under a PIN, opens a history saved
 * before (private key + PIN), or says it is already saved. No account, no name, email or
 * phone number.
 */
interface SaveHistoryValue {
  openSaveHistory: () => void;
  openRestoreHistory: () => void;
  /** True when this device's history is already kept under a PIN. */
  saved: boolean;
}

const SaveHistoryContext = createContext<SaveHistoryValue | null>(null);

export function SaveHistoryProvider({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const { user, lock } = useAuth();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<KeyMode>('create');
  // Each opening starts the form fresh, on the step that was asked for.
  const [openCount, setOpenCount] = useState(0);
  // Kept here, not in the dialog: saving signs the device in, which changes what the dialog shows.
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  const saved = Boolean(user && !user.anonymous && user.pinEnabled);
  const needsPin = Boolean(user && !user.anonymous && !user.pinEnabled);
  const close = useCallback(() => setOpen(false), []);
  const value = useMemo(() => {
    const show = (next: KeyMode) => {
      setMode(next);
      setOpenCount((count) => count + 1);
      setOpen(true);
    };
    return { openSaveHistory: () => show('create'), openRestoreHistory: () => show('restore'), saved };
  }, [saved]);

  const title = saved ? t('savedDialogTitle') : mode === 'restore' && !needsPin ? t('openDialogTitle') : t('saveDialogTitle');

  return (
    <SaveHistoryContext.Provider value={value}>
      {children}

      <Modal open={open} onClose={close} title={title}>
        {saved ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl bg-green-50 p-4 text-sm leading-relaxed text-green-900">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-green-600" aria-hidden="true" />
              {t('savedDialogText')}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                className="btn-secondary w-full"
                onClick={() => {
                  close();
                  void lock();
                }}
              >
                <Lock className="h-4 w-4" />
                {t('lockNow')}
              </button>
              <Link to="/settings" className="btn-secondary w-full" onClick={close}>
                <Settings className="h-4 w-4" />
                {t('manageKey')}
              </Link>
            </div>
          </div>
        ) : needsPin ? (
          <AddPinForm onDone={close} />
        ) : (
          <div>
            <p className="mb-4 flex items-start gap-2 text-sm leading-relaxed text-navy-700">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden="true" />
              {mode === 'restore' ? t('openDialogText') : t('saveDialogText')}
            </p>
            <PrivateKeyStart
              key={openCount}
              initialMode={mode}
              onModeChange={setMode}
              onCreated={(key) => {
                close();
                setRevealedKey(key);
              }}
              onRestored={() => {
                close();
                // The opened history replaces what this page shows, so load it fresh.
                window.location.reload();
              }}
            />
          </div>
        )}
      </Modal>

      <KeyRevealModal privateKey={revealedKey} onClose={() => setRevealedKey(null)} />
    </SaveHistoryContext.Provider>
  );
}

export function useSaveHistory(): SaveHistoryValue {
  const context = useContext(SaveHistoryContext);
  if (!context) throw new Error('useSaveHistory must be used within SaveHistoryProvider');
  return context;
}

const pill = 'inline-flex shrink-0 items-center gap-1.5 min-h-[44px] min-w-[44px] justify-center rounded-full border px-3 py-2 text-sm font-semibold sm:min-h-0 sm:text-xs transition focus-ring';

/**
 * Page-header buttons. A guest gets "Save my history" and "Open my history" (saved before,
 * e.g. on another phone); once saved, a single "Saved with PIN".
 */
export function SaveHistoryButton({ compact = false }: { compact?: boolean }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { openSaveHistory, openRestoreHistory, saved } = useSaveHistory();
  if (!user || user.role !== 'user') return null;
  // On small screens the compact version shows icons only; the label stays for screen readers.
  const labelClass = compact ? 'sr-only sm:not-sr-only' : '';

  if (saved) {
    return (
      <button
        type="button"
        onClick={openSaveHistory}
        title={t('savedWithPin')}
        className={`${pill} self-start border-green-200 bg-green-50 text-green-800 hover:bg-green-100 sm:self-auto`}
      >
        <Check className="h-4 w-4" aria-hidden="true" />
        <span className={labelClass}>{t('savedWithPin')}</span>
      </button>
    );
  }

  return (
    <div className="flex max-w-full flex-wrap items-center gap-2 self-start sm:self-auto">
      <button
        type="button"
        onClick={openSaveHistory}
        title={t('saveHistory')}
        className={`${pill} border-blue-200 bg-white text-blue-700 hover:border-blue-400 hover:bg-blue-50`}
      >
        <Save className="h-4 w-4" aria-hidden="true" />
        <span className={labelClass}>{t('saveHistory')}</span>
      </button>
      <button
        type="button"
        onClick={openRestoreHistory}
        title={t('openHistory')}
        className={`${pill} border-transparent text-navy-700 hover:bg-blue-50`}
      >
        <History className="h-4 w-4" aria-hidden="true" />
        <span className={labelClass}>{t('openHistory')}</span>
      </button>
    </div>
  );
}
