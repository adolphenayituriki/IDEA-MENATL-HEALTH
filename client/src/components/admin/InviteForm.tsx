import type { FormEvent } from 'react';
import { Clock, Mail, Send, UserRound } from 'lucide-react';
import { Alert } from '../ui';
import { FormSection, IconInput, LanguageCards, LanguageRadioCards } from '../FormBits';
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

/**
 * The invite form: who (left) and languages (right) side by side on wider screens, one column
 * on phones; the subject preview and the send button run across the bottom.
 */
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

  return (
    <form onSubmit={props.onSubmit}>
      <p className="mb-5 flex items-start gap-2 rounded-xl bg-blue-50/80 px-3 py-2.5 text-sm text-navy-800">
        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
        {t('inviteCounsellorText')}
      </p>

      <div className="grid gap-6 md:grid-cols-2 md:gap-0 md:divide-x md:divide-blue-100">
        <div className="md:pr-6">
          <FormSection step={1} title={t('inviteWho')}>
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
                aria-describedby="invite-name-hint"
                required
              />
              <p id="invite-name-hint" className="mt-1 text-xs text-navy-600">{t('counsellorNameHint')}</p>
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
                aria-describedby="invite-email-hint"
                required
              />
              <p id="invite-email-hint" className="mt-1 text-xs text-navy-600">{t('counsellorEmailHint')}</p>
            </div>
          </FormSection>
        </div>

        <div className="md:pl-6">
          <FormSection step={2} title={t('inviteLanguagesTitle')}>
            <fieldset>
              <legend className="label">{t('counselLanguages')}</legend>
              <LanguageCards
                name="invite-languages"
                value={props.languages}
                onChange={(next) => {
                  props.onLanguages(next);
                  // Someone who counsels in one language reads the email in it too; the admin can still change it.
                  if (next.length === 1) props.onMailLanguage(next[0]);
                }}
              />
              {props.languages.length === 0 && <p className="mt-1 text-xs font-semibold text-rose-700">{t('inviteLanguagesNeeded')}</p>}
            </fieldset>
            <fieldset>
              <legend className="label">{t('inviteEmailLanguage')}</legend>
              <LanguageRadioCards name="invite-mail-language" value={props.mailLanguage} onChange={props.onMailLanguage} />
              <p className="mt-1 text-xs text-navy-600">{t('inviteEmailLanguageHint')}</p>
            </fieldset>
          </FormSection>
        </div>
      </div>

      {props.error && (
        <div className="mt-5">
          <Alert tone="danger">{props.error}</Alert>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 border-t border-blue-100 pt-4 md:flex-row md:items-center md:gap-4">
        {/* What arrives in their inbox, so the admin sees the language choice in action. */}
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="text-[11px] font-bold uppercase tracking-wider text-navy-600">{t('inviteSubjectPreview')}</p>
          <p className="mt-0.5 flex items-start gap-2 text-sm font-semibold text-navy-900" lang={props.mailLanguage}>
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
            <span className="min-w-0 break-words">{subjectPreview(props.name, props.mailLanguage)}</span>
          </p>
        </div>
        <button className="btn-primary w-full shrink-0 md:w-auto md:px-6" disabled={props.busy || props.languages.length === 0}>
          <Send className="h-4 w-4" aria-hidden="true" />
          {props.busy ? t('inviteSending') : t('createInviteLink')}
        </button>
      </div>
    </form>
  );
}
