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
  | 'gremmendorf' | 'other';
export type Condition = 'new' | 'wellKept' | 'needsModernisation' | 'needsRenovation';
export type EnergyClass = 'aPlus' | 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'unknown';
export type Heating =
  | 'heatPump' | 'district' | 'gas' | 'oil' | 'pellets' | 'electric' | 'other' | 'unknown';

/** Необязательные опции-галочки (шаг 4). Применимость к типу — в OPTION_APPLIES. */
export type Option =
  // Außenbereiche
  | 'balcony' | 'terrace' | 'roofTerrace' | 'loggia' | 'garden' | 'wintergarten'
  // Boden und Ausstattung
  | 'parquet' | 'underfloorHeating' | 'fireplace' | 'airCon' | 'smartHome' | 'shutters'
  | 'tripleGlazing' | 'alarm'
  // Bäder
  | 'guestWc'
  // Keller und Nebenräume
  | 'storage' | 'atticConverted'
  // Parken
  | 'parkingSpace' | 'garage' | 'undergroundGarage' | 'carport'
  // Energie
  | 'photovoltaic' | 'solarThermal' | 'insulation'
  // Komfort
  | 'barrierFree' | 'grannyFlat' | 'saunaPool'
  // Rechtliches (доп. пункт из практики оценки)
  | 'listed';
export type Kitchen = 'fitted' | 'none';
export type Bathrooms = 1 | 2 | 3 | 4; // 4 = «4 и больше»
export type Cellar = 'full' | 'partial' | 'none';
export type Erbbaurecht = 'yes' | 'no' | 'unknown';
export type Occupancy = 'selfUsed' | 'rented';

export const PROPERTY_TYPES: PropertyType[] = ['apartment', 'house', 'doubleHouse', 'rowHouse'];
export const DISTRICTS: District[] = [
  'mitte', 'hiltrup', 'roxel', 'wolbeck', 'nienberge', 'gievenbeck',
  'kinderhaus', 'coerde', 'angelmodde', 'mauritz', 'sentruperHoehe', 'gremmendorf', 'other',
];
export const CONDITIONS: Condition[] = ['new', 'wellKept', 'needsModernisation', 'needsRenovation'];
export const ENERGY_CLASSES: EnergyClass[] = ['aPlus', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'unknown'];
export const HEATINGS: Heating[] = [
  'heatPump', 'district', 'gas', 'oil', 'pellets', 'electric', 'other', 'unknown',
];
export const KITCHENS: Kitchen[] = ['fitted', 'none'];
export const BATHROOMS: Bathrooms[] = [1, 2, 3, 4];
export const CELLARS: Cellar[] = ['full', 'partial', 'none'];
export const ERBBAURECHT: Erbbaurecht[] = ['yes', 'no', 'unknown'];
export const OCCUPANCIES: Occupancy[] = ['selfUsed', 'rented'];

/** Макс. длина свободного текста «другой район». */
export const DISTRICT_OTHER_MAX = 80;

/** Группы шага 4: порядок и применимость опций к типу объекта. */
export type Applies = 'apartment' | 'house' | 'both';
export const OPTION_APPLIES: Record<Option, Applies> = {
  balcony: 'both', terrace: 'both', roofTerrace: 'both', loggia: 'apartment',
  garden: 'house', wintergarten: 'house',
  parquet: 'both', underfloorHeating: 'both', fireplace: 'both', airCon: 'both',
  smartHome: 'both', shutters: 'both', tripleGlazing: 'both', alarm: 'both',
  guestWc: 'both',
  storage: 'both', atticConverted: 'house',
  parkingSpace: 'both', garage: 'both', undergroundGarage: 'both', carport: 'both',
  photovoltaic: 'house', solarThermal: 'house', insulation: 'house',
  barrierFree: 'both', grannyFlat: 'house', saunaPool: 'house',
  listed: 'both',
};
export const OPTION_GROUPS: { id: string; options: Option[] }[] = [
  { id: 'outdoor', options: ['balcony', 'terrace', 'roofTerrace', 'loggia', 'garden', 'wintergarten'] },
  {
    id: 'equipment',
    options: ['parquet', 'underfloorHeating', 'fireplace', 'airCon', 'smartHome', 'shutters',
      'tripleGlazing', 'alarm'],
  },
  { id: 'bath', options: ['guestWc'] },
  { id: 'cellar', options: ['storage', 'atticConverted'] },
  { id: 'parking', options: ['parkingSpace', 'garage', 'undergroundGarage', 'carport'] },
  { id: 'energy', options: ['photovoltaic', 'solarThermal', 'insulation'] },
  { id: 'comfort', options: ['barrierFree', 'grannyFlat', 'saunaPool'] },
  { id: 'legal', options: ['listed'] },
];
export const optionApplies = (o: Option, t: PropertyType) =>
  OPTION_APPLIES[o] === 'both' || (OPTION_APPLIES[o] === 'house') === isHouse(t);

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
  other: 1.0, // по ТЗ: нейтральный коэффициент для «другой район / место» (не заглушка)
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

/** Множитель за каждую выбранную опцию (заглушки, шаги ±1–4 %). TODO: проверить с Андреасом Тонном по реальным сделкам */
export const OPTION_FACTOR: Record<Option, number> = {
  balcony: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  terrace: 1.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  roofTerrace: 1.04, // TODO: проверить с Андреасом Тонном по реальным сделкам
  loggia: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  garden: 1.04, // TODO: проверить с Андреасом Тонном по реальным сделкам
  wintergarten: 1.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  parquet: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  underfloorHeating: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  fireplace: 1.01, // TODO: проверить с Андреасом Тонном по реальным сделкам
  airCon: 1.01, // TODO: проверить с Андреасом Тонном по реальным сделкам
  smartHome: 1.01, // TODO: проверить с Андреасом Тонном по реальным сделкам
  shutters: 1.01, // TODO: проверить с Андреасом Тонном по реальным сделкам
  tripleGlazing: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  alarm: 1.01, // TODO: проверить с Андреасом Тонном по реальным сделкам
  guestWc: 1.01, // TODO: проверить с Андреасом Тонном по реальным сделкам
  storage: 1.01, // TODO: проверить с Андреасом Тонном по реальным сделкам
  atticConverted: 1.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  parkingSpace: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  garage: 1.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  undergroundGarage: 1.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  carport: 1.015, // TODO: проверить с Андреасом Тонном по реальным сделкам
  photovoltaic: 1.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  solarThermal: 1.01, // TODO: проверить с Андреасом Тонном по реальным сделкам
  insulation: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  barrierFree: 1.01, // TODO: проверить с Андреасом Тонном по реальным сделкам
  grannyFlat: 1.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  saunaPool: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  listed: 0.97, // TODO: проверить с Андреасом Тонном по реальным сделкам (Denkmalschutz)
};

export const KITCHEN_FACTOR: Record<Kitchen, number> = {
  fitted: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  none: 0.98, // TODO: проверить с Андреасом Тонном по реальным сделкам
};
/** Количество ванных: шаги относительно одной ванной. */
export const BATHROOM_FACTOR: Record<Bathrooms, number> = {
  1: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  2: 1.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  3: 1.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  4: 1.04, // TODO: проверить с Андреасом Тонном по реальным сделкам
};
export const CELLAR_FACTOR: Record<Cellar, number> = {
  full: 1.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  partial: 1.015, // TODO: проверить с Андреасом Тонном по реальным сделкам
  none: 0.97, // TODO: проверить с Андреасом Тонном по реальным сделкам
};
export const OCCUPANCY_FACTOR: Record<Occupancy, number> = {
  selfUsed: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  rented: 0.96, // TODO: проверить с Андреасом Тонном по реальным сделкам
};

/** Потолок суммарной поправки за все опции (множитель). TODO: проверить с Андреасом Тонном по реальным сделкам */
export const OPTIONS_TOTAL_LIMITS = { min: 0.85, max: 1.15 };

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
