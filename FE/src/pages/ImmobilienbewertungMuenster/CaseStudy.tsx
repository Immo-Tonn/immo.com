import type { CaseStudyData } from './content';
import styles from './ImmobilienbewertungMuenster.module.css';

/** «Beispiel aus der Praxis»: рендерится только с реальными данными (см. TODO в content.ts). */
const CaseStudy = ({ data }: { data: CaseStudyData }) => (
  <section className={styles.section} aria-labelledby="bm-case-title">
    <h2 id="bm-case-title" className={styles.title}>
      Beispiel aus der Praxis
    </h2>
    <div>
      <dl className={styles.facts}>
        <div>
          <dt>Stadtteil</dt>
          <dd>{data.district}</dd>
        </div>
        <div>
          <dt>Objektart</dt>
          <dd>{data.propertyType}</dd>
        </div>
        <div>
          <dt>Verkaufsdauer</dt>
          <dd>{data.saleDuration}</dd>
        </div>
        <div>
          <dt>Erzielter Preis</dt>
          <dd>{data.finalPrice}</dd>
        </div>
      </dl>
      {data.text && <p className={styles.body}>{data.text}</p>}
    </div>
  </section>
);

export default CaseStudy;
