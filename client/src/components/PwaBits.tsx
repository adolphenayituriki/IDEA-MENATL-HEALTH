import { useSyncExternalStore } from 'react';
import { Download, Loader2, Phone, Share, WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useInstallApp, useOnline } from '../pwa/usePwa';
import { serverWaker } from '../services/serverWake';

/** Thin bar under the header while the phone has no connection: calls still work. */
export function OfflineBanner() {
  const { t } = useLanguage();
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="border-b border-gold-300 bg-gold-50">
      <div className="page-shell flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm text-navy-900">
        <WifiOff className="h-4 w-4 shrink-0 text-gold-800" aria-hidden="true" />
        <p className="min-w-0 flex-1 basis-[75%] font-medium sm:basis-auto">{t('offlineBanner')}</p>
        <div className="flex gap-2">
          <a href="tel:112" className="btn-danger px-3 py-1.5">
            <Phone className="h-4 w-4" aria-hidden="true" />
            112
          </a>
          <Link to="/crisis" className="btn-secondary px-3 py-1.5">
            {t('offlineCrisisLink')}
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Shown while the sleeping API starts (a few seconds up to about a minute). Crisis help never waits. */
export function WakingBanner() {
  const { t } = useLanguage();
  const online = useOnline();
  const slow = useSyncExternalStore(serverWaker.subscribe, serverWaker.isSlow, () => false);
  if (!slow || !online) return null;
  return (
    <div role="status" className="border-b border-blue-200 bg-blue-50">
      <div className="page-shell flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm text-navy-900">
        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-700 motion-reduce:animate-none" aria-hidden="true" />
        <p className="min-w-0 flex-1 basis-[75%] font-medium sm:basis-auto">{t('wakingBanner')}</p>
        <Link to="/crisis" className="btn-secondary px-3 py-1.5">
          {t('offlineCrisisLink')}
        </Link>
      </div>
    </div>
  );
}

/** "Install the app" where the browser allows it; the Add to Home Screen hint on iPhone. */
export function InstallApp({ className = '' }: { className?: string }) {
  const { t } = useLanguage();
  const { mode, install } = useInstallApp();
  if (mode === 'none') return null;
  return (
    <div className={`border border-blue-100 bg-white p-4 ${className}`}>
      <p className="text-sm leading-relaxed text-navy-700">{t('installAppText')}</p>
      {mode === 'prompt' ? (
        <button type="button" onClick={() => void install()} className="btn-primary mt-3 w-full">
          <Download className="h-4 w-4" aria-hidden="true" />
          {t('installApp')}
        </button>
      ) : (
        <p className="mt-3 flex items-start gap-2 text-sm font-semibold text-blue-800">
          <Share className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {t('installIosHint')}
        </p>
      )}
    </div>
  );
}
