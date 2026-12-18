import { useLanguage } from '../context/LanguageContext';
import type { RiskInfo } from '../types';

/**
 * Says why a safety note appeared, using only what the server's check found:
 * the person's own phrases that matched, or the model's confidence.
 */
export function RiskReason({ risk }: { risk: RiskInfo }) {
  const { t } = useLanguage();
  const explanation = risk.explanation;
  const levelName = risk.level === 'crisis' ? t('riskCrisis') : risk.level === 'high' ? t('riskHigh') : t('riskModerate');

  return (
    <div className="mt-2 space-y-1.5 border-t border-rose-200 pt-2 text-sm">
      {explanation && explanation.basis !== 'none' && (
        <>
          <p className="font-semibold">{t('riskWhyTitle')}</p>
          {explanation.basis === 'phrases' ? (
            <p>
              {t('riskWhyPhrases')}{' '}
              {explanation.phrases.map((phrase, index) => (
                <span key={phrase}>
                  {index > 0 && ', '}
                  <q className="font-semibold">{phrase}</q>
                </span>
              ))}
            </p>
          ) : (
            explanation.modelConfidence !== null && (
              <p>
                {t('riskWhyModel')
                  .replace('{level}', levelName)
                  .replace('{percent}', String(Math.round(explanation.modelConfidence * 100)))}
              </p>
            )
          )}
        </>
      )}
      {risk.urgencyRaised && <p>{t('riskUrgencyRaised')}</p>}
      <p className="text-xs opacity-80">{t('riskWhyAutomatic')}</p>
    </div>
  );
}
