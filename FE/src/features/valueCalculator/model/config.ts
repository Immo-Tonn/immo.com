/**
 * Конфигурация калькулятора «Preisorientierung» (все числа расчёта — только здесь).
 *
 * ВАЖНО: подтверждены ТОЛЬКО три городских средних (BASE_PRICE_PER_SQM: apartment,
 * house, doubleHouse) из Grundstücksmarktbericht 2026 (Berichtsjahr 2025).
 * ВСЕ остальные значения — ЗАГЛУШКИ (плавные шаги, не рыночные данные).
 * Их нужно заменить реальными коэффициентами до любого показа клиентам.
 * Помечено: «TODO: проверить с Андреасом Тонном по реальным сделкам».
 */

export type PropertyType = 'apartment' | 'house' | 'doubleHouse' | 'rowHouse';
export type District =
  | 'mitte' | 'hiltrup' | 'roxel' | 'wolbeck' | 'nienberge' | 'gievenbeck'
  | 'kinderhaus' | 'coerde' | 'angelmodde' | 'mauritz' | 'sentruperHoehe'
  | 'gremmendorf';
export type Condition = 'new' | 'wellKept' | 'needsModernisation' | 'needsRenovation';
export type EnergyClass = 'aPlus' | 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'unknown';
export type Heating =
  | 'heatPump' | 'district' | 'gas' | 'oil' | 'pellets' | 'electric' | 'other' | 'unknown';
export type Feature = 'balcony' | 'parking' | 'garden';

export const PROPERTY_TYPES: PropertyType[] = ['apartment', 'house', 'doubleHouse', 'rowHouse'];
export const DISTRICTS: District[] = [
  'mitte', 'hiltrup', 'roxel', 'wolbeck', 'nienberge', 'gievenbeck',
  'kinderhaus', 'coerde', 'angelmodde', 'mauritz', 'sentruperHoehe', 'gremmendorf',
];
export const CONDITIONS: Condition[] = ['new', 'wellKept', 'needsModernisation', 'needsRenovation'];
export const ENERGY_CLASSES: EnergyClass[] = ['aPlus', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'unknown'];
export const HEATINGS: Heating[] = [
  'heatPump', 'district', 'gas', 'oil', 'pellets', 'electric', 'other', 'unknown',
];
/** Дома (всё, кроме квартиры): нужна площадь участка, доступен «сад». */
export const isHouse = (t: PropertyType) => t !== 'apartment';

/** Stand: когда и на чём основаны данные (выводится в тексте «Hinweis»). */
export const STAND = {
  report: 'Grundstücksmarktbericht 2026',
  reportYear: 2025,
  /** Дата последней правки коэффициентов (ISO). */
  configDate: '2026-12-02',
} as const;

/** Ширина диапазона: ±12 % вокруг расчётного значения (по ТЗ). */
export const RANGE_PERCENT = 0.12;
/** Округление границ диапазона, €. */
export const ROUND_TO_EUR = 1000;
/** Округление цены за м², €. */
export const ROUND_SQM_TO_EUR = 10;

/**
 * Базовая цена за м², €. Первые три значения — городские средние
 * (Grundstücksmarktbericht 2026, Berichtsjahr 2025).
 */
export const BASE_PRICE_PER_SQM: Record<PropertyType, number> = {
  apartment: 4000, // источник: Grundstücksmarktbericht 2026 (≈ 4.000 €/м²)
  house: 4100, // источник: Grundstücksmarktbericht 2026 (свободностоящие, ≈ 4.100 €/м²)
  doubleHouse: 4260, // источник: Grundstücksmarktbericht 2026 (≈ 4.260 €/м²)
  rowHouse: 4100, // TODO: проверить с Андреасом Тонном по реальным сделкам заглушка: отдельного городского среднего нет, взято значение для дома
};

/** Коэффициент района (1.00 = городское среднее). */
export const DISTRICT_FACTOR: Record<District, number> = {
  mitte: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  hiltrup: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  roxel: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  wolbeck: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  nienberge: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  gievenbeck: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  kinderhaus: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  coerde: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  angelmodde: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  mauritz: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  sentruperHoehe: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  gremmendorf: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
};

/** Поправка на год постройки: берётся первая строка, где год <= upToYear. */
export const YEAR_FACTORS: { upToYear: number; factor: number }[] = [
  { upToYear: 1945, factor: 0.92 }, // TODO: проверить с Андреасом Тонном по реальным сделкам
  { upToYear: 1969, factor: 0.9 }, // TODO: проверить с Андреасом Тонном по реальным сделкам
  { upToYear: 1989, factor: 0.94 }, // TODO: проверить с Андреасом Тонном по реальным сделкам
  { upToYear: 2004, factor: 1.0 }, // TODO: проверить с Андреасом Тонном по реальным сделкам
  { upToYear: 2014, factor: 1.05 }, // TODO: проверить с Андреасом Тонном по реальным сделкам
  { upToYear: 9999, factor: 1.1 }, // TODO: проверить с Андреасом Тонном по реальным сделкам
];

export const CONDITION_FACTOR: Record<Condition, number> = {
  new: 1.1, // TODO: проверить с Андреасом Тонном по реальным сделкам
  wellKept: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  needsModernisation: 0.88, // TODO: проверить с Андреасом Тонном по реальным сделкам
  needsRenovation: 0.75, // TODO: проверить с Андреасом Тонном по реальным сделкам
};

export const ENERGY_FACTOR: Record<EnergyClass, number> = {
  aPlus: 1.06, // TODO: проверить с Андреасом Тонном по реальным сделкам
  a: 1.04, // TODO: проверить с Андреасом Тонном по реальным сделкам
  b: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  c: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  d: 0.98, // TODO: проверить с Андреасом Тонном по реальным сделкам
  e: 0.96, // TODO: проверить с Андреасом Тонном по реальным сделкам
  f: 0.93, // TODO: проверить с Андреасом Тонном по реальным сделкам
  g: 0.9, // TODO: проверить с Андреасом Тонном по реальным сделкам
  h: 0.87, // TODO: проверить с Андреасом Тонном по реальным сделкам
  unknown: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
};

export const HEATING_FACTOR: Record<Heating, number> = {
  heatPump: 1.04, // TODO: проверить с Андреасом Тонном по реальным сделкам
  district: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  gas: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  oil: 0.96, // TODO: проверить с Андреасом Тонном по реальным сделкам
  pellets: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  electric: 0.94, // TODO: проверить с Андреасом Тонном по реальным сделкам
  other: 0.97, // TODO: проверить с Андреасом Тонном по реальным сделкам
  unknown: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
};

/** Особенности (множитель, если выбрано). «Сад» — только для домов. */
export const FEATURE_FACTOR: Record<Feature, number> = {
  balcony: 1.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  parking: 1.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  garden: 1.04, // TODO: проверить с Андреасом Тонном по реальным сделкам
};

/** Квартира: этаж и лифт. */
export const APARTMENT_FLOOR = {
  ground: 0.97, // TODO: проверить с Андреасом Тонном по реальным сделкам этаж 0 (Erdgeschoss)
  middle: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам этажи 1–2
  upperWithLift: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам этаж 3+ с лифтом
  upperNoLift: 0.95, // TODO: проверить с Андреасом Тонном по реальным сделкам этаж 3+ без лифта
  upperFromFloor: 3,
};

/** Дом: поправка на площадь участка, м². */
export const PLOT_FACTORS: { upToSqm: number; factor: number }[] = [
  { upToSqm: 299, factor: 0.97 }, // TODO: проверить с Андреасом Тонном по реальным сделкам
  { upToSqm: 599, factor: 1.0 }, // TODO: проверить с Андреасом Тонном по реальным сделкам
  { upToSqm: 999999, factor: 1.03 }, // TODO: проверить с Андреасом Тонном по реальным сделкам
];

/** Предохранитель: суммарная поправка не выходит за эти границы. */
export const TOTAL_FACTOR_LIMITS = { min: 0.55, max: 1.45 }; // TODO: проверить с Андреасом Тонном по реальным сделкам

/** Допустимые значения ввода (валидация). */
export const LIMITS = {
  areaApartment: { min: 15, max: 400 },
  areaHouse: { min: 40, max: 800 },
  rooms: { min: 1, max: 15 },
  plot: { min: 50, max: 10000 },
  floor: { min: 0, max: 30 },
  yearMin: 1800,
  /** Новостройка: допускаем до N лет вперёд от текущего года. */
  yearFutureYears: 3,
};
