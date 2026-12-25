import { useEffect, useRef } from 'react';
import styles from './HeroValuation.module.css';
import { fadeInOnScroll } from '@shared/anim/animations';
import { useTranslation } from 'react-i18next';

const HeroValuation = () => {
  const { t, i18n } = useTranslation();
  // Подпись есть только в немецкой версии: без подстановки немецкого текста в en/ru (fallbackLng = de)
  const subtitle = i18n.getResource(i18n.language, 'translation', 'heroValuation.subtitle') as
    | string
    | undefined;
  const ref = useRef(null);
  useEffect(() => {
    fadeInOnScroll(ref, { x: 100 });
  }, []);
  return (
    <section className={styles.heroValuationSection} ref={ref}>
      <p>
        {t('heroValuation.eyebrow')}
        {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
      </p>
      <div className={styles.contentWrapper}>
        <div className={styles.textWrapper}>
          <h1>{t('heroValuation.title')}</h1>
        </div>
      </div>
    </section>
  );
};

export default HeroValuation;
