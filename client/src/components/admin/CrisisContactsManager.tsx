import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import { Alert, Modal, Spinner } from '../ui';
import { useLanguage } from '../../context/LanguageContext';
import { api, getApiError, getApiErrorCode } from '../../services/api';
import type { TranslationKey } from '../../i18n/translations';
import type { AdminCrisisContact, CrisisCategory, CrisisContactInput } from '../../types';

const CATEGORIES: Array<[CrisisCategory, TranslationKey]> = [
  ['emergency', 'categoryEmergency'],
  ['health', 'categoryHealth'],
  ['counselling', 'categoryCounselling'],
  ['child', 'categoryChild'],
  ['gbv', 'categoryGbv']
];

const today = () => new Date().toISOString().slice(0, 10);

const emptyForm = (): CrisisContactInput => ({
  name: '',
  phone: '',
  description: { en: '', rw: '' },
  category: 'counselling',
  sourceUrl: 'https://',
  verifiedAt: today(),
  priority: 100,
  active: true
});

function toForm(contact: AdminCrisisContact): CrisisContactInput {
  return {
    name: contact.name,
    phone: contact.phone,
    description: { ...contact.description },
    category: contact.category,
    sourceUrl: contact.sourceUrl,
    verifiedAt: contact.verifiedAt ? contact.verifiedAt.slice(0, 10) : today(),
    priority: contact.priority,
    active: contact.active
  };
}

/** The admin's list of crisis numbers: add, edit, show or hide, and delete. */
export function CrisisContactsManager() {
  const { t } = useLanguage();
  const [contacts, setContacts] = useState<AdminCrisisContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<{ id: string | null; form: CrisisContactInput } | null>(null);
  const [deleting, setDeleting] = useState<AdminCrisisContact | null>(null);

  const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const categoryLabel = (category: string) => {
    const key = CATEGORIES.find(([value]) => value === category)?.[1];
    return key ? t(key) : category;
  };

  const load = useCallback(async () => {
    try {
      setContacts(await api.admin.crisisContacts());
    } catch (loadError) {
      setError(getApiError(loadError, t('errorGeneric')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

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
      setError(getApiErrorCode(actionError) === 'last_contact' ? t('lastContactError') : getApiError(actionError, t('errorGeneric')));
      return false;
    } finally {
      setBusy('');
    }
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    const { id, form } = editing;
    const payload: CrisisContactInput = {
      ...form,
      name: form.name.trim(),
      phone: form.phone.trim(),
      description: { en: form.description.en.trim(), rw: form.description.rw.trim() },
      sourceUrl: form.sourceUrl.trim()
    };
    const saved = await run('save', () => (id ? api.admin.updateCrisisContact(id, payload) : api.admin.createCrisisContact(payload)), t('adminSaved'));
    if (saved) setEditing(null);
  };

  const setForm = (patch: Partial<CrisisContactInput>) => editing && setEditing({ ...editing, form: { ...editing.form, ...patch } });

  if (loading) return <Spinner label={t('loading')} />;

  return (
    <section className="mt-4" aria-labelledby="admin-contacts-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 max-w-2xl">
          <h2 id="admin-contacts-title" className="font-display text-xl text-navy-900">{t('adminTabContacts')}</h2>
          <p className="mt-1 text-sm text-navy-700">{t('contactsIntro')}</p>
          <p className="mt-1 text-xs text-navy-600">{t('contactsOfflineNote')}</p>
        </div>
        <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => setEditing({ id: null, form: emptyForm() })}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('addContact')}
        </button>
      </div>

      <div className="mt-3 space-y-2" aria-live="polite">
        {error && !editing && !deleting && <Alert tone="danger">{error}</Alert>}
        {notice && <Alert>{notice}</Alert>}
      </div>

      {contacts.length === 0 ? (
        <p className="panel mt-3 px-6 py-10 text-center text-sm text-navy-600">{t('noContacts')}</p>
      ) : (
        <ul className="panel mt-3 divide-y divide-blue-50 overflow-hidden">
          {contacts.map((contact) => (
            <li key={contact.id} className={`p-3 sm:p-4 ${contact.active ? '' : 'bg-slate-50'}`}>
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-navy-900">{contact.name}</p>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                        contact.active ? 'border-green-200 bg-green-50 text-green-800' : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      {contact.active ? t('shownToPeople') : t('hiddenFromPeople')}
                    </span>
                  </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-navy-700">
                    <a href={`tel:${contact.phone.replace(/[\s-]/g, '')}`} className="inline-flex items-center gap-1 font-semibold text-blue-700 underline-offset-2 hover:underline">
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      {contact.phone}
                    </a>
                    <span aria-hidden="true">·</span>
                    <span>{categoryLabel(contact.category)}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-navy-600">
                    {t('checkedOn')}: {contact.verifiedAt ? dateFormat.format(new Date(contact.verifiedAt)) : '-'}
                    <span aria-hidden="true"> · </span>
                    {t('contactPriority')}: {contact.priority}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 md:shrink-0 md:justify-end">
                  <button type="button" className="btn-secondary flex-1 px-3 md:flex-none" onClick={() => setEditing({ id: contact.id, form: toForm(contact) })}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    {t('edit')}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary flex-1 px-3 md:flex-none"
                    disabled={busy === `active:${contact.id}`}
                    onClick={() => void run(`active:${contact.id}`, () => api.admin.updateCrisisContact(contact.id, { active: !contact.active }), t('adminSaved'))}
                  >
                    {contact.active ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    {contact.active ? t('hideItem') : t('showItem')}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-3 text-rose-700 hover:bg-rose-50"
                    onClick={() => {
                      setError('');
                      setDeleting(contact);
                    }}
                    aria-label={`${t('delete')}: ${contact.name}`}
                    title={t('delete')}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? t('editContact') : t('addContact')} wide>
        {editing && (
          <form className="space-y-4" onSubmit={save}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="contact-name">{t('contactName')}</label>
                <input id="contact-name" className="input" value={editing.form.name} onChange={(event) => setForm({ name: event.target.value })} minLength={2} maxLength={80} required />
              </div>
              <div>
                <label className="label" htmlFor="contact-phone">{t('contactPhone')}</label>
                <input
                  id="contact-phone"
                  className="input"
                  type="tel"
                  inputMode="tel"
                  value={editing.form.phone}
                  onChange={(event) => setForm({ phone: event.target.value })}
                  pattern="[+0-9][0-9 \-]*"
                  maxLength={30}
                  required
                />
                <p className="mt-1 text-xs text-navy-600">{t('contactPhoneHint')}</p>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="contact-category">{t('contactCategory')}</label>
              <select id="contact-category" className="input" value={editing.form.category} onChange={(event) => setForm({ category: event.target.value as CrisisCategory })}>
                {CATEGORIES.map(([value, key]) => (
                  <option key={value} value={value}>{t(key)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="contact-desc-en">{t('contactDescEn')}</label>
              <textarea
                id="contact-desc-en"
                className="input min-h-[72px]"
                value={editing.form.description.en}
                onChange={(event) => setForm({ description: { ...editing.form.description, en: event.target.value } })}
                minLength={2}
                maxLength={300}
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="contact-desc-rw">{t('contactDescRw')}</label>
              <textarea
                id="contact-desc-rw"
                className="input min-h-[72px]"
                value={editing.form.description.rw}
                onChange={(event) => setForm({ description: { ...editing.form.description, rw: event.target.value } })}
                minLength={2}
                maxLength={300}
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="contact-source">{t('contactSource')}</label>
              <input id="contact-source" className="input" type="url" value={editing.form.sourceUrl} onChange={(event) => setForm({ sourceUrl: event.target.value })} maxLength={300} required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="contact-verified">{t('contactVerified')}</label>
                <input id="contact-verified" className="input" type="date" max={today()} value={editing.form.verifiedAt} onChange={(event) => setForm({ verifiedAt: event.target.value })} required />
              </div>
              <div>
                <label className="label" htmlFor="contact-priority">{t('contactPriority')}</label>
                <input
                  id="contact-priority"
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={1000}
                  step={1}
                  value={editing.form.priority}
                  onChange={(event) => setForm({ priority: Number(event.target.value) })}
                  required
                />
                <p className="mt-1 text-xs text-navy-600">{t('contactPriorityHint')}</p>
              </div>
            </div>
            <label className="flex min-h-[44px] items-center gap-3 rounded-lg border border-blue-100 px-3 text-sm font-semibold text-navy-900">
              <input type="checkbox" className="h-5 w-5 accent-blue-600" checked={editing.form.active} onChange={(event) => setForm({ active: event.target.checked })} />
              {t('showToPeople')}
            </label>
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary flex-1" disabled={busy === 'save'}>{t('saveChanges')}</button>
              <button type="button" className="btn-secondary flex-1" onClick={() => setEditing(null)}>{t('cancel')}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title={t('deleteContactTitle')}>
        {deleting && (
          <div className="space-y-4">
            <p className="text-sm text-navy-800">
              <strong>{deleting.name}</strong> · {deleting.phone}
            </p>
            <p className="muted">{t('deleteContactText')}</p>
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-danger flex-1"
                disabled={busy === `delete:${deleting.id}`}
                onClick={async () => {
                  if (await run(`delete:${deleting.id}`, () => api.admin.deleteCrisisContact(deleting.id), t('itemDeleted'))) setDeleting(null);
                }}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t('delete')}
              </button>
              <button type="button" className="btn-secondary flex-1" onClick={() => setDeleting(null)}>{t('cancel')}</button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
