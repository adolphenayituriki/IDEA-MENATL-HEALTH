import { Component, type ErrorInfo, type ReactNode } from 'react';
import { LifeBuoy, Phone, RotateCcw, WifiOff } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

/**
 * Catches a page that fails to load (no connection for its code) or crashes, and shows a
 * calm message with the crisis numbers instead of a blank screen.
 */
export class PageErrorBoundary extends Component<{ children: ReactNode; onCrisis: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Page failed', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <PageError onCrisis={this.props.onCrisis} />;
  }
}

function PageError({ onCrisis }: { onCrisis: () => void }) {
  const { t } = useLanguage();
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  const Icon = offline ? WifiOff : LifeBuoy;
  return (
    <div role="alert" className="mx-auto max-w-lg border border-blue-100 bg-white p-6 text-center shadow-card sm:p-8">
      <Icon className="mx-auto h-10 w-10 text-blue-600" aria-hidden="true" />
      <h1 className="mt-4 font-display text-2xl font-semibold text-navy-900">
        {offline ? t('pageErrorOfflineTitle') : t('pageErrorTitle')}
      </h1>
      <p className="mt-2 text-base leading-relaxed text-navy-700">{offline ? t('pageErrorOfflineText') : t('pageErrorText')}</p>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {t('retry')}
        </button>
        <a href="tel:112" className="btn-danger">
          <Phone className="h-4 w-4" aria-hidden="true" />
          {t('footerCall112')}
        </a>
        <button type="button" className="btn-secondary sm:col-span-2" onClick={onCrisis}>
          <LifeBuoy className="h-4 w-4" aria-hidden="true" />
          {t('crisisButton')}
        </button>
      </div>
    </div>
  );
}
