import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Check,
  Clock,
  Copy,
  KeyRound,
  LayoutDashboard,
  Mail,
  MessageCircle,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  X
} from 'lucide-react';
import { Alert, Modal, Spinner } from '../components/ui';
import { StaffSignIn } from '../components/StaffSignIn';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { api, getApiError } from '../services/api';
import { CrisisContactsManager } from '../components/admin/CrisisContactsManager';
import { CommunitiesManager } from '../components/admin/CommunitiesManager';
import { AdminReportsPanel } from '../components/admin/AdminReportsPanel';
import { LanguageChoice, ProfileFields, splitTopics, toProfileForm, type ProfileForm } from '../components/StaffProfileFields';
import type { Language, StaffInvite, StaffMember } from '../types';

/**
 * The address a counsellor opens, the same form as in the email. The secret is in the path
 * because email click tracking can drop a "#..." part; the join page removes it from the
 * address bar as soon as it has read it.
 */
export function staffLinkUrl(token: string, language: Language): string {
  return `${window.location.origin}${language === 'rw' ? '/rw' : ''}/staff/join/${encodeURIComponent(token)}`;
}

type Status = 'admin' | 'paused' | 'waiting' | 'active' | 'notTaking';
type Tab = 'counsellors' | 'reports' | 'contacts' | 'groups';
// The overview opens first: how the service is doing, before managing it.
const TABS: Tab[] = ['reports', 'counsellors', 'contacts', 'groups'];

interface Removal {
  member: StaffMember;
  choice: 'reassign' | 'close' | '';
  reassignTo: string;
  confirmed: boolean;
}
type Filter = 'all' | 'waiting' | 'active' | 'notTaking' | 'paused';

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
  const { t } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [invites, setInvites] = useState<StaffInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [expanded, setExpanded] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteLanguages, setInviteLanguages] = useState<Language[]>(['rw', 'en']);
  const [inviteMailLanguage, setInviteMailLanguage] = useState<Language>('rw');
  const [shared, setShared] = useState<{ title: string; url: string; message: string; note: string } | null>(null);
  const [editing, setEditing] = useState<{ member: StaffMember; form: ProfileForm } | null>(null);
  const [pausing, setPausing] = useState<StaffMember | null>(null);
  const [removing, setRemoving] = useState<Removal | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as Tab | null;
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : 'reports';
  const chooseTab = (next: Tab) => {
    setError('');
    setNotice('');
    setSearchParams(next === 'reports' ? {} : { tab: next }, { replace: true });
  };

  const isAdmin = user?.role === 'admin';
  const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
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

  const closeInvite = () => {
    setInviteOpen(false);
    setShared(null);
  };

  const mailNotice = (result: { emailSent?: boolean; emailConfigured?: boolean; emailReason?: string }) => {
    if (result.emailSent) return t('emailSentNotice');
    if (result.emailConfigured === false) return t('emailNotConfiguredNotice');
    if (result.emailReason === 'no_email') return t('emailMissingNotice');
    return t('emailSendFailedNotice');
  };

  const invite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await run('invite', async () => {
      const result = await api.admin.invite({
        email: inviteEmail.trim(),
        displayName: inviteName.trim(),
        languages: inviteLanguages,
        emailLanguage: inviteMailLanguage
      });
      setShared({
        title: t('linkReadyTitle'),
        url: staffLinkUrl(result.token, inviteMailLanguage),
        message: t('inviteMessage'),
        note: t('linkReadyText')
      });
      setNotice(mailNotice(result));
      setInviteName('');
      setInviteEmail('');
    });
  };

  const passwordLink = (member: StaffMember) =>
    run(`reset:${member.userId}`, async () => {
      const result = await api.admin.passwordLink(member.userId);
      const linkLanguage = member.profile?.languages.includes('rw') ? 'rw' : 'en';
      setShared({
        title: t('newPasswordLink'),
        url: staffLinkUrl(result.token, linkLanguage),
        message: t('resetMessage'),
        note: `${t('newPasswordLinkText')} ${t('linkReadyText')}`
      });
      setNotice(mailNotice(result));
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

  const removeCounsellor = async () => {
    if (!removing) return;
    const { member, choice, reassignTo } = removing;
    let result = { moved: 0, closed: 0 };
    const done = await run(`remove:${member.userId}`, async () => {
      result = await api.admin.deleteCounsellor(
        member.userId,
        member.openRequests > 0 && choice ? { openRequests: choice, ...(choice === 'reassign' ? { reassignTo } : {}) } : {}
      );
    });
    if (done) {
      setNotice(
        result.moved > 0
          ? t('counsellorRemovedMoved').replace('{count}', String(result.moved))
          : result.closed > 0
            ? t('counsellorRemovedClosed').replace('{count}', String(result.closed))
            : t('counsellorRemoved')
      );
      setRemoving(null);
      setExpanded(null);
    }
  };

  const openRemoval = (member: StaffMember) => {
    setError('');
    setRemoving({ member, choice: '', reassignTo: '', confirmed: false });
  };

  if (authLoading) return <Spinner label={t('loading')} />;

  if (!isAdmin) {
    return (
      <StaffSignIn
        title={t('adminSignInTitle')}
        text={t('adminSignInText')}
        hint={t('adminForgotHint')}
        roles={['admin']}
        wrongAccount={t('notAdminAccount')}
      />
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
  const countOf = (status: Status) => counsellors.filter((member) => statusOf(member) === status).length;
  const visible = filter === 'all' ? counsellors : counsellors.filter((member) => statusOf(member) === filter);
  const languageNames = (codes: Language[]) => codes.map((code) => (code === 'rw' ? t('kinyarwanda') : t('english'))).join(', ');

  const stats: Array<{ label: string; value: number; icon: typeof Clock; alert?: boolean; go: () => void }> = [
    { label: t('statusWaitingApproval'), value: countOf('waiting'), icon: Clock, alert: countOf('waiting') > 0, go: () => setFilter('waiting') },
    { label: t('statusActive'), value: countOf('active'), icon: UserCheck, go: () => setFilter('active') },
    { label: t('pendingInvites'), value: invites.length, icon: Mail, go: () => document.getElementById('admin-invites')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
    { label: t('statusPaused'), value: countOf('paused'), icon: PauseCircle, go: () => setFilter('paused') }
  ];
  const filters: Array<[Filter, string, number]> = [
    ['all', t('filterAll'), counsellors.length],
    ['waiting', t('statusWaitingApproval'), countOf('waiting')],
    ['active', t('statusActive'), countOf('active')],
    ['notTaking', t('statusNotTaking'), countOf('notTaking')],
    ['paused', t('statusPaused'), countOf('paused')]
  ];

  return (
    <div className="-mt-2 sm:-mt-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">{t('navAdmin')}</p>
          <h1 className="mt-1 font-display text-2xl text-navy-900 sm:text-3xl">{t('adminTitle')}</h1>
          <p className="mt-1 text-sm text-navy-600">{t('adminManageSubtitle')}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {tab === 'counsellors' && (
            <button type="button" className="btn-primary flex-1 sm:flex-none" onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {t('inviteCounsellor')}
            </button>
          )}
          <Link to="/dashboard" className="btn-secondary flex-1 sm:flex-none">
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            {t('navDashboard')}
          </Link>
          {tab === 'counsellors' && (
            <button type="button" className="btn-ghost px-3" onClick={() => void load()} aria-label={t('refresh')} title={t('refresh')}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="-mx-4 mt-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex min-w-max gap-1 border-b border-blue-100" role="tablist" aria-label={t('navAdmin')}>
          {TABS.map((key) => {
            const label =
              key === 'counsellors' ? t('counsellorsTitle') : key === 'reports' ? t('adminTabOverview') : key === 'contacts' ? t('adminTabContacts') : t('adminTabGroups');
            const selected = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                id={`admin-tab-${key}`}
                aria-selected={selected}
                aria-controls="admin-tab-panel"
                onClick={() => chooseTab(key)}
                className={`-mb-px min-h-[44px] border-b-2 px-3 text-sm font-semibold transition focus-ring sm:px-4 ${
                  selected ? 'border-blue-600 text-blue-700' : 'border-transparent text-navy-600 hover:text-navy-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div id="admin-tab-panel" role="tabpanel" aria-labelledby={`admin-tab-${tab}`}>
      {tab === 'reports' ? (
        <AdminReportsPanel />
      ) : tab === 'contacts' ? (
        <CrisisContactsManager />
      ) : tab === 'groups' ? (
        <CommunitiesManager />
      ) : (
      <>
      <div className="mt-4 space-y-2" aria-live="polite">
        {error && !removing && <Alert tone="danger">{error}</Alert>}
        {notice && <Alert>{notice}</Alert>}
      </div>

      {loading ? (
        <Spinner label={t('loading')} />
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
            {stats.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.go}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left transition focus-ring sm:p-4 ${
                    item.alert ? 'border-gold-300 bg-gold-50 hover:bg-gold-100' : 'border-blue-100 bg-white hover:bg-blue-50'
                  }`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.alert ? 'bg-gold-400 text-navy-900' : 'bg-blue-50 text-blue-700'}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-2xl leading-none text-navy-900">{item.value}</span>
                    <span className="mt-1 block text-xs leading-snug text-navy-700">{item.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <section className="mt-6" aria-labelledby="admin-counsellors">
            <h2 id="admin-counsellors" className="font-display text-xl text-navy-900">{t('counsellorsTitle')}</h2>
            <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label={t('counsellorsTitle')}>
              {filters.map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  aria-pressed={filter === key}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition focus-ring ${
                    filter === key ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-200 bg-white text-navy-700 hover:bg-blue-50'
                  }`}
                >
                  {label}
                  <span className={`rounded-full px-1.5 text-xs ${filter === key ? 'bg-white/20' : 'bg-blue-50 text-blue-800'}`}>{count}</span>
                </button>
              ))}
            </div>

            {counsellors.length === 0 ? (
              <div className="panel mt-3 flex flex-col items-center gap-3 px-6 py-10 text-center">
                <p className="text-sm text-navy-600">{t('noCounsellorsYet')}</p>
                <button type="button" className="btn-primary" onClick={() => setInviteOpen(true)}>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  {t('inviteCounsellor')}
                </button>
              </div>
            ) : visible.length === 0 ? (
              <p className="panel mt-3 px-6 py-10 text-center text-sm text-navy-600">{t('noCounsellorsFilter')}</p>
            ) : (
              <ul className="panel mt-3 divide-y divide-blue-50 overflow-hidden">
                {visible.map((member) => {
                  const status = statusOf(member);
                  const profile = member.profile;
                  const open = expanded === member.userId;
                  return (
                    <li key={member.userId} className="p-3 sm:p-4">
                      <div className="flex flex-col gap-3 md:flex-row md:items-center">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-navy-900">{profile?.displayName ?? member.emailHint}</p>
                            <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>{statusLabel[status]}</span>
                          </div>
                          <p className="mt-0.5 break-words text-sm text-navy-700">
                            {[profile?.title, profile ? languageNames(profile.languages) : null, member.emailHint].filter(Boolean).join(' · ')}
                          </p>
                          <p className="mt-0.5 text-xs text-navy-600">
                            {t('openRequestsCount')}: <strong className="text-navy-900">{member.openRequests}</strong>
                            <span aria-hidden="true"> · </span>
                            {t('lastSignIn')}: {formatDate(member.lastSeenAt)}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2 md:shrink-0 md:justify-end">
                          {status === 'waiting' && profile && (
                            <button
                              type="button"
                              className="btn-primary flex-1 px-3 md:flex-none"
                              disabled={busy === `approve:${member.userId}`}
                              onClick={() => void run(`approve:${member.userId}`, () => api.admin.updateProfile(member.userId, { verified: true }), t('adminSaved'))}
                            >
                              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                              {t('approveCounsellor')}
                            </button>
                          )}
                          {status === 'paused' ? (
                            <button
                              type="button"
                              className="btn-secondary flex-1 px-3 md:flex-none"
                              disabled={busy === `access:${member.userId}`}
                              onClick={() => void run(`access:${member.userId}`, () => api.admin.setAccess(member.userId, true), t('adminSaved'))}
                            >
                              <PlayCircle className="h-4 w-4" aria-hidden="true" />
                              {t('restoreAccess')}
                            </button>
                          ) : (
                            profile && (
                              <button type="button" className="btn-secondary flex-1 px-3 md:flex-none" onClick={() => setEditing({ member, form: toProfileForm(profile) })}>
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                                {t('editProfile')}
                              </button>
                            )
                          )}
                          {status === 'paused' && (
                            <button
                              type="button"
                              className="btn-ghost px-3 text-rose-700 hover:bg-rose-50"
                              onClick={() => openRemoval(member)}
                              aria-label={`${t('removeCounsellor')}: ${profile?.displayName ?? member.emailHint}`}
                              title={t('removeCounsellor')}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                          {status !== 'paused' && (
                            <button
                              type="button"
                              className="btn-ghost px-3"
                              aria-expanded={open}
                              aria-controls={`more-${member.userId}`}
                              onClick={() => setExpanded(open ? null : member.userId)}
                            >
                              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                              <span className="sr-only sm:not-sr-only">{t('moreActions')}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {open && status !== 'paused' && (
                        <div id={`more-${member.userId}`} className="mt-3 flex flex-wrap gap-2 rounded-lg bg-blue-50/60 p-2">
                          {(status === 'active' || status === 'notTaking') && (
                            <button
                              type="button"
                              className="btn-secondary flex-1 px-3 sm:flex-none"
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
                          <button
                            type="button"
                            className="btn-secondary flex-1 px-3 sm:flex-none"
                            disabled={busy === `reset:${member.userId}`}
                            onClick={() => void passwordLink(member)}
                          >
                            <KeyRound className="h-4 w-4" aria-hidden="true" />
                            {t('newPasswordLink')}
                          </button>
                          <button type="button" className="btn-ghost flex-1 px-3 text-rose-700 hover:bg-rose-50 sm:flex-none" onClick={() => setPausing(member)}>
                            <PauseCircle className="h-4 w-4" aria-hidden="true" />
                            {t('pauseAccess')}
                          </button>
                          <button type="button" className="btn-ghost flex-1 px-3 text-rose-700 hover:bg-rose-50 sm:flex-none" onClick={() => openRemoval(member)}>
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            {t('removeCounsellor')}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <section id="admin-invites" className="scroll-mt-24" aria-labelledby="admin-invites-title">
              <h2 id="admin-invites-title" className="font-display text-lg text-navy-900">
                {t('pendingInvites')} <span className="text-sm text-navy-600">({invites.length})</span>
              </h2>
              {invites.length === 0 ? (
                <p className="mt-2 text-sm text-navy-600">-</p>
              ) : (
                <ul className="panel mt-2 divide-y divide-blue-50 overflow-hidden">
                  {invites.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold text-navy-900">{item.displayName}</p>
                        <p className="break-all text-xs text-navy-600">
                          {item.emailHint} · {t('expires')}: {formatDate(item.expiresAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-ghost shrink-0 px-3"
                        disabled={busy === `cancel:${item.id}`}
                        onClick={() => void run(`cancel:${item.id}`, () => api.admin.cancelInvite(item.id))}
                        aria-label={`${t('cancelInvite')}: ${item.displayName}`}
                        title={t('cancelInvite')}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {admins.length > 0 && (
              <section aria-labelledby="admin-admins">
                <h2 id="admin-admins" className="font-display text-lg text-navy-900">{t('roleAdmin')}</h2>
                <ul className="panel mt-2 divide-y divide-blue-50 overflow-hidden text-sm">
                  {admins.map((member) => (
                    <li key={member.userId} className="flex items-center justify-between gap-3 px-3 py-2.5">
                      <span className="break-all text-navy-900">{member.emailHint || t('roleAdmin')}</span>
                      <span className="shrink-0 text-xs text-navy-600">{t('lastSignIn')}: {formatDate(member.lastSeenAt)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </>
      )}
      </>
      )}
      </div>

      <Modal open={inviteOpen} onClose={closeInvite} title={shared ? shared.title : t('inviteCounsellor')}>
        {shared ? (
          <div className="space-y-4">
            <ShareLink url={shared.url} message={shared.message} note={shared.note} />
            <button type="button" className="btn-ghost w-full" onClick={() => setShared(null)}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {t('inviteAnother')}
            </button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={invite}>
            <p className="muted">{t('inviteCounsellorText')}</p>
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
              <LanguageChoice
                value={inviteLanguages}
                onChange={(next) => {
                  setInviteLanguages(next);
                  // Someone who counsels in one language reads the email in it too; the admin can still change it.
                  if (next.length === 1) setInviteMailLanguage(next[0]);
                }}
              />
            </fieldset>
            <fieldset>
              <legend className="label">{t('inviteEmailLanguage')}</legend>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['rw', t('kinyarwanda')],
                    ['en', t('english')]
                  ] as Array<[Language, string]>
                ).map(([code, label]) => (
                  <label
                    key={code}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition ${
                      inviteMailLanguage === code ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-blue-200 bg-white text-navy-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="invite-mail-language"
                      className="h-4 w-4 accent-blue-600"
                      checked={inviteMailLanguage === code}
                      onChange={() => setInviteMailLanguage(code)}
                    />
                    {label}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-navy-600">{t('inviteEmailLanguageHint')}</p>
            </fieldset>
            {error && <Alert tone="danger">{error}</Alert>}
            <button className="btn-primary w-full" disabled={busy === 'invite' || inviteLanguages.length === 0}>
              {t('createInviteLink')}
            </button>
          </form>
        )}
      </Modal>

      {/* A password link opened from a counsellor row (not from the invite dialog). */}
      <Modal open={Boolean(shared) && !inviteOpen} onClose={() => setShared(null)} title={shared?.title}>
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
                  if (done) {
                    setPausing(null);
                    setExpanded(null);
                  }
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

      <Modal open={Boolean(removing)} onClose={() => setRemoving(null)} title={t('removeCounsellor')}>
        {removing && (() => {
          const { member } = removing;
          const targets = counsellors.filter(
            (other) => other.userId !== member.userId && !other.disabled && other.profile?.verified
          );
          const needsChoice = member.openRequests > 0;
          const ready =
            removing.confirmed &&
            (!needsChoice || removing.choice === 'close' || (removing.choice === 'reassign' && Boolean(removing.reassignTo)));
          const update = (patch: Partial<Removal>) => setRemoving({ ...removing, ...patch });
          return (
            <div className="space-y-4">
              <p className="text-sm text-navy-800">
                <strong>{member.profile?.displayName ?? member.emailHint}</strong>
                {member.profile && member.emailHint ? <span className="text-navy-600"> · {member.emailHint}</span> : null}
              </p>
              <p className="muted">{t('removeCounsellorText')}</p>

              {needsChoice && (
                <fieldset className="space-y-2">
                  <legend className="mb-2 text-sm font-semibold text-navy-900">
                    {t('removeOpenRequests').replace('{count}', String(member.openRequests))}
                  </legend>
                  <label
                    className={`flex gap-3 rounded-lg border p-3 text-sm ${
                      targets.length === 0 ? 'cursor-not-allowed border-slate-200 opacity-60' : 'cursor-pointer border-blue-100'
                    } ${removing.choice === 'reassign' ? 'border-blue-500 bg-blue-50' : ''}`}
                  >
                    <input
                      type="radio"
                      name="open-requests"
                      className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600"
                      checked={removing.choice === 'reassign'}
                      disabled={targets.length === 0}
                      onChange={() => update({ choice: 'reassign' })}
                    />
                    <span>
                      <span className="block font-semibold text-navy-900">{t('moveConversations')}</span>
                      <span className="block text-navy-600">{targets.length === 0 ? t('noOneToMoveTo') : t('moveConversationsHint')}</span>
                    </span>
                  </label>
                  {removing.choice === 'reassign' && targets.length > 0 && (
                    <div className="pl-1">
                      <label className="label" htmlFor="reassign-to">{t('moveTo')}</label>
                      <select id="reassign-to" className="input" value={removing.reassignTo} onChange={(event) => update({ reassignTo: event.target.value })}>
                        <option value="">{t('chooseCounsellor')}</option>
                        {targets.map((other) => (
                          <option key={other.userId} value={other.profile!.id}>
                            {other.profile!.displayName} ({t('openRequestsCount')}: {other.openRequests})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <label className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${removing.choice === 'close' ? 'border-blue-500 bg-blue-50' : 'border-blue-100'}`}>
                    <input
                      type="radio"
                      name="open-requests"
                      className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600"
                      checked={removing.choice === 'close'}
                      onChange={() => update({ choice: 'close', reassignTo: '' })}
                    />
                    <span>
                      <span className="block font-semibold text-navy-900">{t('closeConversations')}</span>
                      <span className="block text-navy-600">{t('closeConversationsHint')}</span>
                    </span>
                  </label>
                </fieldset>
              )}

              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 text-sm font-semibold text-rose-900">
                <input type="checkbox" className="h-5 w-5 shrink-0 accent-rose-600" checked={removing.confirmed} onChange={(event) => update({ confirmed: event.target.checked })} />
                {t('removeConfirm')}
              </label>

              {error && <Alert tone="danger">{error}</Alert>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-danger flex-1"
                  disabled={!ready || busy === `remove:${member.userId}`}
                  onClick={() => void removeCounsellor()}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {t('removeCounsellor')}
                </button>
                <button type="button" className="btn-secondary flex-1" onClick={() => setRemoving(null)}>
                  {t('cancel')}
                </button>
              </div>
            </div>
          );
        })()}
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
