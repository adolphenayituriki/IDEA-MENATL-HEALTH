import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { BadgeCheck, Camera, Clock, Trash2, UserRoundPen } from 'lucide-react';
import { api, getApiError, getApiErrorCode } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { StaffProfile } from '../types';
import { resizeToSquareJpeg } from '../utils/resizeImage';
import { Alert, Modal, Spinner } from './ui';
import { ProfileFields, splitTopics, toProfileForm, type ProfileForm } from './StaffProfileFields';

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

/**
 * "My profile" on the counsellor desk: the counsellor keeps their own photo, name, title, bio,
 * languages, topics and reply time up to date, and can pause new requests while away.
 * Approval stays with the admin.
 */
export function MyProfileButton() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn-secondary px-3" onClick={() => setOpen(true)} aria-haspopup="dialog" title={t('myProfile')}>
        <UserRoundPen className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">{t('myProfile')}</span>
        <span className="sr-only sm:hidden">{t('myProfile')}</span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('myProfile')} wide>
        {open && <MyProfileEditor />}
      </Modal>
    </>
  );
}

function MyProfileEditor() {
  const { t } = useLanguage();
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  // A photo address that failed to load; the initials show instead of a broken picture.
  const [brokenPhoto, setBrokenPhoto] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    api.staff
      .myProfile()
      .then((result) => {
        if (!active) return;
        setProfile(result);
        setForm(toProfileForm(result));
      })
      .catch((failure) => active && setLoadError(getApiError(failure, t('errorGeneric'))));
    return () => {
      active = false;
    };
  }, [t]);

  const show = (message: string) => {
    setError('');
    setNotice(message);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const result = await api.staff.updateMyProfile({
        displayName: form.displayName.trim(),
        title: form.title.trim(),
        bio: { en: form.bioEn.trim(), rw: form.bioRw.trim() },
        languages: form.languages,
        specialties: splitTopics(form.specialties),
        responseTimeHours: form.responseTimeHours
      });
      setProfile(result);
      show(t('profileSaved'));
    } catch (failure) {
      setError(getApiErrorCode(failure) === 'bio_required' ? t('profileBioRequired') : getApiError(failure, t('errorGeneric')));
    } finally {
      setSaving(false);
    }
  };

  const toggleAccepting = async () => {
    if (!profile) return;
    const next = !profile.acceptingRequests;
    setProfile({ ...profile, acceptingRequests: next });
    try {
      setProfile(await api.staff.updateMyProfile({ acceptingRequests: next }));
      show(next ? t('acceptingOnNotice') : t('acceptingOffNotice'));
    } catch (failure) {
      setProfile({ ...profile, acceptingRequests: !next });
      setError(getApiError(failure, t('errorGeneric')));
    }
  };

  const choosePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setNotice('');
    setError('');
    try {
      const image = await resizeToSquareJpeg(file);
      setProfile(await api.staff.uploadMyPhoto(image));
      show(t('photoSaved'));
    } catch (failure) {
      const code = failure instanceof Error ? failure.message : '';
      setError(code === 'not_image' ? t('photoInvalid') : code === 'too_large' ? t('photoTooLarge') : getApiError(failure, t('errorGeneric')));
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setPhotoBusy(true);
    setError('');
    try {
      setProfile(await api.staff.removeMyPhoto());
      show(t('photoRemoved'));
    } catch (failure) {
      setError(getApiError(failure, t('errorGeneric')));
    } finally {
      setPhotoBusy(false);
    }
  };

  if (loadError) return <Alert tone="danger">{loadError}</Alert>;
  if (!profile || !form) {
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Photo, name and approval status: how people see them in the list. */}
      <div className="flex flex-col gap-4 rounded-2xl border border-blue-100 bg-blue-50/50 p-4 sm:flex-row sm:items-center">
        <div className="relative mx-auto shrink-0 sm:mx-0">
          {profile.photoUrl && profile.photoUrl !== brokenPhoto ? (
            <img
              src={profile.photoUrl}
              alt=""
              className="h-20 w-20 rounded-full bg-blue-100 object-cover shadow-sm ring-4 ring-white"
              onError={() => setBrokenPhoto(profile.photoUrl ?? null)}
            />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 text-2xl font-bold text-white ring-4 ring-white">
              {initials(profile.displayName) || '•'}
            </span>
          )}
          {photoBusy && (
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-white/70">
              <Spinner />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="font-semibold text-navy-900">{profile.displayName}</p>
          <p className="mt-1">
            {profile.verified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-800">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {t('profileApproved')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-gold-50 px-2 py-0.5 text-xs font-semibold text-gold-800">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {t('profileWaitingApproval')}
              </span>
            )}
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => void choosePhoto(event)} tabIndex={-1} aria-hidden="true" />
            <button type="button" className="btn-secondary px-3 py-1.5 text-sm" disabled={photoBusy} onClick={() => fileRef.current?.click()}>
              <Camera className="h-4 w-4" aria-hidden="true" />
              {profile.photoUrl ? t('photoChange') : t('photoAdd')}
            </button>
            {profile.photoUrl && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-navy-600 transition hover:bg-rose-50 hover:text-rose-700 focus-ring"
                disabled={photoBusy}
                onClick={() => void removePhoto()}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t('photoRemove')}
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-navy-600">{t('photoHint')}</p>
        </div>
      </div>

      {/* Pause while away: they leave the list, but open conversations carry on. */}
      <div className="flex items-start justify-between gap-4 rounded-2xl border border-blue-100 p-4">
        <div>
          <p className="text-sm font-semibold text-navy-900">{t('acceptingLabel')}</p>
          <p className="mt-0.5 text-xs text-navy-600">{t('acceptingHint')}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={profile.acceptingRequests}
          aria-label={t('acceptingLabel')}
          onClick={() => void toggleAccepting()}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition focus-ring ${profile.acceptingRequests ? 'bg-green-600' : 'bg-slate-300'}`}
        >
          <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${profile.acceptingRequests ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>

      <div aria-live="polite">
        {notice && <Alert tone="info">{notice}</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}
      </div>

      <ProfileFields form={form} onChange={setForm} onSubmit={(event) => void save(event)} busy={saving} submitLabel={saving ? t('loading') : t('save')} showName />
    </div>
  );
}
