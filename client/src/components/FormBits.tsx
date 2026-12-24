import type { InputHTMLAttributes, ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Flag } from './LanguageToggle';
import { useLanguage } from '../context/LanguageContext';
import type { Language } from '../types';

/** A numbered part of a longer form, e.g. "1 Who are you inviting?". */
export function FormSection({ step, title, text, children }: { step: number; title: string; text?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900 sm:text-base">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs text-white" aria-hidden="true">
            {step}
          </span>
          {title}
        </h3>
        {text && <p className="mt-1 pl-8 text-xs text-navy-600">{text}</p>}
      </div>
      {children}
    </section>
  );
}

/** A text box with an icon inside it, on the left. */
export function IconInput({ icon, className = '', ...props }: { icon: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-blue-600" aria-hidden="true">
        {icon}
      </span>
      <input {...props} className={`input pl-10 ${className}`} />
    </div>
  );
}

/** One language as a card with its flag; a hidden checkbox or radio keeps it usable by keyboard and screen readers. */
export function LanguageCard({
  code,
  label,
  type,
  name,
  checked,
  onChange
}: {
  code: Language;
  label: string;
  type: 'checkbox' | 'radio';
  name: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label
      className={`relative flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border-2 px-2.5 text-sm font-semibold transition focus-within:ring-2 focus-within:ring-blue-300 ${
        checked ? 'border-blue-500 bg-blue-50 text-navy-900' : 'border-blue-100 bg-white text-navy-700 hover:border-blue-200'
      }`}
    >
      <input type={type} name={name} className="sr-only" checked={checked} onChange={onChange} />
      <Flag code={code} className="h-6 w-6" />
      <span className="min-w-0 flex-1">{label}</span>
      {/* A tick on the corner, so the choice does not rest on colour alone and the name keeps its room. */}
      {checked && (
        <span
          aria-hidden="true"
          className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm ring-2 ring-white"
        >
          <Check className="h-3 w-3" strokeWidth={3} />
        </span>
      )}
    </label>
  );
}

/** Both languages as flag cards; tick one or both. */
export function LanguageCards({ value, onChange, name }: { value: Language[]; onChange: (next: Language[]) => void; name: string }) {
  const labels = useLanguageLabels();
  return (
    <LanguageCardGrid>
      {CODES.map((code) => {
        const checked = value.includes(code);
        return (
          <LanguageCard
            key={code}
            code={code}
            label={labels[code]}
            type="checkbox"
            name={name}
            checked={checked}
            onChange={() => onChange(checked ? value.filter((item) => item !== code) : [...value, code])}
          />
        );
      })}
    </LanguageCardGrid>
  );
}

export function LanguageCardGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2">{children}</div>;
}

/** Both languages, one card each, for a single choice (e.g. the language of an email). */
export function LanguageRadioCards({ value, onChange, name }: { value: Language; onChange: (next: Language) => void; name: string }) {
  const labels = useLanguageLabels();
  return (
    <LanguageCardGrid>
      {CODES.map((code) => (
        <LanguageCard key={code} code={code} label={labels[code]} type="radio" name={name} checked={value === code} onChange={() => onChange(code)} />
      ))}
    </LanguageCardGrid>
  );
}

const CODES: Language[] = ['rw', 'en'];

function useLanguageLabels(): Record<Language, string> {
  const { t } = useLanguage();
  return { rw: t('kinyarwanda'), en: t('english') };
}
