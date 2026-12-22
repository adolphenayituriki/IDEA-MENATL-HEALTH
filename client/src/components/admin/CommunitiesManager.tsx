import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Alert, Modal, Spinner } from '../ui';
import { useLanguage } from '../../context/LanguageContext';
import { api, getApiError } from '../../services/api';
import type { AdminCommunity, CommunityInput } from '../../types';

const emptyForm = (): CommunityInput => ({
  name: { en: '', rw: '' },
  description: { en: '', rw: '' },
  rules: [],
  displayColor: '#2563eb',
  isActive: true
});

const toForm = (group: AdminCommunity): CommunityInput => ({
  name: { ...group.name },
  description: { ...group.description },
  rules: group.rules.map((rule) => ({ ...rule })),
  displayColor: group.displayColor || '#2563eb',
  isActive: group.isActive
});

/** The admin's list of peer groups: add, edit, show or hide, and delete (with their posts). */
export function CommunitiesManager() {
  const { t, language } = useLanguage();
  const [groups, setGroups] = useState<AdminCommunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<{ id: string | null; form: CommunityInput } | null>(null);
  const [deleting, setDeleting] = useState<AdminCommunity | null>(null);

  const load = useCallback(async () => {
    try {
      setGroups(await api.admin.communities());
    } catch (loadError) {
      setError(getApiError(loadError, t('errorGeneric')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (key: string, action: () => Promise<string | undefined>) => {
    setBusy(key);
    setError('');
    setNotice('');
    try {
      const done = await action();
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

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    const { id, form } = editing;
    const payload: CommunityInput = {
      ...form,
      name: { en: form.name.en.trim(), rw: form.name.rw.trim() },
      description: { en: form.description.en.trim(), rw: form.description.rw.trim() },
      // Empty rule rows are dropped rather than refused.
      rules: form.rules.map((rule) => ({ en: rule.en.trim(), rw: rule.rw.trim() })).filter((rule) => rule.en || rule.rw)
    };
    const saved = await run('save', async () => {
      await (id ? api.admin.updateCommunity(id, payload) : api.admin.createCommunity(payload));
      return t('adminSaved');
    });
    if (saved) setEditing(null);
  };

  const setForm = (patch: Partial<CommunityInput>) => editing && setEditing({ ...editing, form: { ...editing.form, ...patch } });
  const setRule = (index: number, lang: 'en' | 'rw', value: string) =>
    editing && setForm({ rules: editing.form.rules.map((rule, i) => (i === index ? { ...rule, [lang]: value } : rule)) });

  if (loading) return <Spinner label={t('loading')} />;

  return (
    <section className="mt-4" aria-labelledby="admin-groups-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 max-w-2xl">
          <h2 id="admin-groups-title" className="font-display text-xl text-navy-900">{t('adminTabGroups')}</h2>
          <p className="mt-1 text-sm text-navy-700">{t('groupsIntro')}</p>
        </div>
        <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => setEditing({ id: null, form: emptyForm() })}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('addGroup')}
        </button>
      </div>

      <div className="mt-3 space-y-2" aria-live="polite">
        {error && !editing && !deleting && <Alert tone="danger">{error}</Alert>}
        {notice && <Alert>{notice}</Alert>}
      </div>

      {groups.length === 0 ? (
        <p className="panel mt-3 px-6 py-10 text-center text-sm text-navy-600">{t('noGroups')}</p>
      ) : (
        <ul className="panel mt-3 divide-y divide-blue-50 overflow-hidden">
          {groups.map((group) => (
            <li key={group.id} className={`p-3 sm:p-4 ${group.isActive ? '' : 'bg-slate-50'}`}>
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="flex min-w-0 flex-1 gap-3">
                  <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: group.displayColor }} aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-navy-900">{group.name[language] || group.name.en}</p>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                          group.isActive ? 'border-green-200 bg-green-50 text-green-800' : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {group.isActive ? t('shownToPeople') : t('hiddenFromPeople')}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-sm text-navy-700">{group.description[language] || group.description.en}</p>
                    <p className="mt-0.5 break-all text-xs text-navy-600">
                      /{group.slug}
                      <span aria-hidden="true"> · </span>
                      {t('groupPostsCount').replace('{published}', String(group.postCount)).replace('{total}', String(group.totalPosts))}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 md:shrink-0 md:justify-end">
                  <button type="button" className="btn-secondary flex-1 px-3 md:flex-none" onClick={() => setEditing({ id: group.id, form: toForm(group) })}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    {t('edit')}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary flex-1 px-3 md:flex-none"
                    disabled={busy === `active:${group.id}`}
                    onClick={() =>
                      void run(`active:${group.id}`, async () => {
                        await api.admin.updateCommunity(group.id, { isActive: !group.isActive });
                        return t('adminSaved');
                      })
                    }
                  >
                    {group.isActive ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    {group.isActive ? t('hideItem') : t('showItem')}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-3 text-rose-700 hover:bg-rose-50"
                    onClick={() => {
                      setError('');
                      setDeleting(group);
                    }}
                    aria-label={`${t('delete')}: ${group.name[language] || group.name.en}`}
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

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? t('editGroup') : t('addGroup')} wide>
        {editing && (
          <form className="space-y-4" onSubmit={save}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="group-name-en">{t('groupNameEn')}</label>
                <input
                  id="group-name-en"
                  className="input"
                  value={editing.form.name.en}
                  onChange={(event) => setForm({ name: { ...editing.form.name, en: event.target.value } })}
                  minLength={2}
                  maxLength={60}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="group-name-rw">{t('groupNameRw')}</label>
                <input
                  id="group-name-rw"
                  className="input"
                  value={editing.form.name.rw}
                  onChange={(event) => setForm({ name: { ...editing.form.name, rw: event.target.value } })}
                  minLength={2}
                  maxLength={60}
                  required
                />
              </div>
            </div>
            {!editing.id && <p className="-mt-2 text-xs text-navy-600">{t('groupAddressHint')}</p>}
            <div>
              <label className="label" htmlFor="group-desc-en">{t('groupDescEn')}</label>
              <textarea
                id="group-desc-en"
                className="input min-h-[72px]"
                value={editing.form.description.en}
                onChange={(event) => setForm({ description: { ...editing.form.description, en: event.target.value } })}
                minLength={2}
                maxLength={300}
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="group-desc-rw">{t('groupDescRw')}</label>
              <textarea
                id="group-desc-rw"
                className="input min-h-[72px]"
                value={editing.form.description.rw}
                onChange={(event) => setForm({ description: { ...editing.form.description, rw: event.target.value } })}
                minLength={2}
                maxLength={300}
                required
              />
            </div>

            <fieldset className="space-y-3">
              <legend className="label">{t('groupRules')}</legend>
              {editing.form.rules.map((rule, index) => (
                <div key={index} className="flex gap-2 rounded-lg border border-blue-100 p-2">
                  <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                    <input
                      className="input"
                      value={rule.en}
                      onChange={(event) => setRule(index, 'en', event.target.value)}
                      placeholder={t('groupRuleEn')}
                      aria-label={`${t('groupRuleEn')} ${index + 1}`}
                      minLength={2}
                      maxLength={200}
                      required={Boolean(rule.rw)}
                    />
                    <input
                      className="input"
                      value={rule.rw}
                      onChange={(event) => setRule(index, 'rw', event.target.value)}
                      placeholder={t('groupRuleRw')}
                      aria-label={`${t('groupRuleRw')} ${index + 1}`}
                      minLength={2}
                      maxLength={200}
                      required={Boolean(rule.en)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn-ghost shrink-0 self-start px-2"
                    onClick={() => setForm({ rules: editing.form.rules.filter((_, i) => i !== index) })}
                    aria-label={`${t('remove')} ${index + 1}`}
                    title={t('remove')}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
              {editing.form.rules.length < 10 && (
                <button type="button" className="btn-ghost w-full sm:w-auto" onClick={() => setForm({ rules: [...editing.form.rules, { en: '', rw: '' }] })}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t('addRule')}
                </button>
              )}
            </fieldset>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-3 text-sm font-semibold text-navy-900" htmlFor="group-color">
                <input
                  id="group-color"
                  type="color"
                  className="h-11 w-14 cursor-pointer rounded-lg border border-blue-100 bg-white p-1"
                  value={editing.form.displayColor}
                  onChange={(event) => setForm({ displayColor: event.target.value })}
                />
                {t('groupColor')}
              </label>
              <label className="flex min-h-[44px] flex-1 items-center gap-3 rounded-lg border border-blue-100 px-3 text-sm font-semibold text-navy-900">
                <input type="checkbox" className="h-5 w-5 accent-blue-600" checked={editing.form.isActive} onChange={(event) => setForm({ isActive: event.target.checked })} />
                {t('showToPeople')}
              </label>
            </div>

            {error && <Alert tone="danger">{error}</Alert>}
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary flex-1" disabled={busy === 'save'}>{t('saveChanges')}</button>
              <button type="button" className="btn-secondary flex-1" onClick={() => setEditing(null)}>{t('cancel')}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title={t('deleteGroupTitle')}>
        {deleting && (
          <div className="space-y-4">
            <p className="text-sm font-semibold text-navy-900">{deleting.name[language] || deleting.name.en}</p>
            <Alert tone={deleting.totalPosts > 0 ? 'warning' : 'info'}>{t('deleteGroupText').replace('{count}', String(deleting.totalPosts))}</Alert>
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-danger flex-1"
                disabled={busy === `delete:${deleting.id}`}
                onClick={async () => {
                  const done = await run(`delete:${deleting.id}`, async () => {
                    const result = await api.admin.deleteCommunity(deleting.id);
                    return t('groupDeleted').replace('{count}', String(result.deletedPosts));
                  });
                  if (done) setDeleting(null);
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
