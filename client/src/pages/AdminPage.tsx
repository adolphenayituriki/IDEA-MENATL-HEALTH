import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  KeyRound,
  MessageCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  ShieldCheck,
  UserPlus,
  X
} from 'lucide-react';
import { Alert, Modal, PageHeader, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { api, getApiError } from '../services/api';
import { LanguageChoice, ProfileFields, splitTopics, toProfileForm, type ProfileForm } from '../components/StaffProfileFields';
import type { Language, StaffInvite, StaffMember } from '../types';

/** The address a counsellor opens. The secret sits after "#", so it never reaches any server log. */
export function staffLinkUrl(token: string, language: Language): string {
  return `${window.location.origin}${language === 'rw' ? '/rw' : ''}/staff/join#${token}`;
}

type Status = 'admin' | 'paused' | 'waiting' | 'active' | 'notTaking';

function statusOf(member: StaffMember): Status {
  if (member.role === 'admin') return 'admin';
  if (member.disabled) return 'paused';
  if (!member.profile?.verified) return 'waiting';
  return member.profile.acceptingRequests ? 'active' : 'notTaking';
}

const STATUS_STYLE: Record<Status, string> = {
  admin: 'border-navy-200 bg-navy-50 text-navy-800',
  paused: 'border-rose-200 bg-rose-50 text-rose-800',
  waiting: 'border-gold-300 bg-gold-50 text-navy-900',
  active: 'border-green-200 bg-green-50 text-green-800',
  notTaking: 'border-blue-200 bg-blue-50 text-blue-800'
};

function ShareLink({ url, message, note }: { url: string; message: string; note: string }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="space-y-3">
      <p className="muted">{note}</p>
      <input className="input font-mono text-sm" readOnly value={url} onFocus={(event) => event.currentTarget.select()} aria-label={t('linkReadyTitle')} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary flex-1 sm:flex-none" onClick={copy}>
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copied ? t('linkCopied') : t('copyLink')}
        </button>
        <a
          className="btn-secondary flex-1 sm:flex-none"
          href={`https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}`}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          {t('shareWhatsApp')}
        </a>
      </div>
    </div>
  );
}

export function AdminPage() {
  const { t, language } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [invites, setInvites] = useState<StaffInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteLanguages, setInviteLanguages] = useState<Language[]>(['rw', 'en']);
  const [shared, setShared] = useState<{ url: string; message: string; note: string } | null>(null);
  const [editing, setEditing] = useState<{ member: StaffMember; form: ProfileForm } | null>(null);
  const [pausing, setPausing] = useState<StaffMember | null>(null);

  const isAdmin = user?.role === 'admin';
  const dateFormat = new Intl.DateTimeFormat(language === 'rw' ? 'rw-RW' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const formatDate = (value: string | null) => (value ? dateFormat.format(new Date(value)) : '-');

  const load = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    try {
      const data = await api.admin.staff();
      setStaff(data.staff);
      setInvites(data.invites);
    } catch (loadError) {
      setError(getApiError(loadError, t('errorGeneric')));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, t]);

  useEffect(() => {
    if (!authLoading) void load();
  }, [authLoading, load]);

  const run = async (key: string, action: () => Promise<unknown>, done?: string) => {
    setBusy(key);
    setError('');
    setNotice('');
    try {
      await action();
      if (done) setNotice(done);
      await load();
      return true;
    } catch (actionError) {
      setError(getApiError(actionError, t('errorGeneric')));
      return false;
    } finally {
      setBusy('');
    }
  };

  const invite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await run('invite', async () => {
      const result = await api.admin.invite({ email: inviteEmail.trim(), displayName: inviteName.trim(), languages: inviteLanguages });
      setShared({ url: staffLinkUrl(result.token, inviteLanguages.includes('rw') ? 'rw' : 'en'), message: t('inviteMessage'), note: t('linkReadyText') });
      setInviteName('');
      setInviteEmail('');
    });
  };

  const passwordLink = (member: StaffMember) =>
    run(`reset:${member.userId}`, async () => {
      const result = await api.admin.passwordLink(member.userId);
      const linkLanguage = member.profile?.languages.includes('rw') ? 'rw' : 'en';
      setShared({ url: staffLinkUrl(result.token, linkLanguage), message: t('resetMessage'), note: `${t('newPasswordLinkText')} ${t('linkReadyText')}` });
    });

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    const { form, member } = editing;
    const saved = await run(
      `edit:${member.userId}`,
      () =>
        api.admin.updateProfile(member.userId, {
          displayName: form.displayName.trim(),
          title: form.title.trim(),
          bio: { en: form.bioEn.trim(), rw: form.bioRw.trim() },
          specialties: splitTopics(form.specialties),
          languages: form.languages,
          responseTimeHours: form.responseTimeHours
        }),
      t('adminSaved')
    );
    if (saved) setEditing(null);
  };

  if (authLoading) return <Spinner label={t('loading')} />;

  if (!isAdmin) {
    return (
      <div>
        <PageHeader eyebrow={t('navAdmin')} title={t('adminTitle')} subtitle={t('adminSubtitle')} />
        <Alert tone="warning" title={t('adminOnly')}>
          <Link to="/settings" className="btn-primary mt-3">{t('login')}</Link>
        </Alert>
      </div>
    );
  }

  const counsellors = staff.filter((member) => member.role === 'counsellor');
  const admins = staff.filter((member) => member.role === 'admin');
  const statusLabel: Record<Status, string> = {
    admin: t('roleAdmin'),
    paused: t('statusPaused'),
    waiting: t('statusWaitingApproval'),
    active: t('statusActive'),
    notTaking: t('statusNotTaking')
  };
  const languageNames = (codes: Language[]) => codes.map((code) => (code === 'rw' ? t('kinyarwanda') : t('english'))).join(', ');

  return (
    <div>
      <PageHeader eyebrow={t('navAdmin')} title={t('adminTitle')} subtitle={t('adminSubtitle')} />

      <div className="space-y-4" aria-live="polite">
        {error && <Alert tone="danger">{error}</Alert>}
        {notice && <Alert>{notice}</Alert>}
      </div>

      {loading ? (
        <Spinner label={t('loading')} />
      ) : (
        <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-start">
          <section className="panel p-4 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl text-navy-900">
              <UserPlus className="h-5 w-5 text-blue-600" aria-hidden="true" />
              {t('inviteCounsellor')}
            </h2>
            <p className="muted mt-1">{t('inviteCounsellorText')}</p>
            <form className="mt-4 space-y-4" onSubmit={invite}>
              <div>
                <label className="label" htmlFor="invite-name">{t('counsellorName')}</label>
                <input id="invite-name" className="input" value={inviteName} onChange={(event) => setInviteName(event.target.value)} minLength={2} maxLength={60} required />
                <p className="mt-1 text-xs text-navy-600">{t('counsellorNameHint')}</p>
              </div>
              <div>
                <label className="label" htmlFor="invite-email">{t('counsellorEmail')}</label>
                <input id="invite-email" className="input" type="email" autoComplete="off" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} required />
                <p className="mt-1 text-xs text-navy-600">{t('counsellorEmailHint')}</p>
              </div>
              <fieldset>
                <legend className="label">{t('counselLanguages')}</legend>
                <LanguageChoice value={inviteLanguages} onChange={setInviteLanguages} />
              </fieldset>
              <button className="btn-primary w-full" disabled={busy === 'invite' || inviteLanguages.length === 0}>
                {t('createInviteLink')}
              </button>
            </form>

            {invites.length > 0 && (
              <div className="mt-6 border-t border-blue-100 pt-4">
                <h3 className="text-sm font-semibold text-navy-900">{t('pendingInvites')}</h3>
                <ul className="mt-2 space-y-2">
                  {invites.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 rounded-lg border border-blue-100 p-3">
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold text-navy-900">{item.displayName}</p>
                        <p className="break-all text-navy-600">{item.emailHint}</p>
                        <p className="text-xs text-navy-600">{t('expires')}: {formatDate(item.expiresAt)}</p>
                      </div>
                      <button
                        type="button"
                        className="btn-ghost shrink-0 px-3"
                        disabled={busy === `cancel:${item.id}`}
                        onClick={() => void run(`cancel:${item.id}`, () => api.admin.cancelInvite(item.id))}
                        aria-label={`${t('cancelInvite')}: ${item.displayName}`}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section>
            <h2 className="font-display text-2xl text-navy-900">{t('counsellorsTitle')}</h2>
            {counsellors.length === 0 ? (
              <p className="panel mt-3 p-6 text-center text-navy-600">{t('noCounsellorsYet')}</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {counsellors.map((member) => {
                  const status = statusOf(member);
                  const profile = member.profile;
                  return (
                    <li key={member.userId} className="panel p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display text-lg text-navy-900">{profile?.displayName ?? member.emailHint}</p>
                          {profile?.title && <p className="text-sm text-navy-700">{profile.title}</p>}
                        </div>
                        <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[status]}`}>{statusLabel[status]}</span>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                        <div className="col-span-2 min-w-0 sm:col-span-1">
                          <dt className="text-xs text-navy-600">{t('email')}</dt>
                          <dd className="break-all text-navy-900">{member.emailHint || '-'}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-navy-600">{t('counselLanguages')}</dt>
                          <dd className="text-navy-900">{profile ? languageNames(profile.languages) : '-'}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-navy-600">{t('openRequestsCount')}</dt>
                          <dd className="text-navy-900">{member.openRequests}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-navy-600">{t('lastSignIn')}</dt>
                          <dd className="text-navy-900">{formatDate(member.lastSeenAt)}</dd>
                        </div>
                      </dl>
                      {profile && (profile.bio.en || profile.bio.rw) && (
                        <p className="mt-3 line-clamp-3 text-sm text-navy-700">{(language === 'rw' ? profile.bio.rw : profile.bio.en) || profile.bio.en || profile.bio.rw}</p>
                      )}
                      <div className="mt-4 flex flex-wrap gap-2">
                        {status === 'waiting' && profile && (
                          <button
                            type="button"
                            className="btn-primary flex-1 sm:flex-none"
                            disabled={busy === `approve:${member.userId}`}
                            onClick={() =>
                              void run(`approve:${member.userId}`, () => api.admin.updateProfile(member.userId, { verified: true }), t('adminSaved'))
                            }
                          >
                            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                            {t('approveCounsellor')}
                          </button>
                        )}
                        {profile && !member.disabled && (
                          <button type="button" className="btn-secondary flex-1 sm:flex-none" onClick={() => setEditing({ member, form: toProfileForm(profile) })}>
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                            {t('editProfile')}
                          </button>
                        )}
                        {(status === 'active' || status === 'notTaking') && (
                          <button
                            type="button"
                            className="btn-secondary flex-1 sm:flex-none"
                            disabled={busy === `toggle:${member.userId}`}
                            onClick={() =>
                              void run(
                                `toggle:${member.userId}`,
                                () => api.admin.updateProfile(member.userId, { acceptingRequests: status !== 'active' }),
                                t('adminSaved')
                              )
                            }
                          >
                            {status === 'active' ? <PauseCircle className="h-4 w-4" aria-hidden="true" /> : <PlayCircle className="h-4 w-4" aria-hidden="true" />}
                            {status === 'active' ? t('stopRequests') : t('startRequests')}
                          </button>
                        )}
                        {!member.disabled && (
                          <button
                            type="button"
                            className="btn-ghost flex-1 sm:flex-none"
                            disabled={busy === `reset:${member.userId}`}
                            onClick={() => void passwordLink(member)}
                          >
                            <KeyRound className="h-4 w-4" aria-hidden="true" />
                            {t('newPasswordLink')}
                          </button>
                        )}
                        {member.disabled ? (
                          <button
                            type="button"
                            className="btn-secondary flex-1 sm:flex-none"
                            disabled={busy === `access:${member.userId}`}
                            onClick={() => void run(`access:${member.userId}`, () => api.admin.setAccess(member.userId, true), t('adminSaved'))}
                          >
                            <PlayCircle className="h-4 w-4" aria-hidden="true" />
                            {t('restoreAccess')}
                          </button>
                        ) : (
                          <button type="button" className="btn-ghost flex-1 text-rose-700 hover:bg-rose-50 sm:flex-none" onClick={() => setPausing(member)}>
                            <PauseCircle className="h-4 w-4" aria-hidden="true" />
                            {t('pauseAccess')}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {admins.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-navy-900">{t('roleAdmin')}</h3>
                <ul className="mt-2 space-y-1 text-sm text-navy-700">
                  {admins.map((member) => (
                    <li key={member.userId} className="break-all">
                      {member.emailHint || t('roleAdmin')}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}

      <Modal open={Boolean(shared)} onClose={() => setShared(null)} title={t('linkReadyTitle')}>
        {shared && <ShareLink url={shared.url} message={shared.message} note={shared.note} />}
      </Modal>

      <Modal open={Boolean(pausing)} onClose={() => setPausing(null)} title={t('pauseAccess')}>
        {pausing && (
          <div className="space-y-4">
            <p className="text-sm text-navy-800">
              <strong>{pausing.profile?.displayName ?? pausing.emailHint}</strong>
            </p>
            <p className="muted">{t('pauseAccessConfirm')}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-danger flex-1"
                disabled={busy === `access:${pausing.userId}`}
                onClick={async () => {
                  const done = await run(`access:${pausing.userId}`, () => api.admin.setAccess(pausing.userId, false), t('adminSaved'));
                  if (done) setPausing(null);
                }}
              >
                {t('pauseAccess')}
              </button>
              <button type="button" className="btn-secondary flex-1" onClick={() => setPausing(null)}>
                {t('cancel')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={t('editProfile')} wide>
        {editing && (
          <ProfileFields
            form={editing.form}
            onChange={(form) => setEditing({ ...editing, form })}
            onSubmit={saveProfile}
            busy={busy === `edit:${editing.member.userId}`}
            submitLabel={t('saveChanges')}
            showName
          />
        )}
      </Modal>
    </div>
  );
}
