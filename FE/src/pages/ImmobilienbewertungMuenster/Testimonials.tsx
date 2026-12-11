import type { TestimonialData } from './content';
import styles from './ImmobilienbewertungMuenster.module.css';

interface Props {
  items: TestimonialData[];
  /** Link auf die Google-Bewertungen (optional, wird nachgereicht) */
  googleUrl?: string | null;
}

/** Kundenstimmen: рендерится только с реальными данными (см. TODO в content.ts). */
const Testimonials = ({ items, googleUrl }: Props) => (
  <section className={styles.section} aria-labelledby="bm-reviews-title">
    <h2 id="bm-reviews-title" className={styles.title}>
      Das sagen Kunden
    </h2>
    <div>
      <ul className={styles.quotes}>
        {items.map(item => (
          <li key={`${item.author}-${item.text.slice(0, 24)}`}>
            <blockquote>{item.text}</blockquote>
            <p className={styles.author}>{item.author}</p>
          </li>
        ))}
      </ul>
      {googleUrl && (
        <a
          className={styles.textLink}
          href={googleUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Alle Bewertungen auf Google
        </a>
      )}
    </div>
  </section>
);

export default Testimonials;
