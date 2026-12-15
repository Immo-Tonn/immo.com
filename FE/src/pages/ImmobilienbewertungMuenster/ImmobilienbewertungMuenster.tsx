import { Link } from '@shared/lib/localeRouter';
import { withPageShell } from '@shared/ui/PageShell/PageShell';
import FAQ from '@widgets/FAQ/FAQ';
import { CtaSection } from '@widgets/PageSections/PageSections';
import ContactForm from '@features/contact/ui/ContactForm';
import { calculatorPath } from '@features/valueCalculator/model/source';
import CaseStudy from './CaseStudy';
import Testimonials from './Testimonials';
import styles from './ImmobilienbewertungMuenster.module.css';
import {
  CALCULATOR_FROM,
  caseStudy,
  comparison,
  cta,
  factors,
  faq,
  googleReviewsUrl,
  hero,
  methods,
  process,
  shortAnswer,
  sources,
  testimonials,
} from './content';

const calculatorLink = calculatorPath(CALCULATOR_FROM);

interface TableProps {
  caption: string;
  columns: string[];
  rows: string[][];
}

/** Таблица в прокручиваемой области: на узких экранах скролл вместо поломки вёрстки */
const DataTable = ({ caption, columns, rows }: TableProps) => (
  <div className={styles.tableWrap} role="region" aria-label={caption} tabIndex={0}>
    <table className={styles.table}>
      <caption className={styles.srOnly}>{caption}</caption>
      <thead>
        <tr>
          {columns.map((c, i) => (
            <th key={i} scope="col">
              {c || <span className={styles.srOnly}>Kriterium</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([head, ...cells]) => (
          <tr key={head}>
            <th scope="row">{head}</th>
            {cells.map((c, i) => (
              <td key={i}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const ImmobilienbewertungMuenster = () => (
  <>
    {/* 1. Hero */}
    <header className={styles.hero}>
      <div className={styles.heroInner}>
        <p className={styles.eyebrow}>{hero.eyebrow}</p>
        <h1 className={styles.h1}>{hero.title}</h1>
        <p className={styles.subtitle}>{hero.subtitle}</p>
        <div className={styles.heroActions}>
          <Link to={calculatorLink} className={styles.btnPrimary}>
            {hero.primary}
          </Link>
          <Link to="/kontakt" className={styles.btnGhost}>
            {hero.secondary}
          </Link>
        </div>
      </div>
    </header>

    {/* 2. Kurzantwort */}
    <section className={styles.lead} aria-labelledby="bm-short-title">
      <h2 id="bm-short-title" className={styles.leadTitle}>
        {shortAnswer.title}
      </h2>
      <p className={styles.leadText}>{shortAnswer.text}</p>
      <p className={styles.leadLink}>
        {shortAnswer.linkBefore}
        <Link to={calculatorLink} className={styles.inlineLink}>
          {shortAnswer.linkLabel}
        </Link>
        {shortAnswer.linkAfter}
      </p>
    </section>

    {/* 3. Einflussfaktoren */}
    <section className={styles.section} aria-labelledby="bm-factors-title">
      <h2 id="bm-factors-title" className={styles.title}>
        {factors.title}
      </h2>
      <ul className={styles.cards}>
        {factors.items.map(item => (
          <li key={item.title}>
            <h3 className={styles.cardTitle}>{item.title}</h3>
            <p className={styles.body}>{item.text}</p>
          </li>
        ))}
      </ul>
    </section>

    {/* 4. Bewertungsverfahren */}
    <section className={styles.section} aria-labelledby="bm-methods-title">
      <h2 id="bm-methods-title" className={styles.title}>
        {methods.title}
      </h2>
      <div>
        <p className={styles.body}>{methods.intro}</p>
        <DataTable caption={methods.caption} columns={methods.columns} rows={methods.rows} />
        <p className={styles.note}>{methods.note}</p>
      </div>
    </section>

    {/* 5. Marktwerteinschätzung oder Gutachten */}
    <section className={styles.section} aria-labelledby="bm-compare-title">
      <h2 id="bm-compare-title" className={styles.title}>
        {comparison.title}
      </h2>
      <div>
        <p className={styles.body}>{comparison.intro}</p>
        <DataTable
          caption={comparison.caption}
          columns={comparison.columns}
          rows={comparison.rows}
        />
        <p className={styles.note}>{comparison.source}</p>
        <p className={styles.body}>{comparison.conclusion}</p>
        <p className={styles.body}>
          {comparison.linkBefore}
          <Link to="/wertermittlung" className={styles.inlineLink}>
            {comparison.linkLabel}
          </Link>
          {comparison.linkAfter}
        </p>
      </div>
    </section>

    {/* 6. Ablauf */}
    <section className={styles.section} aria-labelledby="bm-process-title">
      <h2 id="bm-process-title" className={styles.title}>
        {process.title}
      </h2>
      <ol className={styles.steps}>
        {process.steps.map(step => (
          <li key={step.title}>
            <h3 className={styles.cardTitle}>{step.title}</h3>
            <p className={styles.body}>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>

    {/* 7. Datenquellen in Münster */}
    <section className={styles.section} aria-labelledby="bm-sources-title">
      <h2 id="bm-sources-title" className={styles.title}>
        {sources.title}
      </h2>
      <div>
        <p className={styles.body}>{sources.text}</p>
        <ul className={styles.sourceLinks}>
          {sources.links.map(l => (
            <li key={l.href}>
              <a href={l.href} target="_blank" rel="noopener noreferrer" className={styles.inlineLink}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <p className={styles.body}>
          {sources.linkBefore}
          <Link to="/immobilien" className={styles.inlineLink}>
            {sources.linkLabel}
          </Link>
          {sources.linkAfter}
        </p>
      </div>
    </section>

    {/* 8. Fallbeispiel и 9. Kundenstimmen: TODO — рендерятся только при наличии данных */}
    {caseStudy && <CaseStudy data={caseStudy} />}
    {testimonials.length > 0 && <Testimonials items={testimonials} googleUrl={googleReviewsUrl} />}

    {/* 10. FAQ: FAQPage-разметка берётся из тех же данных в meta маршрута */}
    <FAQ items={faq.items} title={faq.title} withSchema={false} />

    {/* 11. Финальный CTA и контакт */}
    <CtaSection
      title={cta.title}
      button={cta.button}
      note={cta.note}
      links={[
        { to: calculatorLink, label: hero.primary },
        { to: '/wertermittlung', label: 'Wertermittlung' },
        { to: '/immobilien', label: 'Immobilien' },
        { to: '/kontakt', label: 'Kontakt' },
      ]}
    />
    <ContactForm />
  </>
);

export default withPageShell(ImmobilienbewertungMuenster);
