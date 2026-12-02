import { Link } from '@shared/lib/localeRouter';
import styles from './PageSections.module.css';

/** Вводный абзац под hero */
export const IntroText = ({ text }: { text: string }) => (
  <div className={styles.intro}>
    <p>{text}</p>
  </div>
);

interface ListSectionProps {
  title: string;
  items: string[];
  ordered?: boolean;
  /** дополнительный список с подзаголовком-абзацем */
  extraTitle?: string;
  extraItems?: string[];
  link?: { to: string; label: string };
}

/** Секция «H2 слева + список справа» */
export const ListSection = ({
  title,
  items,
  ordered,
  extraTitle,
  extraItems,
  link,
}: ListSectionProps) => {
  const List = ordered ? 'ol' : 'ul';
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>{title}</h2>
      <div>
        <List className={styles.list}>
          {items.map(item => (
            <li key={item}>{item}</li>
          ))}
        </List>
        {extraItems && (
          <>
            <p className={styles.extraTitle}>{extraTitle}</p>
            <ul className={styles.list}>
              {extraItems.map(item => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </>
        )}
        {link && (
          <Link to={link.to} className={styles.textLink}>
            {link.label}
          </Link>
        )}
      </div>
    </section>
  );
};

interface CtaSectionProps {
  title?: string;
  button: string;
  note: string;
  links: { to: string; label: string }[];
}

/** Кнопка на /kontakt, строка под ней и внутренние ссылки */
export const CtaSection = ({ title, button, note, links }: CtaSectionProps) => (
  <section className={styles.cta}>
    {title && <h2 className={styles.ctaTitle}>{title}</h2>}
    <Link to="/kontakt" className={styles.button}>
      {button}
    </Link>
    <p className={styles.note}>{note}</p>
    <ul className={styles.links}>
      {links.map(l => (
        <li key={l.to}>
          <Link to={l.to}>{l.label}</Link>
        </li>
      ))}
    </ul>
  </section>
);
