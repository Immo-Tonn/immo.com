import ImmobilienbewertungMuenster from '@pages/ImmobilienbewertungMuenster/ImmobilienbewertungMuenster';
import { faq, PATH } from '@pages/ImmobilienbewertungMuenster/content';
import de from '@shared/i18n/locales/de.json';
import { pageMeta } from '../seo/pageMeta';
import { SITE_URL } from '../seo/meta';
import { faqPageLd, serviceLd } from '../seo/structuredData';

const seo = de.seo.immobilienbewertungMuenster;

// FAQPage и Service выводятся только для готовых языков (de); Organization не дублируется
export const meta = pageMeta('immobilienbewertungMuenster', PATH, [
  faqPageLd(faq.items),
  serviceLd({
    url: SITE_URL + PATH,
    name: 'Immobilienbewertung Münster',
    serviceType: 'Immobilienbewertung',
    description: seo.description,
  }),
]);

export default ImmobilienbewertungMuenster;
