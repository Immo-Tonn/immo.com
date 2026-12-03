/** Немецкие подписи опций для тестов (зеркало de.json, читается напрямую). */
import { readFileSync } from 'node:fs';
const json = JSON.parse(
  readFileSync(new URL('../../../shared/i18n/locales/de.json', import.meta.url), 'utf8'),
);
export const de = json.valueCalculator.step4 as {
  options: Record<string, string>;
  kitchens: Record<string, string>;
  cellars: Record<string, string>;
  erbbau: Record<string, string>;
  occupancies: Record<string, string>;
};
