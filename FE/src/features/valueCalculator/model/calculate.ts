/**
 * Чистая функция расчёта (без UI, без побочных эффектов, ничего не сохраняет и не логирует).
 * Формула: цена за м² (район × тип) × площадь × год (отдельно квартира/дом) × состояние × энергокласс
 *          × отопление × опции (суммарно ограничены потолком) × этаж/лифт или участок
 *          + парковка (фиксированная цена за единицу × количество) → диапазон (RANGE_LOW_PCT / RANGE_HIGH_PCT).
 */
import * as cfg from './config.ts';
import type {
  Bathrooms, Cellar, CommercialType, Condition, District, EnergyClass, Erbbaurecht, GarageType,
  Heating, Kitchen, Occupancy, Option, ParkingCounts, ParkingKind, PropertyType, Servicing,
} from './config.ts';

export interface CalcInput {
  type: PropertyType;
  district?: District; // у Gewerbe / Sonstiges района нет
  area?: number; // жилая площадь, м² (только жилые типы)
  rooms?: number;
  yearBuilt?: number;
  plot?: number; // площадь участка, м² (дома)
  floor?: number; // этаж, 0 = EG (квартира)
  lift?: boolean; // лифт (квартира)
  condition?: Condition;
  energy?: EnergyClass;
  heating?: Heating;
  /** Необязательные опции-галочки; неприменимые к типу объекта игнорируются. */
  options: Option[];
  kitchen?: Kitchen;
  bathrooms?: Bathrooms;
  cellar?: Cellar;
  erbbaurecht?: Erbbaurecht;
  occupancy?: Occupancy;
  /** Свободный текст при district = 'other' (только для заявки, на расчёт не влияет). */
  districtOther?: string;
  /** Парковка при жилом объекте (шаг 4): количество 0–4 по видам. */
  parking?: ParkingCounts;
  /** Grundstück: Erschließung (площадь — в plot). */
  servicing?: Servicing;
  /** Garage / Stellplatz: тип и количество 1–4. */
  garageType?: GarageType;
  garageCount?: number;
  /** Gewerbe / Sonstiges: подтип и описание (только для заявки). */
  commercialType?: CommercialType;
  commercialText?: string;
}

export type CalcErrorCode =
  | 'area' | 'rooms' | 'year' | 'plot' | 'floor' | 'servicing' | 'garageType' | 'garageCount';

export interface CalcResult {
  pricePerSqm: number; // расчётная цена за м², округлена
  pricePerSqmMin: number;
  pricePerSqmMax: number;
  value: number; // расчётное значение до округления диапазона (без округления)
  mid: number; // ориентировочная цена (середина), кратна ROUND_TO_EUR
  min: number; // нижняя граница, кратна ROUND_TO_EUR
  max: number;
  /** Показывать цену за м² (жилые типы и Grundstück); у Garage — нет. */
  showPerSqm: boolean;
  /** Поправка за опции после потолка и до него (для тестов и прозрачности). */
  optionsFactor: number;
  optionsFactorRaw: number;
  /** Калькулятор не применим (Erbbaurecht = да или Gewerbe / Sonstiges): нужна индивидуальная оценка. */
  notApplicable: boolean;
  notApplicableReason: 'erbbaurecht' | 'commercial' | 'consultation' | null;
  /**
   * Выбран вид без цены (Doppelgarage / Carport): в цену он не входит, показывается пометка «Beratung».
   * У типа «Garage» с таким видом notApplicable = true и reason = 'consultation'.
   */
  consultation: boolean;
}

export type CalcOutcome =
  | { ok: true; result: CalcResult }
  | { ok: false; errors: Partial<Record<CalcErrorCode, true>> };

const roundTo = (n: number, step: number) => Math.round(n / step) * step;
const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);
const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** Проверка ввода. Возвращает коды полей с ошибкой (пустой объект — всё в порядке). */
export const validateInput = (
  i: Partial<CalcInput>,
  now = new Date().getFullYear(),
): Partial<Record<CalcErrorCode, true>> => {
  const e: Partial<Record<CalcErrorCode, true>> = {};
  if (i.type === 'commercial') return e; // расчёта нет
  if (i.type === 'land') {
    const l = cfg.LIMITS.landPlot;
    if (!isNum(i.plot) || i.plot < l.min || i.plot > l.max) e.plot = true;
    if (!i.servicing || !cfg.SERVICINGS.includes(i.servicing)) e.servicing = true;
    return e;
  }
  if (i.type === 'garage') {
    if (!i.garageType || !cfg.GARAGE_TYPES.includes(i.garageType)) e.garageType = true;
    if (!isInt(i.garageCount) || !cfg.GARAGE_COUNTS.includes(i.garageCount)) e.garageCount = true;
    return e;
  }
  const house = i.type ? cfg.isHouse(i.type) : false;
  const multi = i.type === 'multiFamily';
  const a = multi ? cfg.LIMITS.areaMultiFamily : house ? cfg.LIMITS.areaHouse : cfg.LIMITS.areaApartment;
  const r = multi ? cfg.LIMITS.roomsMultiFamily : cfg.LIMITS.rooms;
  if (!isNum(i.area) || i.area < a.min || i.area > a.max) e.area = true;
  if (!isInt(i.rooms) || i.rooms < r.min || i.rooms > r.max) e.rooms = true;
  if (!isInt(i.yearBuilt) || i.yearBuilt < cfg.LIMITS.yearMin || i.yearBuilt > now + cfg.LIMITS.yearFutureYears) {
    e.year = true;
  }
  if (house && (!isNum(i.plot) || i.plot < cfg.LIMITS.plot.min || i.plot > cfg.LIMITS.plot.max)) e.plot = true;
  if (i.type === 'apartment' && (!isInt(i.floor) || i.floor < cfg.LIMITS.floor.min || i.floor > cfg.LIMITS.floor.max)) {
    e.floor = true;
  }
  return e;
};

export const yearFactor = (year: number, kind: 'apartment' | 'house' = 'apartment') => {
  const rows = cfg.YEAR_FACTORS[kind];
  return (rows.find(r => year <= r.upToYear) ?? rows[rows.length - 1]!).factor;
};

const plotFactor = (plot: number) =>
  (cfg.PLOT_FACTORS.find(r => plot <= r.upToSqm) ?? cfg.PLOT_FACTORS[cfg.PLOT_FACTORS.length - 1]!).factor;

const floorFactor = (floor: number, lift: boolean) => {
  const f = cfg.APARTMENT_FLOOR;
  if (floor === 0) return f.ground;
  if (floor < f.upperFromFloor) return f.middle;
  return lift ? f.upperWithLift : f.upperNoLift;
};

/**
 * Парковка в составе жилого объекта: фиксированная сумма в € = цена за единицу × количество (по видам).
 * Виды без цены (Carport) в сумму не входят, но выставляют флаг consultation («Beratung»).
 */
export const parkingExtra = (parking: ParkingCounts | undefined) => {
  let eur = 0;
  let consultation = false;
  for (const k of cfg.PARKING_KINDS as ParkingKind[]) {
    const n = Math.min(cfg.PARKING_MAX_COUNT, Math.max(0, Math.floor(parking?.[k] ?? 0)));
    if (n === 0) continue;
    const unit = cfg.PARKING_PRICE_PER_UNIT[k];
    if (unit === null) consultation = true;
    else eur += unit * n;
  }
  return { eur, consultation };
};

/** Поправка за опции: произведение применимых множителей, ограниченное отдельным потолком. */
export const optionsAdjustment = (input: CalcInput) => {
  let raw = 1;
  const kind = cfg.isHouse(input.type) ? 'house' : 'apartment';
  const chosen = new Set(input.options);
  // Квартира: балкон и терраса — один общий множитель, один раз при любом из двух.
  const sharedOutdoor = kind === 'apartment';
  if (sharedOutdoor && (chosen.has('balcony') || chosen.has('terrace'))) {
    raw *= cfg.APARTMENT_TERRACE_BALCONY_FACTOR;
  }
  for (const o of chosen) {
    if (sharedOutdoor && (o === 'balcony' || o === 'terrace')) continue;
    if (cfg.optionApplies(o, input.type)) raw *= cfg.OPTION_FACTOR[o];
  }
  if (input.kitchen) raw *= cfg.KITCHEN_FACTOR[input.kitchen];
  if (input.bathrooms) raw *= cfg.BATHROOM_FACTOR[input.bathrooms];
  if (input.cellar) raw *= cfg.CELLAR_FACTOR[kind][input.cellar];
  if (input.occupancy) raw *= cfg.OCCUPANCY_FACTOR[kind][input.occupancy];
  const { min, max } = cfg.OPTIONS_TOTAL_LIMITS;
  return { raw, clamped: Math.min(max, Math.max(min, raw)) };
};

/** Диапазон вокруг значения: проценты из конфигурации, округление до ROUND_TO_EUR. */
const finish = (
  value: number, perSqm: number, areaForSqm: number | null,
  extra: Pick<CalcResult, 'optionsFactor' | 'optionsFactorRaw'>,
  erbbau: boolean,
  /** Фиксированная надбавка (парковка), € — входит в итог, но не в цену за м². */
  extraEur = 0,
): CalcResult => {
  const min = roundTo(value * (1 - cfg.RANGE_LOW_PCT), cfg.ROUND_TO_EUR);
  const max = roundTo(value * (1 + cfg.RANGE_HIGH_PCT), cfg.ROUND_TO_EUR);
  const sqmValue = value - extraEur;
  const sqmMin = roundTo(sqmValue * (1 - cfg.RANGE_LOW_PCT), cfg.ROUND_TO_EUR);
  const sqmMax = roundTo(sqmValue * (1 + cfg.RANGE_HIGH_PCT), cfg.ROUND_TO_EUR);
  const sq = areaForSqm ?? 1;
  return {
    value,
    mid: roundTo(value, cfg.ROUND_TO_EUR),
    min,
    max,
    showPerSqm: areaForSqm !== null,
    ...extra,
    notApplicable: erbbau,
    notApplicableReason: erbbau ? 'erbbaurecht' : null,
    consultation: false,
    pricePerSqm: roundTo(perSqm, cfg.ROUND_SQM_TO_EUR),
    pricePerSqmMin: roundTo(sqmMin / sq, cfg.ROUND_SQM_TO_EUR),
    pricePerSqmMax: roundTo(sqmMax / sq, cfg.ROUND_SQM_TO_EUR),
  };
};

export const calculate = (input: CalcInput, now = new Date().getFullYear()): CalcOutcome => {
  const errors = validateInput(input, now);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const neutral = { optionsFactor: 1, optionsFactorRaw: 1 };

  if (input.type === 'commercial') {
    // расчёта нет: только индивидуальная оценка
    return {
      ok: true,
      result: {
        ...finish(0, 0, null, neutral, false), notApplicable: true, notApplicableReason: 'commercial',
      },
    };
  }

  if (input.type === 'land') {
    const dist = input.district ?? 'other';
    const perSqm = cfg.LAND_PRICE_PER_SQM[dist] * cfg.SERVICING_FACTOR[input.servicing!];
    return { ok: true, result: finish(perSqm * input.plot!, perSqm, input.plot!, neutral, false) };
  }

  if (input.type === 'garage') {
    const unit = cfg.GARAGE_PRICE_PER_UNIT[input.garageType!];
    if (unit === null) {
      // Doppelgarage / Carport: цены нет, показываем только «Beratung»
      return {
        ok: true,
        result: {
          ...finish(0, 0, null, neutral, false),
          notApplicable: true, notApplicableReason: 'consultation', consultation: true,
        },
      };
    }
    return { ok: true, result: finish(unit * input.garageCount!, unit, null, neutral, false) };
  }

  const type = input.type as cfg.ResidentialType;
  const house = cfg.isHouse(type);
  const opts = optionsAdjustment(input);

  let adjust =
    yearFactor(input.yearBuilt!, house ? 'house' : 'apartment') *
    cfg.CONDITION_FACTOR[input.condition!] *
    cfg.ENERGY_FACTOR[input.energy!] *
    cfg.HEATING_FACTOR[input.heating!] *
    opts.clamped;
  adjust *= house ? plotFactor(input.plot!) : floorFactor(input.floor!, !!input.lift);
  adjust = Math.min(cfg.TOTAL_FACTOR_LIMITS.max, Math.max(cfg.TOTAL_FACTOR_LIMITS.min, adjust));

  const perSqm = cfg.BASE_PRICE_PER_SQM[input.district!][type] * adjust;
  const parking = parkingExtra(input.parking);
  return {
    ok: true,
    result: {
      ...finish(
        perSqm * input.area! + parking.eur, perSqm, input.area!,
        { optionsFactor: opts.clamped, optionsFactorRaw: opts.raw }, input.erbbaurecht === 'yes',
        parking.eur,
      ),
      consultation: parking.consultation,
    },
  };
};
