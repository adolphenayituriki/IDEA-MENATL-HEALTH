import { useEffect, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { RiskLevel } from '../types';

export function Logo({ size = 'lg' }: { size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const { t } = useLanguage();
  const sizeClasses = {
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-12 w-12',
    xl: 'h-14 w-14'
  };
  return (
    <div className="flex min-w-0 items-center gap-3">
      <img
        src="/DEA%20(1)%20(1).png"
        alt={t('brandName')}
        className={`${sizeClasses[size]} shrink-0 object-contain transition-transform duration-300 group-hover:scale-105`}
        draggable={false}
      />
    </div>
  );
}

export function RiskBadge({ level }: { level: RiskLevel }) {
  const { t } = useLanguage();
  const labels: Record<RiskLevel, string> = {
    low: t('riskLow'),
    moderate: t('riskModerate'),
    high: t('riskHigh'),
    crisis: t('riskCrisis')
  };
  const classes: Record<RiskLevel, string> = {
    low: 'risk-low',
    moderate: 'risk-moderate',
    high: 'risk-high',
    crisis: 'risk-crisis'
  };
  return <span className={`chip border ${classes[level]}`}>{labels[level]}</span>;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
  closeable = true
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  wide?: boolean;
  closeable?: boolean;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && closeable) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose, closeable]);

  if (!open) return null;

  // Rendered at the end of <body>: inside an animated page, a fixed overlay would only cover that page area.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 backdrop-blur-sm sm:items-center sm:p-6">
      <div
        aria-hidden="true"
        className="absolute inset-0"
        onClick={() => {
          if (closeable) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={`relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-blue-200 bg-white shadow-2xl shadow-blue-900/25 animate-fade-up sm:rounded-2xl ${
          wide ? 'sm:max-w-2xl' : 'sm:max-w-md'
        }`}
      >
        {(title || closeable) && (
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-blue-100 bg-white px-4 py-3 sm:px-5">
            {title && (
              <h2 id={titleId} className="font-display text-lg font-semibold leading-tight text-navy-900 sm:text-xl">
                {title}
              </h2>
            )}
            {closeable && (
              <button
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 transition hover:bg-blue-100 hover:text-blue-700 focus-ring"
                onClick={onClose}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        <div className="min-h-0 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-dusk" role="status" aria-live="polite">
      <span className="relative flex h-5 w-5 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-sage-200 opacity-60" />
        <span className="relative h-5 w-5 animate-spin rounded-full border-2 border-sage-300 border-t-sage-700" />
      </span>
      {label && <span>{label}</span>}
      <span className="flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className="h-1 w-1 animate-dot rounded-full bg-sage-500"
            style={{ animationDelay: `${index * 120}ms` }}
          />
        ))}
      </span>
    </div>
  );
}

export function LoadingScreen({ label }: { label?: string }) {
  return (
    <div className="panel flex flex-col items-center gap-4 px-6 py-16" role="status" aria-live="polite">
      <Spinner label={label} />
      <span className="block h-1 w-40 overflow-hidden rounded-full bg-sage-100" aria-hidden="true">
        <span className="block h-full w-1/2 animate-loading-bar rounded-full bg-sage-600" />
      </span>
    </div>
  );
}

export function LoadingCards({ count = 4, label }: { count?: number; label?: string }) {
  return (
    <div className="grid gap-4 md:grid-cols-2" role="status">
      {label && <span className="sr-only">{label}</span>}
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="panel p-6">
          <div className="skeleton h-12 w-12" />
          <div className="skeleton mt-5 h-6 w-2/3" />
          <div className="skeleton mt-3 h-3 w-full" />
          <div className="skeleton mt-2 h-3 w-4/5" />
          <div className="skeleton mt-5 h-4 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-sage-100 text-sage-700">+</span>
      <h3 className="font-display text-xl text-ink">{title}</h3>
      <p className="muted max-w-md">{text}</p>
      {action}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="section-title">{title}</h1>
        {subtitle && <p className="muted mt-2 max-w-xl">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Alert({ tone = 'info', title, children }: { tone?: 'info' | 'warning' | 'danger'; title?: string; children: ReactNode }) {
  const classes = {
    info: 'border-sage-200 bg-sage-50 text-sage-900',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
    danger: 'border-rose-200 bg-rose-50 text-rose-900'
  };
  return (
    <div className={`rounded-lg border px-4 py-3 text-sm ${classes[tone]}`}>
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}
