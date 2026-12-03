import { useForm } from 'react-hook-form';
import ReCAPTCHA from 'react-google-recaptcha';
import Input from '@shared/ui/Input/Input';
import { ContactData, ContactSendError, sendContactForm } from '../model/model';
import { useEffect, useRef, useState } from 'react';
import styles from './ContactForm.module.css';
import { Link, useNavigate } from '@shared/lib/localeRouter';
import { calculatorPath } from '@features/valueCalculator/model/source';
import Button from '@shared/ui/Button/Button';
import { fadeInOnScroll } from '@shared/anim/animations';
import { useTranslation } from 'react-i18next';

/** Лимит длины сообщения (совпадает с backend) и порог показа счётчика. */
const MESSAGE_MAX = 5000;
const MESSAGE_COUNTER_FROM = 4500;

/** Текст ошибки по ответу backend: поле code, затем HTTP-статус; остальное — общая ошибка. */
const sendErrorKey = (err: unknown) => {
  const e = err instanceof ContactSendError ? err : null;
  if (e?.code === 'captcha_missing') return 'contactForm.errCaptchaMissing';
  if (e?.code === 'captcha_failed') return 'contactForm.errCaptchaFailed';
  if (e?.code === 'captcha_unavailable') return 'contactForm.errCaptchaUnavailable';
  if (e?.status === 429 || e?.code === 'rate_limited') return 'contactForm.errTooMany';
  return 'contactForm.submitError';
};

interface ContactFormProps {
  /** 1 — форма главная на странице (/kontakt); 2 — форма внутри другой страницы */
  headingLevel?: 1 | 2;
  /** если задано, после успешной отправки уходит событие GA4 generate_lead */
  leadLocation?: 'kontakt';
}

const ContactForm = ({
  headingLevel = 2,
  leadLocation,
}: ContactFormProps) => {
  const Heading = headingLevel === 1 ? 'h1' : 'h2';
  const { t, i18n } = useTranslation();
  const refs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    refs.current.forEach(ref => {
      if (ref)
        fadeInOnScroll(
          { current: ref },
          { y: 14, duration: 0.35 },
        );
    });
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<ContactData>();
  const messageLength = (watch('message') ?? '').length;

  const navigate = useNavigate();
  const recaptchaRef = useRef<ReCAPTCHA>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const onSubmit = async (data: ContactData) => {
    if (!captchaToken) {
      setCaptchaError(t('contactForm.captchaRequired'));
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await sendContactForm({
        name: `${data.name} ${data.surname}`.trim(),
        email: data.email,
        phone: data.phone,
        message: data.message,
        recaptchaToken: captchaToken,
      });

      // gtag есть только после согласия в Usercentrics. Персональные данные не передаём.
      if (
        leadLocation &&
        typeof window !== 'undefined' &&
        typeof window.gtag === 'function'
      ) {
        window.gtag('event', 'generate_lead', { form_location: leadLocation });
      }

      reset();
      setCaptchaToken(null);
      navigate('/kontakt/danke');
    } catch (err: any) {
      console.error('Fehler beim Absenden:', err);
      setSubmitError(t(sendErrorKey(err)));
      // токен reCAPTCHA одноразовый: после любой ошибки нужен новый, без перезагрузки страницы
      recaptchaRef.current?.reset();
      setCaptchaToken(null);
      setCaptchaError(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={styles.formWrapper}
      ref={el => {
        refs.current[1] = el;
      }}
    >
      <div className={styles.container}>
        <Heading className={styles.heading}>{t('contactForm.heading')}</Heading>

        {leadLocation === 'kontakt' && (
          <p className={styles.calcHint}>
            {t('contactForm.calcHintLead')}{' '}
            <Link to={calculatorPath('kontakt')} className={styles.calcHintLink}>
              {t('contactForm.calcHintLink')}
            </Link>
          </p>
        )}

        <div className={styles.layout}>
          <form
            className={styles.form}
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <div className={styles.nameRow}>
              <div className={styles.inputGroup}>
                <Input
                  placeholder={t('contactForm.firstNamePlaceholder')}
                  autoComplete="given-name"
                  {...register('name', {
                    required: t('contactForm.firstNameRequired'),
                  })}
                />
                {errors.name && (
                  <span className={styles.error}>{errors.name.message}</span>
                )}
              </div>
              <div className={styles.inputGroup}>
                <Input
                  placeholder={t('contactForm.lastNamePlaceholder')}
                  autoComplete="family-name"
                  {...register('surname', {
                    required: t('contactForm.lastNameRequired'),
                  })}
                />
                {errors.surname && (
                  <span className={styles.error}>
                    {errors.surname.message}
                  </span>
                )}
              </div>
            </div>

            <div className={styles.inputGroup}>
              <Input
                placeholder={t('contactForm.emailPlaceholder')}
                autoComplete="email"
                {...register('email', {
                  required: t('contactForm.emailRequired'),
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: t('contactForm.emailInvalid'),
                  },
                })}
              />
              {errors.email && (
                <span className={styles.error}>{errors.email.message}</span>
              )}
            </div>

            <div className={styles.inputGroup}>
              <Input
                placeholder={t('contactForm.phonePlaceholder')}
                autoComplete="tel"
                {...register('phone', {
                  required: t('contactForm.phoneRequired'),
                  pattern: {
                    value: /^[0-9+]{10,15}$/,
                    message: t('contactForm.phoneInvalid'),
                  },
                })}
              />
              {errors.phone && (
                <span className={styles.error}>{errors.phone.message}</span>
              )}
            </div>

            <div className={styles.inputGroup}>
              <Input
                isTextarea
                placeholder={t('contactForm.messagePlaceholder')}
                maxLength={MESSAGE_MAX}
                aria-describedby={
                  messageLength >= MESSAGE_COUNTER_FROM
                    ? 'contact-message-count'
                    : undefined
                }
                {...register('message')}
              />
              {messageLength >= MESSAGE_COUNTER_FROM && (
                <span
                  className={styles.counter}
                  id="contact-message-count"
                  aria-live="polite"
                >
                  {t('contactForm.messageCounter', {
                    count: messageLength,
                    max: MESSAGE_MAX,
                  })}
                </span>
              )}
            </div>

            <div className={styles.checkboxContainer}>
              <Input
                id="consent"
                type="checkbox"
                {...register('consent', {
                  required: t('contactForm.consentRequired'),
                })}
              />
              <label htmlFor="consent">{t('contactForm.consentLabel')}</label>
            </div>
            {errors.consent && (
              <span className={styles.error}>{errors.consent.message}</span>
            )}

            <div className={styles.captchaContainer}>
              {import.meta.env.VITE_RECAPTCHA_SITE_KEY ? (
                // reCAPTCHA только в браузере: при prerender компонент CJS-пакета
                // не рендерится (иначе сборка падает на Vercel, где ключ задан)
                mounted && <ReCAPTCHA
                  hl={i18n.language?.split('-')[0] ?? 'de'}
                  ref={recaptchaRef}
                  sitekey={import.meta.env.VITE_RECAPTCHA_SITE_KEY}
                  size="normal"
                  onChange={token => {
                    setCaptchaToken(token);
                    setCaptchaError(null);
                  }}
                  onExpired={() => {
                    setCaptchaToken(null);
                    setCaptchaError(t('contactForm.captchaExpired'));
                  }}
                />
              ) : (
                <p className={styles.error}>
                  {t('contactForm.captchaNotConfigured')}
                </p>
              )}
              {captchaError && <p className={styles.error}>{captchaError}</p>}
            </div>
            {submitError && (
              <p className={styles.error} role="alert">
                {submitError}
              </p>
            )}

            <Button
              className={styles.submitButton}
              type="submit"
              disabled={isSubmitting}
              initialText={t('contactForm.submitButton')}
              clickedText={t('contactForm.submitting')}
            />
          </form>

          <div className={styles.divider} />

          <div className={styles.sideInfo}>
            <h3 className={styles.sideHeading}>{t('contactForm.sideHeading')}</h3>
            <div className={styles.contactBlock}>
              <strong>Immo Tonn</strong>
              <span>Sessendrupweg 54</span>
              <span>48161 Münster</span>
              <span>
                E-Mail:{' '}
                <a href="mailto:tonn_andreas@web.de">tonn_andreas@web.de</a>
              </span>
              <span>
                {t('contactForm.phoneLabel')}:{' '}
                <a href="tel:+491743454419">+49 174 345 44 19</a>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContactForm;
