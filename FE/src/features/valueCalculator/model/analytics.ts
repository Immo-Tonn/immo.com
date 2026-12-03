/**
 * События GA4 калькулятора. Работают только если GA уже загружен ПОСЛЕ согласия Usercentrics
 * (скрипт GA в root.tsx помечен type="text/plain" data-usercentrics и до согласия не выполняется,
 * поэтому window.gtag не существует и ничего не отправляется).
 * Передаём только название события и номер шага — без введённых значений и персональных данных.
 */
type CalculatorEvent =
  | { name: 'calculator_start'; source?: string }
  | { name: 'calculator_step'; step: number }
  | { name: 'calculator_result_view' }
  | { name: 'calculator_lead_submit' };

export const trackCalculator = (e: CalculatorEvent) => {
  const gtag = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
  if (typeof gtag !== 'function') return;
  if (e.name === 'calculator_step') gtag('event', e.name, { step_number: e.step });
  else if (e.name === 'calculator_start')
    gtag('event', e.name, e.source ? { calculator_source: e.source } : {});
  else gtag('event', e.name, {});
};
