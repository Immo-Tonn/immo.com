/**
 * Источник перехода на калькулятор (?from=…). Только белый список; всё остальное игнорируется.
 * Значение идёт исключительно в событие GA4 calculator_start (calculator_source) и никогда
 * не попадает в заявку/письмо.
 */
export const CALCULATOR_SOURCES = [
  'hero',
  'nav',
  'wertermittlung',
  'footer',
  'immobilien',
  'object',
  'kontakt',
  'bewertung-muenster',
] as const;
export type CalculatorSource = (typeof CALCULATOR_SOURCES)[number];

export const parseCalculatorSource = (
  search: string | null | undefined,
): CalculatorSource | undefined => {
  const from = new URLSearchParams(search ?? '').get('from');
  return (CALCULATOR_SOURCES as readonly string[]).includes(from ?? '')
    ? (from as CalculatorSource)
    : undefined;
};

/** Путь калькулятора с меткой источника (для ссылок; локализуется обёрткой Link). */
export const calculatorPath = (source: CalculatorSource) =>
  `/immobilienbewertung-rechner?from=${source}`;
