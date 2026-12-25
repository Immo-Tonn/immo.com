import type { CalcInput, CalcResult } from './calculate.ts';
import {
  COMMERCIAL_TEXT_MAX, DISTRICT_OTHER_MAX, PARKING_KINDS, isHouse, optionApplies,
} from './config.ts';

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
  servicings: Record<string, string>;
  garageTypes: Record<string, string>;
  parkingKinds: Record<string, string>;
  commercialTypes: Record<string, string>;
}

/**
 * Свободный текст: одна строка, без управляющих символов, разделителя « | » и HTML-знаков,
 * не длиннее max. Используется и в полях ввода, и в тексте заявки.
 */
export const sanitizeFreeText = (raw: string, max: number) =>
  raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ')
    .replace(/[|<>&"'`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trimStart()
    .slice(0, max);

export const sanitizeDistrictOther = (raw: string) => sanitizeFreeText(raw, DISTRICT_OTHER_MAX);
export const sanitizeCommercialText = (raw: string) => sanitizeFreeText(raw, COMMERCIAL_TEXT_MAX);

const eur = (n: number) => `${new Intl.NumberFormat('de-DE').format(n)} €`;

/**
 * Текст поля message для /api/email. Обычный текст без HTML и спецсимволов: backend подставляет
 * message в HTML письма, а переносы строк схлопываются — поэтому разделитель « | ».
 * Значения — из фиксированных списков и числа; единственный свободный текст — район (≤ 80)
 * и описание Gewerbe (≤ 1000), оба очищены sanitizeFreeText.
 */
export const buildLeadMessage = (
  input: CalcInput,
  result: CalcResult,
  L: LeadLabels,
  uiLang: string,
  configDate: string,
) => {
  const parts: string[] = [
    'Anfrage genaue Bewertung (Preisorientierung-Rechner)',
    `Objektart: ${L.types[input.type]}`,
  ];
  const district = () => {
    if (!input.district) return;
    const other = sanitizeDistrictOther(input.districtOther ?? '').trim();
    parts.push(
      input.district === 'other'
        ? `Stadtteil: ${L.districts.other}${other ? ` (${other})` : ''}`
        : `Stadtteil: ${L.districts[input.district]}`,
    );
  };
  const resultLines = () =>
    result.notApplicable
      ? [
          result.notApplicableReason === 'commercial'
            ? 'Rechner nicht anwendbar (Gewerbe / Sonstiges) - individuelle Einschätzung erforderlich'
            : result.notApplicableReason === 'consultation'
              ? 'Kein Rechnerpreis (Doppelgarage / Carport) - Beratung erforderlich'
              : 'Rechner nicht anwendbar (Erbbaurecht) - individuelle Bewertung erforderlich',
        ]
      : [
          `Berechnete Mitte: ${eur(result.mid)}`,
          `Berechnete Spanne: ${eur(result.min)} – ${eur(result.max)}`,
          ...(result.showPerSqm
            ? [`Preis pro m²: ${eur(result.pricePerSqmMin)} – ${eur(result.pricePerSqmMax)}`]
            : []),
          ...(result.consultation ? ['Parken ohne Rechnerpreis (z. B. Carport): Beratung'] : []),
        ];

  if (input.type === 'commercial') {
    if (input.commercialType) parts.push(`Art: ${L.commercialTypes[input.commercialType]}`);
    const text = sanitizeCommercialText(input.commercialText ?? '').trim();
    parts.push(`Beschreibung: ${text || 'keine Angabe'}`, ...resultLines());
  } else if (input.type === 'land') {
    district();
    parts.push(
      'Bebauung: unbebaut',
      `Grundstück: ${input.plot} m²`,
      `Erschließung: ${L.servicings[input.servicing!]}`,
      ...resultLines(),
    );
  } else if (input.type === 'garage') {
    district();
    parts.push(
      `Typ: ${L.garageTypes[input.garageType!]}`,
      `Anzahl: ${input.garageCount}`,
      ...resultLines(),
    );
  } else {
    district();
    const opts = [...new Set(input.options)].filter(o => optionApplies(o, input.type));
    const parking = PARKING_KINDS.filter(k => (input.parking?.[k] ?? 0) > 0);
    parts.push(
      `Wohnfläche: ${input.area} m²`,
      `Zimmer: ${input.rooms}`,
      `Baujahr: ${input.yearBuilt}`,
    );
    if (input.type === 'apartment') {
      parts.push(`Etage: ${input.floor}`, `Aufzug: ${input.lift ? 'ja' : 'nein'}`);
    } else if (isHouse(input.type)) {
      parts.push(`Grundstück: ${input.plot} m²`);
    }
    parts.push(
      `Zustand: ${L.conditions[input.condition!]}`,
      `Energieeffizienzklasse: ${L.energy[input.energy!]}`,
      `Heizung: ${L.heatings[input.heating!]}`,
      ...(input.kitchen ? [`Küche: ${L.kitchens[input.kitchen]}`] : []),
      ...(input.bathrooms ? [`Badezimmer: ${input.bathrooms === 4 ? '4+' : input.bathrooms}`] : []),
      ...(input.cellar ? [`Keller: ${L.cellars[input.cellar]}`] : []),
      ...(input.occupancy ? [`Nutzung: ${L.occupancies[input.occupancy]}`] : []),
      `Erbbaurecht: ${input.erbbaurecht ? L.erbbaurecht[input.erbbaurecht] : 'keine Angabe'}`,
      `Parken: ${
        parking.length ? parking.map(k => `${L.parkingKinds[k]} ${input.parking![k]}`).join(', ') : 'keine'
      }`,
      `Optionen: ${opts.length ? opts.map(o => L.options[o]).join(', ') : 'keine'}`,
      ...resultLines(),
    );
  }
  parts.push(
    `Rechenstand (Konfiguration): ${configDate}`,
    `Seitensprache: ${uiLang}`,
    'Einwilligung Datenverarbeitung: ja',
  );
  return parts.join(' | ');
};
