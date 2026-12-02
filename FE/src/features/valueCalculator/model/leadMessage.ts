import type { CalcInput, CalcResult } from './calculate.ts';

/** Немецкие подписи (для письма Андреасу всегда на немецком). */
export interface LeadLabels {
  types: Record<string, string>;
  districts: Record<string, string>;
  conditions: Record<string, string>;
  energy: Record<string, string>;
  heatings: Record<string, string>;
  features: Record<string, string>;
}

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
  const parts: string[] = [
    'Anfrage genaue Bewertung (Preisorientierung-Rechner)',
    `Objektart: ${L.types[input.type]}`,
    `Stadtteil: ${L.districts[input.district]}`,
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
    `Besonderheiten: ${
      input.features.length ? input.features.map(f => L.features[f]).join(', ') : 'keine'
    }`,
    `Berechnete Spanne: ${eur(result.min)} – ${eur(result.max)}`,
    `Preis pro m²: ${eur(result.pricePerSqmMin)} – ${eur(result.pricePerSqmMax)}`,
    `Rechenstand (Konfiguration): ${configDate}`,
    `Seitensprache: ${uiLang}`,
    'Einwilligung Datenverarbeitung: ja',
  );
  return parts.join(' | ');
};
