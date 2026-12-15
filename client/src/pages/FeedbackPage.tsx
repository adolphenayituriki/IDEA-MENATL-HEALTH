import { useEffect, useState } from 'react';
import { Check, ClipboardCheck, Send } from 'lucide-react';
import { api, getApiError } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import type { FeedbackFeature, FeedbackPayload } from '../types';
import type { TranslationKey } from '../i18n/translations';
import { Alert, PageHeader, Spinner } from '../components/ui';

const susKeys: TranslationKey[] = ['sus1', 'sus2', 'sus3', 'sus4', 'sus5', 'sus6', 'sus7', 'sus8', 'sus9', 'sus10'];

const acceptabilityItems: Array<{ key: keyof FeedbackPayload['acceptability']; label: TranslationKey }> = [
  { key: 'useful', label: 'accUseful' },
  { key: 'languageComfort', label: 'accLanguage' },
  { key: 'feltSafe', label: 'accSafe' },
  { key: 'trustPrivacy', label: 'accPrivacy' },
  { key: 'wouldRecommend', label: 'accRecommend' }
];

const featureOptions: Array<{ id: FeedbackFeature; label: TranslationKey }> = [
  { id: 'companion', label: 'navChat' },
  { id: 'journal', label: 'navJournal' },
  { id: 'mood', label: 'navMood' },
  { id: 'community', label: 'navCommunity' },
  { id: 'counselling', label: 'navCounselling' },
  { id: 'crisis', label: 'navCrisis' },
  { id: 'career', label: 'navCareer' }
];

function LikertRow({
  name,
  label,
  value,
  onChange
}: {
  name: string;
  label: string;
  value: number | undefined;
  onChange: (value: number) => void;
}) {
  const { t } = useLanguage();
  return (
    <fieldset className="border-b border-blue-50 py-4 last:border-b-0">
      <legend className="text-sm leading-relaxed text-ink">{label}</legend>
      <div className="mt-3 flex items-center gap-2">
        <span className="hidden w-28 text-right text-[11px] text-dusk sm:block">{t('stronglyDisagree')}</span>
        {[1, 2, 3, 4, 5].map((score) => (
          <label
            key={score}
            className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border text-sm font-semibold transition focus-within:ring-2 focus-within:ring-blue-400 ${
              value === score ? 'border-blue-600 bg-blue-600 text-white' : 'border-blue-200 bg-white text-blue-900 hover:border-blue-400'
            }`}
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={score}
              checked={value === score}
              onChange={() => onChange(score)}
            />
            {score}
          </label>
        ))}
        <span className="hidden w-28 text-[11px] text-dusk sm:block">{t('stronglyAgree')}</span>
      </div>
    </fieldset>
  );
}

export function FeedbackPage() {
  const { t, language } = useLanguage();
  const [sus, setSus] = useState<Array<number | undefined>>(new Array(10).fill(undefined));
  const [acceptability, setAcceptability] = useState<Partial<FeedbackPayload['acceptability']>>({});
  const [features, setFeatures] = useState<FeedbackFeature[]>([]);
  const [comment, setComment] = useState('');
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.feedback
      .mine()
      .then((result) => setAlreadySubmitted(result.submitted))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const complete =
      sus.every((value) => value !== undefined) &&
      acceptabilityItems.every((item) => acceptability[item.key] !== undefined);
    if (!complete) {
      setError(t('feedbackAnswerAll'));
      return;
    }
    setSending(true);
    setError('');
    try {
      await api.feedback.submit({
        language,
        sus: sus as number[],
        acceptability: acceptability as FeedbackPayload['acceptability'],
        featuresUsed: features,
        comment: comment.trim() || undefined
      });
      void api.research.track({ event: 'feedback_submitted', feature: 'feedback', language });
      setDone(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (submitError) {
      setError(getApiError(submitError, t('errorGeneric')));
    } finally {
      setSending(false);
    }
  };

  if (loading) return <Spinner label={t('loading')} />;

  return (
    <div>
      <PageHeader eyebrow={t('navFeedback')} title={t('feedbackTitle')} subtitle={t('feedbackSubtitle')} />

      {done ? (
        <Alert tone="info">
          <p className="flex items-center gap-2">
            <Check className="h-4 w-4" />
            {t('feedbackThanks')}
          </p>
        </Alert>
      ) : (
        <form className="space-y-6" onSubmit={submit}>
          {alreadySubmitted && <Alert tone="info">{t('feedbackAlreadySubmitted')}</Alert>}

          <section className="panel-strong p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl">
              <ClipboardCheck className="h-5 w-5 text-blue-600" />
              {t('feedbackSectionUsability')}
            </h2>
            <p className="mt-1 text-xs text-dusk">{t('feedbackScaleHint')}</p>
            {susKeys.map((key, index) => (
              <LikertRow
                key={key}
                name={key}
                label={`${index + 1}. ${t(key)}`}
                value={sus[index]}
                onChange={(value) => setSus((current) => current.map((item, i) => (i === index ? value : item)))}
              />
            ))}
          </section>

          <section className="panel-strong p-5 sm:p-6">
            <h2 className="font-display text-xl">{t('feedbackSectionAcceptability')}</h2>
            <p className="mt-1 text-xs text-dusk">{t('feedbackScaleHint')}</p>
            {acceptabilityItems.map((item) => (
              <LikertRow
                key={item.key}
                name={item.key}
                label={t(item.label)}
                value={acceptability[item.key]}
                onChange={(value) => setAcceptability((current) => ({ ...current, [item.key]: value }))}
              />
            ))}
          </section>

          <section className="panel p-5 sm:p-6">
            <p className="label">{t('feedbackFeaturesLabel')}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {featureOptions.map((feature) => {
                const active = features.includes(feature.id);
                return (
                  <button
                    key={feature.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setFeatures((current) =>
                        active ? current.filter((item) => item !== feature.id) : [...current, feature.id]
                      )
                    }
                    className={`chip border transition focus-ring ${active ? 'border-blue-500 bg-blue-50 text-blue-900' : 'bg-white'}`}
                  >
                    {active && <Check className="h-3.5 w-3.5" />}
                    {t(feature.label)}
                  </button>
                );
              })}
            </div>

            <label className="label mt-6" htmlFor="feedback-comment">
              {t('feedbackCommentLabel')} <span className="font-normal text-dusk">({t('optional')})</span>
            </label>
            <textarea
              id="feedback-comment"
              className="input min-h-24 resize-y"
              maxLength={2000}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
            <p className="mt-1 text-xs text-dusk">{t('feedbackCommentHint')}</p>
          </section>

          {error && <p className="text-sm font-medium text-clay-700">{error}</p>}

          <button className="btn-primary" disabled={sending}>
            <Send className="h-4 w-4" />
            {sending ? t('loading') : t('feedbackSubmit')}
          </button>
        </form>
      )}
    </div>
  );
}
