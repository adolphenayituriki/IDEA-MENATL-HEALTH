import type { FormEvent, InputHTMLAttributes, ReactNode } from 'react';
import { Check, Clock, Mail, Send, UserRound } from 'lucide-react';
import { Alert } from '../ui';
import { Flag } from '../LanguageToggle';
import { useLanguage } from '../../context/LanguageContext';
import type { Language } from '../../types';

/**
 * What the email's subject line will say, in the email's own language (not the admin's).
 * Kept in step with sendCounsellorInviteEmail on the server.
 */
function subjectPreview(name: string, language: Language): string {
  const clean = name.trim();
  if (language === 'rw') return clean ? `${clean}, watumiwe kuba umujyanama kuri Nzigira` : 'Watumiwe kuba umujyanama kuri Nzigira';
  return clean ? `${clean}, you are invited to counsel on Nzigira` : 'You are invited to counsel on Nzigira';
}

function Section({ step, title, children }: { step: number; title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs text-white" aria-hidden="true">
          {step}
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

/** A text box with an icon inside it, on the left. */
function IconInput({ icon, ...props }: { icon: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-blue-600" aria-hidden="true">
        {icon}
      </span>
      <input {...props} className="input pl-10" />
    </div>
  );
}

/** One language as a card with its flag; a checkbox or a radio underneath, for keyboards and screen readers. */
function LanguageCard({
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
      className={`relative flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3 text-sm font-semibold transition focus-within:ring-2 focus-within:ring-blue-300 ${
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

export function InviteForm(props: {
  name: string;
  email: string;
  languages: Language[];
  mailLanguage: Language;
  onName: (value: string) => void;
  onEmail: (value: string) => void;
  onLanguages: (value: Language[]) => void;
  onMailLanguage: (value: Language) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
  error: string;
}) {
  const { t } = useLanguage();
  const options: Array<[Language, string]> = [
    ['rw', t('kinyarwanda')],
    ['en', t('english')]
  ];

  return (
    <form className="space-y-5" onSubmit={props.onSubmit}>
      <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-sm text-navy-800">
        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
        <p>{t('inviteCounsellorText')}</p>
      </div>

      <Section step={1} title={t('inviteWho')}>
        <div>
          <label className="label" htmlFor="invite-name">{t('counsellorName')}</label>
          <IconInput
            id="invite-name"
            icon={<UserRound className="h-4 w-4" />}
            value={props.name}
            onChange={(event) => props.onName(event.target.value)}
            minLength={2}
            maxLength={60}
            placeholder="Aline K."
            autoComplete="off"
            required
          />
          <p className="mt-1 text-xs text-navy-600">{t('counsellorNameHint')}</p>
        </div>
        <div>
          <label className="label" htmlFor="invite-email">{t('counsellorEmail')}</label>
          <IconInput
            id="invite-email"
            icon={<Mail className="h-4 w-4" />}
            type="email"
            inputMode="email"
            value={props.email}
            onChange={(event) => props.onEmail(event.target.value)}
            placeholder="name@example.org"
            autoComplete="off"
            required
          />
          <p className="mt-1 text-xs text-navy-600">{t('counsellorEmailHint')}</p>
        </div>
      </Section>

      <Section step={2} title={t('inviteLanguagesTitle')}>
        <fieldset>
          <legend className="label">{t('counselLanguages')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {options.map(([code, label]) => {
              const checked = props.languages.includes(code);
              return (
                <LanguageCard
                  key={code}
                  code={code}
                  label={label}
                  type="checkbox"
                  name="invite-languages"
                  checked={checked}
                  onChange={() => {
                    const next = checked ? props.languages.filter((item) => item !== code) : [...props.languages, code];
                    props.onLanguages(next);
                    // Someone who counsels in one language reads the email in it too; the admin can still change it.
                    if (next.length === 1) props.onMailLanguage(next[0]);
                  }}
                />
              );
            })}
          </div>
          {props.languages.length === 0 && <p className="mt-1 text-xs font-semibold text-rose-700">{t('inviteLanguagesNeeded')}</p>}
        </fieldset>

        <fieldset>
          <legend className="label">{t('inviteEmailLanguage')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {options.map(([code, label]) => (
              <LanguageCard
                key={code}
                code={code}
                label={label}
                type="radio"
                name="invite-mail-language"
                checked={props.mailLanguage === code}
                onChange={() => props.onMailLanguage(code)}
              />
            ))}
          </div>
          <p className="mt-1 text-xs text-navy-600">{t('inviteEmailLanguageHint')}</p>
        </fieldset>

        {/* What arrives in their inbox, so the admin sees the language choice in action. */}
        <div className="rounded-xl border border-dashed border-blue-200 bg-white p-3" aria-live="polite">
          <p className="text-[11px] font-bold uppercase tracking-wider text-navy-600">{t('inviteSubjectPreview')}</p>
          <p className="mt-1 flex items-start gap-2 text-sm font-semibold text-navy-900" lang={props.mailLanguage}>
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
            <span className="min-w-0 break-words">{subjectPreview(props.name, props.mailLanguage)}</span>
          </p>
        </div>
      </Section>

      {props.error && <Alert tone="danger">{props.error}</Alert>}
      <button className="btn-primary w-full" disabled={props.busy || props.languages.length === 0}>
        <Send className="h-4 w-4" aria-hidden="true" />
        {props.busy ? t('inviteSending') : t('createInviteLink')}
      </button>
    </form>
  );
}
