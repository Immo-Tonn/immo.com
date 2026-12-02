import { useTranslation } from 'react-i18next';
import ValueCalculator from '@features/valueCalculator/ui/ValueCalculator';
import styles from '@features/valueCalculator/ui/ValueCalculator.module.css';
import { withPageShell } from '@shared/ui/PageShell/PageShell';

const ValueCalculatorPage = () => {
  const { t } = useTranslation();
  return (
    <>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.title}>{t('valueCalculator.title')}</h1>
          <p className={styles.intro}>{t('valueCalculator.intro')}</p>
          <p className={styles.introNote}>{t('valueCalculator.introNote')}</p>
        </div>
      </header>
      <ValueCalculator />
    </>
  );
};

export default withPageShell(ValueCalculatorPage);
