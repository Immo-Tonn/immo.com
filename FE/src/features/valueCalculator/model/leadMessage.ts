import type { CalcInput, CalcResult } from './calculate.ts';
import { DISTRICT_OTHER_MAX, optionApplies } from './config.ts';

/** Немецкие подписи (для письма Андреасу всегда на немецком). */
export interface LeadLabels {
  types: Record<string, string>;
  districts: Record<string, string>;
  conditions: Record<string, string>;
  energy: Record<string, string>;
  heatings: Record<string, string>;
  options: Record<string, string>;
  kitchens: Record<string, string>;
  cellars: Record<string, string>;
  erbbaurecht: Record<string, string>;
  occupancies: Record<string, string>;
}

/**
 * Свободный текст района: одна строка, без управляющих символов, разделителя « | » и HTML-знаков,
 * не длиннее DISTRICT_OTHER_MAX. Используется и в поле ввода, и в тексте заявки.
 */
export const sanitizeDistrictOther = (raw: string) =>
  raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ')
    .replace(/[|<>&"'`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trimStart()
    .slice(0, DISTRICT_OTHER_MAX);

const eur = (n: number) => `${new Intl.NumberFormat('de-DE').format(n)} €`;

/**
 * Текст поля message для /api/email. Обычный текст без HTML и спецсимволов: backend подставляет
 * message в HTML письма без экранирования, а переносы строк в нём схлопываются — поэтому
 * разделитель « | ». Используются только значения из фиксированных списков и числа.
 */
export const buildLeadMessage = (
  input: CalcInput,
  result: CalcResult,
  L: LeadLabels,
  uiLang: string,
  configDate: string,
) => {
  const opts = [...new Set(input.options)].filter(o => optionApplies(o, input.type));
  const parts: string[] = [
    'Anfrage genaue Bewertung (Preisorientierung-Rechner)',
    `Objektart: ${L.types[input.type]}`,
    input.district === 'other'
      ? `Stadtteil: ${L.districts.other}${
          sanitizeDistrictOther(input.districtOther ?? '').trim()
            ? ` (${sanitizeDistrictOther(input.districtOther ?? '').trim()})`
            : ''
        }`
      : `Stadtteil: ${L.districts[input.district]}`,
    `Wohnfläche: ${input.area} m²`,
    `Zimmer: ${input.rooms}`,
    `Baujahr: ${input.yearBuilt}`,
  ];
  if (input.type === 'apartment') {
    parts.push(`Etage: ${input.floor}`, `Aufzug: ${input.lift ? 'ja' : 'nein'}`);
  } else {
    parts.push(`Grundstück: ${input.plot} m²`);
  }
  parts.push(
    `Zustand: ${L.conditions[input.condition]}`,
    `Energieeffizienzklasse: ${L.energy[input.energy]}`,
    `Heizung: ${L.heatings[input.heating]}`,
    ...(input.kitchen ? [`Küche: ${L.kitchens[input.kitchen]}`] : []),
    ...(input.bathrooms ? [`Badezimmer: ${input.bathrooms === 4 ? '4+' : input.bathrooms}`] : []),
    ...(input.cellar ? [`Keller: ${L.cellars[input.cellar]}`] : []),
    ...(input.occupancy ? [`Nutzung: ${L.occupancies[input.occupancy]}`] : []),
    `Erbbaurecht: ${input.erbbaurecht ? L.erbbaurecht[input.erbbaurecht] : 'keine Angabe'}`,
    `Optionen: ${
      opts.length ? opts.map(o => L.options[o]).join(', ') : 'keine'
    }`,
    ...(result.notApplicable
      ? ['Rechner nicht anwendbar (Erbbaurecht) - individuelle Bewertung erforderlich']
      : [
          `Berechnete Spanne: ${eur(result.min)} – ${eur(result.max)}`,
          `Preis pro m²: ${eur(result.pricePerSqmMin)} – ${eur(result.pricePerSqmMax)}`,
        ]),
    `Rechenstand (Konfiguration): ${configDate}`,
    `Seitensprache: ${uiLang}`,
    'Einwilligung Datenverarbeitung: ja',
  );
  return parts.join(' | ');
};
