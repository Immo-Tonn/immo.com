import { Link } from '@shared/lib/localeRouter';
import { useTranslation } from 'react-i18next';
import { calculatorPath } from '@features/valueCalculator/model/source';
import type { CalculatorSource } from '@features/valueCalculator/model/source';
import styles from './CalculatorPromo.module.css';

interface Props {
  /** какой блок показать (тексты calcPromo.<variant>) и метка ?from= */
  variant: Extract<CalculatorSource, 'wertermittlung' | 'immobilien' | 'object'>;
  /** тон фона: paper — светлая секция, dark — тёмная */
  tone?: 'paper' | 'dark';
}

/** Спокойный блок-ссылка на калькулятор: без анимаций, попапов и плавающих элементов. */
const CalculatorPromo = ({ variant, tone = 'paper' }: Props) => {
  const { t } = useTranslation();
  const titleId = `calc-promo-${variant}`;
  return (
    <section
      className={`${styles.promo} ${tone === 'dark' ? styles.dark : styles.paper}`}
      aria-labelledby={titleId}
    >
      <div className={styles.inner}>
        <h2 id={titleId} className={styles.title}>
          {t(`calcPromo.${variant}.title`)}
        </h2>
        <div className={styles.body}>
          <p className={styles.text}>{t(`calcPromo.${variant}.text`)}</p>
          <Link to={calculatorPath(variant)} className={styles.cta}>
            {t(`calcPromo.${variant}.cta`)}
          </Link>
        </div>
      </div>
    </section>
  );
};

export default CalculatorPromo;
