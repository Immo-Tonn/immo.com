import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { RegisterOptions } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';
import ReCAPTCHA from 'react-google-recaptcha';
import { Link } from '@shared/lib/localeRouter';
import { sendContactForm } from '@features/contact/model/model';
import de from '@shared/i18n/locales/de.json';
import { STAND } from '../model/config';
import type { CalcInput, CalcResult } from '../model/calculate';
import { buildLeadMessage } from '../model/leadMessage';
import { trackCalculator } from '../model/analytics';
import styles from './ValueCalculator.module.css';

interface Props {
  input: CalcInput;
  result: CalcResult;
}
interface Fields {
  name: string;
  email: string;
  phone: string;
  consent: boolean;
}

type TextField = 'name' | 'email' | 'phone';

// Те же правила телефона, что в форме /kontakt; пробелы и скобки убираем до проверки
const normalizePhone = (s: string) => s.replace(/[\s\-()/.]/g, '');
const PHONE_RE = /^[0-9+]{10,15}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const privacyLink = (
  <Link to="/privacypolicy" target="_blank" rel="noopener noreferrer" />
);

const LeadForm = ({ input, result }: Props) => {
  const { t, i18n } = useTranslation();
  const uiLang = i18n.language?.split('-')[0] ?? 'de';
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Fields>({ mode: 'onTouched' });

  const recaptchaRef = useRef<ReCAPTCHA>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [compact, setCompact] = useState(false);
  const okRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // reCAPTCHA только в браузере (иначе prerender падает); на узких экранах — compact
    setCompact(window.matchMedia('(max-width: 440px)').matches);
    setMounted(true);
  }, []);
  useEffect(() => {
    if (sent) okRef.current?.focus();
  }, [sent]);

  const onSubmit = async (data: Fields) => {
    if (!captchaToken) {
      setCaptchaError(t('valueCalculator.lead.captchaRequired'));
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await sendContactForm({
        name: data.name.trim(),
        email: data.email.trim(),
        phone: normalizePhone(data.phone),
        // тот же путь, что у формы /kontakt: всё содержимое заявки — в тексте message
        message: buildLeadMessage(
          input,
          result,
          {
            types: de.valueCalculator.step1.types,
            districts: de.valueCalculator.step2.districts,
            conditions: de.valueCalculator.step4.conditions,
            energy: de.valueCalculator.step4.energy,
            heatings: de.valueCalculator.step4.heatings,
            options: de.valueCalculator.step4.options,
            kitchens: de.valueCalculator.step4.kitchens,
            cellars: de.valueCalculator.step4.cellars,
            erbbaurecht: de.valueCalculator.step4.erbbau,
            occupancies: de.valueCalculator.step4.occupancies,
            servicings: de.valueCalculator.landStep.servicings,
            garageTypes: de.valueCalculator.garageStep.types,
            parkingKinds: de.valueCalculator.step4.parkingKinds,
            commercialTypes: de.valueCalculator.commercial.types,
          },
          uiLang,
          STAND.configDate,
        ),
        recaptchaToken: captchaToken,
      });
      trackCalculator({ name: 'calculator_lead_submit' });
      setSent(true);
    } catch {
      setSubmitError(t('valueCalculator.lead.submitError'));
      // токен reCAPTCHA одноразовый — после ошибки нужен новый
      recaptchaRef.current?.reset();
      setCaptchaToken(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div
        className={styles.success}
        role="status"
        tabIndex={-1}
        ref={okRef}
      >
        <h3 className={styles.leadTitle}>
          {t('valueCalculator.lead.successTitle')}
        </h3>
        <p>{t('valueCalculator.lead.successText')}</p>
      </div>
    );
  }

  const field = (
    id: TextField,
    label: string,
    type: string,
    autoComplete: string,
    rules: RegisterOptions<Fields, TextField>,
    inputMode?: 'tel' | 'email',
  ) => (
    <div className={styles.field}>
      <label htmlFor={`lead-${id}`}>{label}</label>
      <input
        id={`lead-${id}`}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        aria-invalid={errors[id] ? true : undefined}
        aria-describedby={errors[id] ? `lead-${id}-err` : undefined}
        {...register(id, rules)}
      />
      {errors[id] && (
        <span className={styles.error} id={`lead-${id}-err`} role="alert">
          {errors[id]?.message as string}
        </span>
      )}
    </div>
  );

  return (
    <section className={styles.lead} aria-labelledby="lead-title">
      <h3 className={styles.leadTitle} id="lead-title">
        {t('valueCalculator.lead.title')}
      </h3>
      <p className={styles.leadIntro}>{t('valueCalculator.lead.intro')}</p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        {field('name', t('valueCalculator.lead.name'), 'text', 'name', {
          required: t('valueCalculator.lead.nameRequired'),
          validate: v =>
            v.trim().length > 0 || t('valueCalculator.lead.nameRequired'),
        })}
        {field(
          'email',
          t('valueCalculator.lead.email'),
          'email',
          'email',
          {
            required: t('valueCalculator.lead.emailRequired'),
            pattern: {
              value: EMAIL_RE,
              message: t('valueCalculator.lead.emailInvalid'),
            },
          },
          'email',
        )}
        {field(
          'phone',
          t('valueCalculator.lead.phone'),
          'tel',
          'tel',
          {
            required: t('valueCalculator.lead.phoneRequired'),
            validate: v =>
              PHONE_RE.test(normalizePhone(v)) ||
              t('valueCalculator.lead.phoneInvalid'),
          },
          'tel',
        )}

        <div className={styles.consent}>
          <input
            id="lead-consent"
            type="checkbox"
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={
              errors.consent ? 'lead-consent-note lead-consent-err' : 'lead-consent-note'
            }
            {...register('consent', {
              required: t('valueCalculator.lead.consentRequired'),
            })}
          />
          <label htmlFor="lead-consent">
            <Trans
              i18nKey="valueCalculator.lead.consent"
              components={{ privacy: privacyLink }}
            />
          </label>
        </div>
        <p className={styles.consentNote} id="lead-consent-note">
          {t('valueCalculator.lead.consentNote')}
        </p>
        {errors.consent && (
          <span className={styles.error} id="lead-consent-err" role="alert">
            {errors.consent.message}
          </span>
        )}

        <div className={styles.captcha}>
          {import.meta.env.VITE_RECAPTCHA_SITE_KEY ? (
            mounted && (
              <ReCAPTCHA
                hl={uiLang}
                ref={recaptchaRef}
                sitekey={import.meta.env.VITE_RECAPTCHA_SITE_KEY}
                size={compact ? 'compact' : 'normal'}
                onChange={token => {
                  setCaptchaToken(token);
                  setCaptchaError(null);
                }}
                onExpired={() => {
                  setCaptchaToken(null);
                  setCaptchaError(t('valueCalculator.lead.captchaExpired'));
                }}
              />
            )
          ) : (
            <p className={styles.error}>
              {t('valueCalculator.lead.captchaNotConfigured')}
            </p>
          )}
          {captchaError && (
            <p className={styles.error} role="alert">
              {captchaError}
            </p>
          )}
        </div>

        {submitError && (
          <p className={styles.error} role="alert">
            {submitError}
          </p>
        )}
        <button
          type="submit"
          className={styles.primary}
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting
            ? t('valueCalculator.lead.submitting')
            : t('valueCalculator.lead.submit')}
        </button>
      </form>
    </section>
  );
};

export default LeadForm;
