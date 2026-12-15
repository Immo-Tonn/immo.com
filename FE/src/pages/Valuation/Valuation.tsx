import Competence from '@widgets/Competence/Competence';
import HowIsGoing from '@widgets/HowIsGoing/HowIsGoing';
import ValuationCTA from '@widgets/ValuationCTA/ValuationCTA';
import HeroValuation from '@widgets/hero/HeroValuation/HeroValuation.module';
import CalculatorPromo from '@widgets/CalculatorPromo/CalculatorPromo';
import FAQ from '@widgets/FAQ/FAQ';
import {
  CtaSection,
  IntroText,
  ListSection,
} from '@widgets/PageSections/PageSections';
import { useTranslation } from 'react-i18next';
import { ORGANIZATION_ID } from '../../seo/structuredData';
import { readyLangs, toLang } from '../../seo/meta';
import { withPageShell } from '@shared/ui/PageShell/PageShell';

const Valuation = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.split('-')[0];
  // ссылка на страницу, которая есть только на готовых языках (сейчас — немецкий)
  const hasMuensterGuide = readyLangs('/immobilienbewertung-muenster').includes(toLang(lang));
  const url = `https://immo-tonn.com${lang === 'en' || lang === 'ru' ? `/${lang}` : ''}/wertermittlung`;
  // Разметка совпадает с видимым содержимым и языком страницы
  const valuationSchema = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': `${url}#service`,
    serviceType: 'Immobilienbewertung',
    name: t('seo.wertermittlung.title'),
    description: t('seo.wertermittlung.description'),
    provider: { '@id': ORGANIZATION_ID },
    areaServed: [
      { '@type': 'City', name: 'Münster' },
      { '@type': 'Place', name: 'Münsterland' },
    ],
    url,
  };

  return (
    <>
      <script type="application/ld+json">
        {JSON.stringify(valuationSchema)}
      </script>
      <HeroValuation />
      <IntroText text={t('valuationPage.intro')} />
      <CalculatorPromo variant="wertermittlung" />
      <ValuationCTA />
      <Competence />
      <HowIsGoing />
      <ListSection
        title={t('valuationPage.needs.title')}
        items={
          t('valuationPage.needs.items', { returnObjects: true }) as string[]
        }
      />
      <FAQ i18nKey="valuationPage.faq" />
      <CtaSection
        button={t('valuationPage.cta.button')}
        note={t('valuationPage.cta.note')}
        links={[
          ...(hasMuensterGuide
            ? [{ to: '/immobilienbewertung-muenster', label: t('valuationPage.links.guide') }]
            : []),
          { to: '/verkaufssupport', label: t('valuationPage.links.sales') },
          { to: '/rechner', label: t('valuationPage.links.calculator') },
          { to: '/kontakt', label: t('valuationPage.links.contact') },
        ]}
      />
    </>
  );
};
export default withPageShell(Valuation);
