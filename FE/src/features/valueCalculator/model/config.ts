/**
 * Конфигурация калькулятора «Preisorientierung» (все числа расчёта — только здесь).
 *
 * ВАЖНО: подтверждены ТОЛЬКО три городских средних (BASE_PRICE_PER_SQM: apartment,
 * house, doubleHouse) из Grundstücksmarktbericht 2026 (Berichtsjahr 2025).
 * ВСЕ остальные значения — ЗАГЛУШКИ (плавные шаги, не рыночные данные).
 * Их нужно заменить реальными коэффициентами до любого показа клиентам.
 * Помечено: «TODO: проверить с Андреасом Тонном по реальным сделкам».
 */

/** Жилые типы с полным расчётом по м² жилой площади. */
export type ResidentialType = 'apartment' | 'house' | 'doubleHouse' | 'rowHouse' | 'multiFamily';
export type PropertyType = ResidentialType | 'land' | 'garage' | 'commercial';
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
/** Grundstück: Erschließung. */
export type Servicing = 'full' | 'partial' | 'none';
/** Garage / Stellplatz (как объект продажи). */
export type GarageType = 'single' | 'double' | 'underground' | 'space' | 'carport';
/** Виды парковки в группе «Parken» (шаг 4 жилых объектов): выбирается количество 0–4. */
export type ParkingKind = 'parkingSpace' | 'garage' | 'undergroundGarage' | 'carport';
export type ParkingCounts = Partial<Record<ParkingKind, number>>;
/** Gewerbe / Sonstiges: подтип для заявки. */
export type CommercialType = 'office' | 'shop' | 'holiday' | 'warehouse' | 'gastro' | 'other';

export const PROPERTY_TYPES: PropertyType[] = [
  'apartment', 'house', 'doubleHouse', 'rowHouse', 'multiFamily', 'land', 'garage', 'commercial',
];
export const isResidential = (t: PropertyType): t is ResidentialType =>
  t === 'apartment' || t === 'house' || t === 'doubleHouse' || t === 'rowHouse' || t === 'multiFamily';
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
export const SERVICINGS: Servicing[] = ['full', 'partial', 'none'];
export const GARAGE_TYPES: GarageType[] = ['single', 'double', 'underground', 'space', 'carport'];
export const GARAGE_COUNTS = [1, 2, 3, 4];
export const PARKING_KINDS: ParkingKind[] = ['parkingSpace', 'garage', 'undergroundGarage', 'carport'];
export const PARKING_MAX_COUNT = 4;
export const COMMERCIAL_TYPES: CommercialType[] = [
  'office', 'shop', 'holiday', 'warehouse', 'gastro', 'other',
];
/** Макс. длина описания в заявке (Gewerbe / Sonstiges). */
export const COMMERCIAL_TEXT_MAX = 1000;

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
  { id: 'parking', options: [] }, // группа «Parken»: вместо галочек — количество (PARKING_KINDS)
  { id: 'energy', options: ['photovoltaic', 'solarThermal', 'insulation'] },
  { id: 'comfort', options: ['barrierFree', 'grannyFlat', 'saunaPool'] },
  { id: 'legal', options: ['listed'] },
];
export const optionApplies = (o: Option, t: PropertyType) =>
  isResidential(t) && (OPTION_APPLIES[o] === 'both' || (OPTION_APPLIES[o] === 'house') === isHouse(t));

/** Дома (всё, кроме квартиры): нужна площадь участка, доступен «сад». */
export const isHouse = (t: PropertyType) => isResidential(t) && t !== 'apartment';

/** Stand: когда и на чём основаны данные (выводится в тексте «Hinweis»). */
export const STAND = {
  report: 'Grundstücksmarktbericht 2026',
  reportYear: 2025,
  /** Дата последней правки коэффициентов (ISO). */
  configDate: '2026-12-02',
} as const;

/**
 * Диапазон цены вокруг расчётного значения — в ПРОЦЕНТАХ (не фиксированной суммой), несимметричный:
 * нижняя граница = значение × (1 − RANGE_LOW_PCT), верхняя = значение × (1 + RANGE_HIGH_PCT).
 * Значения по умолчанию — заглушки (−6 % / +6 %, вместе ≈ 12 % ширины).
 * Ширину диапазона подтвердить на реальных сделках Андреаса до публикации;
 * без калибровки узкий диапазон создаёт ложную точность.
 * TODO: проверить с Андреасом Тонном по реальным сделкам
 */
export const RANGE_LOW_PCT = 0.06;
export const RANGE_HIGH_PCT = 0.06;
/** Округление границ диапазона, €. */
export const ROUND_TO_EUR = 1000;
/** Округление цены за м², €. */
export const ROUND_SQM_TO_EUR = 10;

/**
 * Базовая цена за м², €. Первые три значения — городские средние
 * (Grundstücksmarktbericht 2026, Berichtsjahr 2025).
 */
export const BASE_PRICE_PER_SQM: Record<ResidentialType, number> = {
  apartment: 4000, // источник: Grundstücksmarktbericht 2026 (≈ 4.000 €/м²)
  house: 4100, // источник: Grundstücksmarktbericht 2026 (свободностоящие, ≈ 4.100 €/м²)
  doubleHouse: 4260, // источник: Grundstücksmarktbericht 2026 (≈ 4.260 €/м²)
  multiFamily: 3200, // источник: Grundstücksmarktbericht 2026 (типичный MFH, Baujahr ≈ 1960, ≈ 3.200 €/м² жилой площади)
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

/** Grundstück (unbebautes Baugrundstück): цена = площадь × Bodenrichtwert района × коэффициент Erschließung. */
const LAND_PLACEHOLDER_EUR_SQM = 500; // заглушка, НЕ рыночное значение
export const LAND_PRICE_PER_SQM: Record<District, number> = {
  mitte: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  hiltrup: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  roxel: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  wolbeck: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  nienberge: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  gievenbeck: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  kinderhaus: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  coerde: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  angelmodde: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  mauritz: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  sentruperHoehe: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  gremmendorf: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
  other: LAND_PLACEHOLDER_EUR_SQM, // TODO: заменить на официальные Bodenrichtwerte Münster (opendata.stadt-muenster.de / BORIS.NRW) или данные Андреаса
};
export const SERVICING_FACTOR: Record<Servicing, number> = {
  full: 1.0, // TODO: проверить с Андреасом Тонном по реальным сделкам
  partial: 0.85, // TODO: проверить с Андреасом Тонном по реальным сделкам
  none: 0.65, // TODO: проверить с Андреасом Тонном по реальным сделкам
};

/** Garage / Stellplatz как объект: базовая цена за ЕДИНИЦУ, € (заглушки). */
export const GARAGE_PRICE_PER_UNIT: Record<GarageType, number> = {
  single: 15000, // TODO: проверить с Андреасом Тонном по реальным сделкам (заглушка)
  double: 25000, // TODO: проверить с Андреасом Тонном по реальным сделкам (заглушка)
  underground: 18000, // TODO: проверить с Андреасом Тонном по реальным сделкам (заглушка)
  space: 6000, // TODO: проверить с Андреасом Тонном по реальным сделкам (заглушка)
  carport: 5000, // TODO: проверить с Андреасом Тонном по реальным сделкам (заглушка)
};

/**
 * Парковка в составе жилого объекта (шаг 4): надбавка за ПЕРВУЮ единицу вида; каждая следующая
 * даёт долю PARKING_DECAY от предыдущей (убывающая отдача); потолок на всю группу «Parken».
 */
export const PARKING_FIRST_UNIT_BONUS: Record<ParkingKind, number> = {
  parkingSpace: 0.02, // TODO: проверить с Андреасом Тонном по реальным сделкам
  garage: 0.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  undergroundGarage: 0.03, // TODO: проверить с Андреасом Тонном по реальным сделкам
  carport: 0.015, // TODO: проверить с Андреасом Тонном по реальным сделкам
};
export const PARKING_DECAY = 0.5; // TODO: проверить с Андреасом Тонном по реальным сделкам
export const PARKING_TOTAL_LIMITS = { max: 1.08 }; // TODO: проверить с Андреасом Тонном по реальным сделкам

/** Допустимые значения ввода (валидация). */
export const LIMITS = {
  areaApartment: { min: 15, max: 400 },
  areaHouse: { min: 40, max: 800 },
  areaMultiFamily: { min: 100, max: 2500 },
  roomsMultiFamily: { min: 1, max: 60 },
  landPlot: { min: 100, max: 50000 },
  rooms: { min: 1, max: 15 },
  plot: { min: 50, max: 10000 },
  floor: { min: 0, max: 30 },
  yearMin: 1800,
  /** Новостройка: допускаем до N лет вперёд от текущего года. */
  yearFutureYears: 3,
};
