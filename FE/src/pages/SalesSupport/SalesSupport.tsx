import HeroSupport from '@widgets/hero/HeroSupport/HeroSupport';
import AgentBenefits from '@widgets/AgentBenefits/AgentBenefits';
import ImmoTonnContent from '@widgets/ImmoContent/ImmoTonnContent';
import FAQ from '@widgets/FAQ/FAQ';
import {
  CtaSection,
  IntroText,
  ListSection,
} from '@widgets/PageSections/PageSections';
import { useTranslation } from 'react-i18next';
import { withPageShell } from '@shared/ui/PageShell/PageShell';

const SalesSupport: React.FC = () => {
  const { t } = useTranslation();
  const list = (key: string) => t(key, { returnObjects: true }) as string[];

  return (
    <>
      <HeroSupport />
      <IntroText text={t('salesPage.intro')} />
      <AgentBenefits />
      <ImmoTonnContent />
      <ListSection
        title={t('salesPage.steps.title')}
        items={list('salesPage.steps.items')}
        ordered
        link={{ to: '/#ablauf', label: t('salesPage.steps.link') }}
      />
      <ListSection
        title={t('salesPage.documents.title')}
        items={list('salesPage.documents.items')}
        extraTitle={t('salesPage.documents.condoTitle')}
        extraItems={list('salesPage.documents.condoItems')}
      />
      <FAQ i18nKey="salesPage.faq" />
      <CtaSection
        title={t('salesPage.cta.title')}
        button={t('salesPage.cta.button')}
        note={t('salesPage.cta.note')}
        links={[
          { to: '/wertermittlung', label: t('salesPage.links.valuation') },
          { to: '/finanzierung', label: t('salesPage.links.financing') },
          { to: '/objectstyling', label: t('salesPage.links.styling') },
          { to: '/recht-und-rat', label: t('salesPage.links.law') },
          { to: '/kontakt', label: t('salesPage.links.contact') },
        ]}
      />
    </>
  );
};

export default withPageShell(SalesSupport);
