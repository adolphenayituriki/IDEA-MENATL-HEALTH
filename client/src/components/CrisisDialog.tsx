import { useEffect, useState } from 'react';
import { Phone, ShieldAlert } from 'lucide-react';
import { api } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { CrisisContact } from '../types';
import { Alert, Modal, Spinner } from './ui';

export function CrisisDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, language } = useLanguage();
  const [contacts, setContacts] = useState<CrisisContact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError('');
    api.crisis
      .contacts()
      .then(setContacts)
      .catch(() => setError(t('errorGeneric')))
      .finally(() => setLoading(false));
  }, [open, t]);

  return (
    <Modal open={open} onClose={onClose} title={t('crisisPanelTitle')} wide>
      <div className="space-y-3">
        <Alert tone="danger" title={t('contactWarning')}>
          <p>{t('crisisPanelText')}</p>
        </Alert>
        {loading && <Spinner label={t('loading')} />}
        {error && <p className="text-sm text-clay-700">{error}</p>}
        <div className="grid gap-2.5 sm:grid-cols-2">
          {contacts.map((contact) => (
            <div key={contact.id} className="rounded-xl border border-blue-100 bg-white p-3">
              <div className="mb-1 flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink">{contact.name}</p>
                  <p className="text-xs uppercase tracking-wide text-dusk">{contact.category}</p>
                </div>
                <ShieldAlert className="h-4 w-4 shrink-0 text-clay-600" />
              </div>
              <p className="mb-2 text-sm text-dusk">{contact.description[language]}</p>
              <a href={`tel:${contact.phone}`} className="btn-primary w-full">
                <Phone className="h-4 w-4" />
                {t('call')} {contact.phone}
              </a>
            </div>
          ))}
        </div>
        <p className="text-xs leading-relaxed text-dusk">{t('emergencyNote')}</p>
      </div>
    </Modal>
  );
}
