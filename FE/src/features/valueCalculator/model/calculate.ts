/**
 * Чистая функция расчёта (без UI, без побочных эффектов, ничего не сохраняет и не логирует).
 * Формула: цена за м² (тип × район) × площадь × год × состояние × энергокласс × отопление
 *          × опции (суммарно ограничены потолком) × этаж/лифт или участок → диапазон ±RANGE_PERCENT.
 */
import * as cfg from './config.ts';
import type {
  Bathrooms, Cellar, Condition, District, EnergyClass, Erbbaurecht, Heating, Kitchen,
  Occupancy, Option, PropertyType,
} from './config.ts';

export interface CalcInput {
  type: PropertyType;
  district: District;
  area: number; // жилая площадь, м²
  rooms: number;
  yearBuilt: number;
  plot?: number; // площадь участка, м² (дома)
  floor?: number; // этаж, 0 = EG (квартира)
  lift?: boolean; // лифт (квартира)
  condition: Condition;
  energy: EnergyClass;
  heating: Heating;
  /** Необязательные опции-галочки; неприменимые к типу объекта игнорируются. */
  options: Option[];
  kitchen?: Kitchen;
  bathrooms?: Bathrooms;
  cellar?: Cellar;
  erbbaurecht?: Erbbaurecht;
  occupancy?: Occupancy;
  /** Свободный текст при district = 'other' (только для заявки, на расчёт не влияет). */
  districtOther?: string;
}

export type CalcErrorCode =
  | 'area' | 'rooms' | 'year' | 'plot' | 'floor';

export interface CalcResult {
  pricePerSqm: number; // расчётная цена за м², округлена
  pricePerSqmMin: number;
  pricePerSqmMax: number;
  value: number; // расчётное значение до округления диапазона (без округления)
  min: number; // нижняя граница, кратна ROUND_TO_EUR
  max: number;
  /** Поправка за опции после потолка и до него (для тестов и прозрачности). */
  optionsFactor: number;
  optionsFactorRaw: number;
  /** Erbbaurecht = да: калькулятор не применим, нужна индивидуальная оценка. */
  notApplicable: boolean;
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
  const house = i.type ? cfg.isHouse(i.type) : false;
  const a = house ? cfg.LIMITS.areaHouse : cfg.LIMITS.areaApartment;
  if (!isNum(i.area) || i.area < a.min || i.area > a.max) e.area = true;
  if (!isInt(i.rooms) || i.rooms < cfg.LIMITS.rooms.min || i.rooms > cfg.LIMITS.rooms.max) e.rooms = true;
  if (!isInt(i.yearBuilt) || i.yearBuilt < cfg.LIMITS.yearMin || i.yearBuilt > now + cfg.LIMITS.yearFutureYears) {
    e.year = true;
  }
  if (house && (!isNum(i.plot) || i.plot < cfg.LIMITS.plot.min || i.plot > cfg.LIMITS.plot.max)) e.plot = true;
  if (i.type === 'apartment' && (!isInt(i.floor) || i.floor < cfg.LIMITS.floor.min || i.floor > cfg.LIMITS.floor.max)) {
    e.floor = true;
  }
  return e;
};

export const yearFactor = (year: number) =>
  (cfg.YEAR_FACTORS.find(r => year <= r.upToYear) ?? cfg.YEAR_FACTORS[cfg.YEAR_FACTORS.length - 1]!).factor;

const plotFactor = (plot: number) =>
  (cfg.PLOT_FACTORS.find(r => plot <= r.upToSqm) ?? cfg.PLOT_FACTORS[cfg.PLOT_FACTORS.length - 1]!).factor;

const floorFactor = (floor: number, lift: boolean) => {
  const f = cfg.APARTMENT_FLOOR;
  if (floor === 0) return f.ground;
  if (floor < f.upperFromFloor) return f.middle;
  return lift ? f.upperWithLift : f.upperNoLift;
};

/** Поправка за опции: произведение применимых множителей, ограниченное отдельным потолком. */
export const optionsAdjustment = (input: CalcInput) => {
  let raw = 1;
  for (const o of new Set(input.options)) {
    if (cfg.optionApplies(o, input.type)) raw *= cfg.OPTION_FACTOR[o];
  }
  if (input.kitchen) raw *= cfg.KITCHEN_FACTOR[input.kitchen];
  if (input.bathrooms) raw *= cfg.BATHROOM_FACTOR[input.bathrooms];
  if (input.cellar) raw *= cfg.CELLAR_FACTOR[input.cellar];
  if (input.occupancy) raw *= cfg.OCCUPANCY_FACTOR[input.occupancy];
  const { min, max } = cfg.OPTIONS_TOTAL_LIMITS;
  return { raw, clamped: Math.min(max, Math.max(min, raw)) };
};

export const calculate = (input: CalcInput, now = new Date().getFullYear()): CalcOutcome => {
  const errors = validateInput(input, now);
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const house = cfg.isHouse(input.type);
  const opts = optionsAdjustment(input);

  let adjust =
    yearFactor(input.yearBuilt) *
    cfg.CONDITION_FACTOR[input.condition] *
    cfg.ENERGY_FACTOR[input.energy] *
    cfg.HEATING_FACTOR[input.heating] *
    opts.clamped;
  adjust *= house ? plotFactor(input.plot!) : floorFactor(input.floor!, !!input.lift);
  adjust = Math.min(cfg.TOTAL_FACTOR_LIMITS.max, Math.max(cfg.TOTAL_FACTOR_LIMITS.min, adjust));

  const perSqm = cfg.BASE_PRICE_PER_SQM[input.type] * cfg.DISTRICT_FACTOR[input.district] * adjust;
  const value = perSqm * input.area;
  const min = roundTo(value * (1 - cfg.RANGE_PERCENT), cfg.ROUND_TO_EUR);
  const max = roundTo(value * (1 + cfg.RANGE_PERCENT), cfg.ROUND_TO_EUR);

  return {
    ok: true,
    result: {
      value,
      optionsFactor: opts.clamped,
      optionsFactorRaw: opts.raw,
      notApplicable: input.erbbaurecht === 'yes',
      min,
      max,
      pricePerSqm: roundTo(perSqm, cfg.ROUND_SQM_TO_EUR),
      pricePerSqmMin: roundTo(min / input.area, cfg.ROUND_SQM_TO_EUR),
      pricePerSqmMax: roundTo(max / input.area, cfg.ROUND_SQM_TO_EUR),
    },
  };
};
