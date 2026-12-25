/** Немецкие подписи опций для тестов (зеркало de.json, читается напрямую). */
import { readFileSync } from 'node:fs';
const json = JSON.parse(
  readFileSync(new URL('../../../shared/i18n/locales/de.json', import.meta.url), 'utf8'),
);
const vc = json.valueCalculator;
const merged = {
  ...vc.step4,
  servicings: vc.landStep.servicings,
  garageTypes: vc.garageStep.types,
  parkingKinds: vc.step4.parkingKinds,
  commercialTypes: vc.commercial.types,
};
export const de = merged as {
  options: Record<string, string>;
  kitchens: Record<string, string>;
  cellars: Record<string, string>;
  erbbau: Record<string, string>;
  occupancies: Record<string, string>;
  servicings: Record<string, string>;
  garageTypes: Record<string, string>;
  parkingKinds: Record<string, string>;
  commercialTypes: Record<string, string>;
};
