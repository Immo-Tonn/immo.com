/**
 * События GA4 калькулятора. Работают только если GA уже загружен ПОСЛЕ согласия Usercentrics
 * (скрипт GA в root.tsx помечен type="text/plain" data-usercentrics и до согласия не выполняется,
 * поэтому window.gtag не существует и ничего не отправляется).
 * Передаём только название события, шаг и грубые категории (тип объекта, район, диапазон площади) —
 * без введённых значений, цены и персональных данных.
 */
import { isResidential } from './config.ts';
import type { PropertyType } from './config.ts';

/** Диапазон жилой площади: грубая категория вместо точного значения. */
export const areaBucket = (area: number | undefined): string => {
  if (typeof area !== 'number' || !Number.isFinite(area) || area <= 0) return 'n/a';
  if (area < 80) return '0-80';
  if (area < 120) return '80-120';
  if (area < 160) return '120-160';
  return '160+';
};

/**
 * Параметры calculator_result_view. district — только ключ из списка (для «Sonstiges» это 'other',
 * введённый текст не передаётся); area_bucket — только для жилых типов.
 */
export const resultViewParams = (d: { type: string; district?: string; area?: number }) => ({
  property_type: d.type,
  district: d.district || 'n/a',
  area_bucket: isResidential(d.type as PropertyType) ? areaBucket(d.area) : 'n/a',
});

type CalculatorEvent =
  | { name: 'calculator_start'; source?: string }
  | { name: 'calculator_step'; step: number; stepName: string }
  | { name: 'calculator_result_view'; propertyType: string; district?: string; area?: number }
  /** Заявка из калькулятора успешно принята API. */
  | { name: 'generate_lead' };

export const trackCalculator = (e: CalculatorEvent) => {
  const gtag = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
  if (typeof gtag !== 'function') return;
  switch (e.name) {
    case 'calculator_step':
      gtag('event', e.name, { step_number: e.step, step_name: e.stepName });
      break;
    case 'calculator_start':
      gtag('event', e.name, e.source ? { calculator_source: e.source } : {});
      break;
    case 'calculator_result_view':
      gtag(
        'event',
        e.name,
        resultViewParams({ type: e.propertyType, district: e.district, area: e.area }),
      );
      break;
    case 'generate_lead':
      gtag('event', e.name, { lead_source: 'calculator' });
      break;
  }
};
