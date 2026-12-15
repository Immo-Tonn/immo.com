/**
 * Тексты страницы /immobilienbewertung-muenster (только немецкий; en/ru-версии закрыты от
 * индексации через readiness.json и показывают этот же текст).
 *
 * Правила: мы НЕ Gutachter/Sachverständiger, а Makler с «Marktwerteinschätzung».
 * Цифр, отзывов, кейсов и адресов, которых нет в коде сайта или в задании, здесь нет:
 * недостающее — в блоках TODO в конце файла (они не рендерятся, пока пусты).
 */

export interface FaqItem {
  question: string;
  answer: string;
}

export const PATH = '/immobilienbewertung-muenster';
/** Метка ?from= для калькулятора с этой страницы (белый список в valueCalculator/model/source.ts) */
export const CALCULATOR_FROM = 'bewertung-muenster' as const;

export const hero = {
  eyebrow: 'Immobilienbewertung · Münster',
  title: 'Immobilienbewertung in Münster: Was ist Ihre Immobilie wert?',
  subtitle:
    'Erhalten Sie online eine kostenlose erste Einschätzung. Anschließend schätzen wir den Marktwert Ihrer Immobilie persönlich vor Ort ein.',
  primary: 'Online-Rechner starten',
  secondary: 'Persönliche Bewertung anfragen',
};

export const shortAnswer = {
  title: 'Immobilienbewertung in Münster kurz erklärt',
  text: 'Die Immobilienbewertung ermittelt, welchen Preis Ihre Immobilie am Markt voraussichtlich erzielt. In Münster hängt der Wert vor allem von Stadtteil und Lage, Baujahr und Zustand, der Größe von Wohnfläche und Grundstück, der Ausstattung sowie der aktuellen Marktlage ab. Eine erste Orientierung gibt der Online-Rechner, eine belastbare Einschätzung die Besichtigung vor Ort.',
  linkBefore: 'Für den Einstieg eignet sich der ',
  linkLabel: 'Online-Rechner',
  linkAfter: ': Er liefert Ihnen in wenigen Schritten eine unverbindliche Preisspanne.',
};

export const factors = {
  title: 'Was beeinflusst den Wert Ihrer Immobilie in Münster?',
  items: [
    {
      title: 'Lage und Stadtteil',
      text: 'Münster ist nicht überall gleich: Stadtteil, Nachbarschaft, Anbindung, Nahversorgung und Schulen wirken sich unterschiedlich auf den Wert aus. Auch die Mikrolage zählt, etwa eine ruhige Seitenstraße im Vergleich zu einer viel befahrenen Hauptstraße.',
    },
    {
      title: 'Baujahr und Zustand',
      text: 'Alter, Bauweise und der Zustand von Dach, Fassade, Fenstern und Haustechnik zeigen, wie viel Instandhaltung oder Modernisierung ansteht. Gepflegte oder bereits modernisierte Objekte werden am Markt anders bewertet als sanierungsbedürftige.',
    },
    {
      title: 'Wohnfläche und Grundstück',
      text: 'Größe und Zuschnitt der Wohnfläche sind zentrale Faktoren. Bei Häusern und Grundstücken kommen Größe, Form und Bebaubarkeit des Grundstücks hinzu.',
    },
    {
      title: 'Ausstattung',
      text: 'Küche, Bäder, Bodenbeläge, Balkon oder Terrasse, Stellplatz oder Garage und ein Keller können den Wert erhöhen, wenn sie zeitgemäß und gepflegt sind.',
    },
    {
      title: 'Energieeffizienz',
      text: 'Energieausweis, Dämmung und Heizungsart werden für Käufer wichtiger, weil sie die laufenden Kosten und einen möglichen Sanierungsaufwand beeinflussen.',
    },
    {
      title: 'Marktlage',
      text: 'Angebot, Nachfrage und Zinsniveau ändern sich. Dieselbe Immobilie kann deshalb zu verschiedenen Zeitpunkten unterschiedlich bewertet werden. Jede Einschätzung ist eine Momentaufnahme.',
    },
  ],
};

export const methods = {
  title: 'Welche Bewertungsverfahren gibt es?',
  intro:
    'Die Immobilienwertermittlungsverordnung (ImmoWertV) kennt drei Standardverfahren. Welches Verfahren passt, hängt von der Art der Immobilie ab.',
  caption: 'Die drei Bewertungsverfahren der ImmoWertV im Überblick',
  columns: ['Verfahren', 'Geeignet für', 'Beispiel'],
  rows: [
    [
      'Vergleichswertverfahren',
      'Objekte, für die es genügend Verkäufe vergleichbarer Immobilien gibt',
      'Eigentumswohnung in einer Wohnanlage, unbebautes Grundstück',
    ],
    [
      'Ertragswertverfahren',
      'Objekte, bei denen die erzielbaren Mieteinnahmen den Wert bestimmen',
      'Mehrfamilienhaus, vermietete Wohnung',
    ],
    [
      'Sachwertverfahren',
      'Objekte, bei denen Bausubstanz und Grundstück im Vordergrund stehen, meist selbst genutzt',
      'Einfamilienhaus, Doppelhaushälfte',
    ],
  ],
  note: 'Ein förmliches Gutachten folgt diesen Verfahren. Unsere Marktwerteinschätzung ist eine fachliche Einschätzung des am Markt erzielbaren Preises und kein Verkehrswertgutachten.',
};

export const comparison = {
  title: 'Marktwerteinschätzung vom Makler oder Gutachten vom Sachverständigen?',
  intro:
    'Wir sind Immobilienmakler und keine Gutachter. Wir erstellen eine Marktwerteinschätzung, aber keine Gutachten und keine Verkehrswertermittlung.',
  caption: 'Marktwerteinschätzung vom Makler im Vergleich zum Gutachten eines öffentlich bestellten Sachverständigen',
  columns: ['', 'Marktwerteinschätzung (Makler)', 'Gutachten (öffentlich bestellter Sachverständiger)'],
  rows: [
    [
      'Zweck',
      'Orientierung und Preisfindung für Verkauf oder Kauf',
      'Verbindlicher Wertnachweis, zum Beispiel in Streitfällen',
    ],
    [
      'Rechtswirkung',
      'Keine förmliche Rechtswirkung, fachliche Orientierung für Ihre Entscheidung',
      'Förmlicher Nachweis des Verkehrswertes, der vor Gericht und gegenüber Behörden anerkannt wird',
    ],
    [
      'Aufwand',
      'Angaben im Online-Rechner, Gespräch und Besichtigung',
      'Umfangreiche Unterlagen, Ortstermin und ausführlicher schriftlicher Bericht',
    ],
    [
      'Kosten',
      'Bei Immo Tonn kostenlos und unverbindlich',
      'Kurzgutachten ca. 300–800 €, Vollgutachten meist 0,5–1 % des Verkehrswertes',
    ],
  ],
  source:
    'Kostenangaben für Gutachten sind Richtwerte, Stand Dezember 2026 (Quellen: ImmoScout24, Interhyp). Die tatsächlichen Kosten hängen vom Objekt und vom Sachverständigen ab.',
  conclusion:
    'Für den Verkauf oder Kauf einer Immobilie genügt in der Regel unsere Marktwerteinschätzung. Für Gericht, Erbschaft, Scheidung und Vermögensauseinandersetzung sowie für das Finanzamt benötigen Sie einen öffentlich bestellten Sachverständigen. Wenn Ihr Anlass ein Gutachten erfordert, sagen wir Ihnen das ehrlich.',
  linkBefore: 'Mehr zu unserer Arbeit finden Sie unter ',
  linkLabel: 'Wertermittlung',
  linkAfter: '.',
};

export const process = {
  title: 'So läuft die Bewertung bei Immo Tonn ab',
  steps: [
    {
      title: 'Online-Rechner',
      text: 'Sie geben die wichtigsten Daten Ihrer Immobilie ein und erhalten eine erste Preisorientierung als Spanne.',
    },
    {
      title: 'Gespräch',
      text: 'Wir besprechen Ihre Ziele und offene Fragen: Möchten Sie verkaufen oder sich zunächst orientieren?',
    },
    {
      title: 'Besichtigung',
      text: 'Wir sehen uns die Immobilie vor Ort an und prüfen Zustand, Ausstattung und Besonderheiten.',
    },
    {
      title: 'Schriftliche Marktwerteinschätzung',
      text: 'Sie erhalten unsere Einschätzung schriftlich und nachvollziehbar begründet.',
    },
  ],
};

export const sources = {
  title: 'Datenquellen in Münster',
  text: 'Wer sich selbst einen Überblick verschaffen möchte, findet amtliche Daten beim Gutachterausschuss Münster: Bodenrichtwerte, Immobilienrichtwerte und den Grundstücksmarktbericht. Bodenrichtwerte für Nordrhein-Westfalen zeigt außerdem BORIS.NRW. Diese Werte sind Durchschnittswerte und ersetzen die Einschätzung Ihres konkreten Objekts nicht.',
  links: [
    {
      label: 'Gutachterausschuss Münster: Services und Downloads',
      href: 'https://www.stadt-muenster.de/gutachter/services-und-downloads',
    },
    { label: 'BORIS.NRW: Bodenrichtwerte Nordrhein-Westfalen', href: 'https://www.boris.nrw.de/' },
  ],
  linkBefore: 'Aktuelle Angebote aus Münster finden Sie unter ',
  linkLabel: 'Immobilien',
  linkAfter: '.',
};

export const faq = {
  title: 'Häufige Fragen',
  items: [
    {
      question: 'Was kostet eine Immobilienbewertung?',
      answer:
        'Der Online-Rechner und unsere Wertermittlung sind für Sie kostenlos und unverbindlich. Ein Gutachten von einem öffentlich bestellten Sachverständigen kostet dagegen Geld: Als Richtwerte gelten ca. 300–800 € für ein Kurzgutachten und meist 0,5–1 % des Verkehrswertes für ein Vollgutachten (Stand Dezember 2026).',
    },
    {
      question: 'Wie lange dauert eine Immobilienbewertung?',
      answer:
        'Der Online-Rechner zeigt Ihnen die Preisspanne direkt nach Ihren Angaben. Wie lange die persönliche Marktwerteinschätzung dauert, hängt vom Objekt und von den vorhandenen Unterlagen ab. Den Ablauf stimmen wir individuell mit Ihnen ab.',
    },
    {
      question: 'Reicht die Einschätzung eines Maklers?',
      answer:
        'Für Verkauf, Kauf und Preisfindung reicht sie in der Regel aus. Sie ist aber kein Gutachten und hat keine förmliche Rechtswirkung. Für Gericht, Erbschaft, Scheidung oder das Finanzamt reicht sie nicht aus.',
    },
    {
      question: 'Wann brauche ich ein Gutachten?',
      answer:
        'Ein Gutachten eines öffentlich bestellten Sachverständigen benötigen Sie, wenn der Wert förmlich nachgewiesen werden muss. Das ist zum Beispiel bei Gerichtsverfahren, Erbschaft, Scheidung und Vermögensauseinandersetzung oder gegenüber dem Finanzamt der Fall.',
    },
    {
      question: 'Welche Unterlagen werden benötigt?',
      answer:
        'Für die erste Einschätzung genügen Angaben zu Lage, Größe, Baujahr und Zustand. Für die persönliche Einschätzung sind Grundbuchauszug, Grundrisse, Energieausweis und Nachweise über Modernisierungen hilfreich. Bei Eigentumswohnungen kommen Teilungserklärung und Protokolle der Eigentümerversammlungen hinzu.',
    },
    {
      question: 'Wie genau ist der Online-Rechner?',
      answer:
        'Der Online-Rechner liefert einen Orientierungswert in Form einer Spanne. Er kennt Ihre Immobilie nur aus Ihren Angaben und ersetzt deshalb keine Besichtigung und keine persönliche Marktwerteinschätzung.',
    },
  ] satisfies FaqItem[],
};

export const cta = {
  title: 'Möchten Sie wissen, was Ihre Immobilie wert ist?',
  button: 'Persönliche Bewertung anfragen',
  note: 'Starten Sie online mit dem Rechner oder sprechen Sie uns direkt an. Wir melden uns bei Ihnen.',
};

/* ------------------------------------------------------------------------------------------
   TODO: Daten, die noch fehlen. Solange hier nichts steht, werden die Blöcke NICHT gerendert.
   ------------------------------------------------------------------------------------------ */

export interface CaseStudyData {
  district: string; // Stadtteil
  propertyType: string; // Objektart
  saleDuration: string; // Verkaufsdauer
  finalPrice: string; // erzielter Preis
  text?: string;
}
/** TODO: «Beispiel aus der Praxis» (Haus in Dortmund): Stadtteil, Objektart, Verkaufsdauer, erzielter Preis. */
export const caseStudy = null as CaseStudyData | null;

export interface TestimonialData {
  text: string;
  author: string;
}
/** TODO: 5 Kundenbewertungen (Text und Name/Initialen) – nur echte, freigegebene Bewertungen. */
export const testimonials = [] as TestimonialData[];
/** TODO: Link auf die Google-Bewertungen (wird nachgereicht). */
export const googleReviewsUrl = null as string | null;
