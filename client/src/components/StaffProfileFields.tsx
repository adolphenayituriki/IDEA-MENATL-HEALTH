import type { FormEvent, ReactNode } from 'react';
import { useLanguage } from '../context/LanguageContext';
import type { Language, StaffProfile } from '../types';

export interface ProfileForm {
  displayName: string;
  title: string;
  bioEn: string;
  bioRw: string;
  specialties: string;
  languages: Language[];
  responseTimeHours: number;
}

export function toProfileForm(profile: StaffProfile): ProfileForm {
  return {
    displayName: profile.displayName,
    title: profile.title,
    bioEn: profile.bio.en,
    bioRw: profile.bio.rw,
    specialties: profile.specialties.join(', '),
    languages: profile.languages,
    responseTimeHours: profile.responseTimeHours
  };
}

/** "stress, grief , family," -> ["stress", "grief", "family"] (at most 8). */
export function splitTopics(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 8);
}

export function LanguageChoice({ value, onChange }: { value: Language[]; onChange: (next: Language[]) => void }) {
  const { t } = useLanguage();
  const options: Array<[Language, string]> = [
    ['rw', t('kinyarwanda')],
    ['en', t('english')]
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([code, label]) => {
        const checked = value.includes(code);
        return (
          <label
            key={code}
            className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition ${
              checked ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-blue-200 bg-white text-navy-700'
            }`}
          >
            <input
              type="checkbox"
              className="h-4 w-4 accent-blue-600"
              checked={checked}
              onChange={() => onChange(checked ? value.filter((item) => item !== code) : [...value, code])}
            />
            {label}
          </label>
        );
      })}
    </div>
  );
}

/** Profile fields shared by the admin's edit form and the counsellor's join form. */
export function ProfileFields({
  form,
  onChange,
  onSubmit,
  busy,
  submitLabel,
  showName = false,
  children
}: {
  form: ProfileForm;
  onChange: (form: ProfileForm) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
  submitLabel: string;
  showName?: boolean;
  /** Extra fields shown first, such as email and password on the join form. */
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  const field = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => onChange({ ...form, [key]: value });
  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {children}
      {showName && (
        <div>
          <label className="label" htmlFor="profile-name">{t('counsellorName')}</label>
          <input id="profile-name" className="input" value={form.displayName} onChange={(event) => field('displayName', event.target.value)} minLength={2} maxLength={60} required />
        </div>
      )}
      <div>
        <label className="label" htmlFor="profile-title">{t('profileTitle')}</label>
        <input id="profile-title" className="input" value={form.title} onChange={(event) => field('title', event.target.value)} aria-describedby="profile-title-hint" minLength={2} maxLength={80} required />
        <p id="profile-title-hint" className="mt-1 text-xs text-navy-600">{t('profileTitleHint')}</p>
      </div>
      <fieldset>
        <legend className="label">{t('counselLanguages')}</legend>
        <LanguageChoice value={form.languages} onChange={(next) => field('languages', next)} />
      </fieldset>
      <p className="text-xs text-navy-600">{t('bioHint')}</p>
      <div>
        <label className="label" htmlFor="profile-bio-rw">{t('bioRw')}</label>
        <textarea id="profile-bio-rw" className="input min-h-[96px]" value={form.bioRw} onChange={(event) => field('bioRw', event.target.value)} maxLength={600} />
      </div>
      <div>
        <label className="label" htmlFor="profile-bio-en">{t('bioEn')}</label>
        <textarea id="profile-bio-en" className="input min-h-[96px]" value={form.bioEn} onChange={(event) => field('bioEn', event.target.value)} maxLength={600} />
      </div>
      <div>
        <label className="label" htmlFor="profile-topics">{t('specialtiesLabel')}</label>
        <input id="profile-topics" className="input" value={form.specialties} onChange={(event) => field('specialties', event.target.value)} placeholder={t('specialtiesHint')} />
      </div>
      <div>
        <label className="label" htmlFor="profile-hours">{t('responseTimeLabel')}</label>
        <input
          id="profile-hours"
          className="input"
          type="number"
          inputMode="numeric"
          min={1}
          max={168}
          value={form.responseTimeHours}
          onChange={(event) => field('responseTimeHours', Number(event.target.value))}
          required
        />
      </div>
      <button className="btn-primary w-full" disabled={busy || form.languages.length === 0 || !(form.bioEn.trim() || form.bioRw.trim())}>
        {submitLabel}
      </button>
    </form>
  );
}
