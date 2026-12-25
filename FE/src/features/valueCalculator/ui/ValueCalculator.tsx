import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from '@shared/lib/localeRouter';
import {
  BATHROOMS, CELLARS, COMMERCIAL_TEXT_MAX, COMMERCIAL_TYPES, CONDITIONS, DISTRICTS,
  DISTRICT_OTHER_MAX, ENERGY_CLASSES, ERBBAURECHT, GARAGE_COUNTS, GARAGE_TYPES, HEATINGS, KITCHENS,
  LIMITS, OCCUPANCIES, OPTION_GROUPS, PARKING_KINDS, PARKING_MAX_COUNT, PROPERTY_TYPES,
  RANGE_HIGH_PCT, RANGE_LOW_PCT, SERVICINGS, STAND, isHouse, optionApplies,
} from '../model/config';
import type {
  Bathrooms, Cellar, CommercialType, Condition, District, EnergyClass, Erbbaurecht, GarageType,
  Heating, Kitchen, Occupancy, Option, ParkingKind, PropertyType, Servicing,
} from '../model/config';
import { sanitizeDistrictOther } from '../model/leadMessage';
import { calculate, validateInput } from '../model/calculate';
import type { CalcInput, CalcErrorCode } from '../model/calculate';
import { trackCalculator } from '../model/analytics';
import { parseCalculatorSource } from '../model/source';
import LeadForm from './LeadForm';
import styles from './ValueCalculator.module.css';

/** Шаги зависят от типа объекта; число шагов в индикаторе подстраивается. */
type StepKey = 'type' | 'district' | 'details' | 'equipment' | 'land' | 'garage' | 'commercial' | 'result';
const flowFor = (type: PropertyType | ''): StepKey[] => {
  if (type === 'land') return ['type', 'district', 'land', 'result'];
  if (type === 'garage') return ['type', 'garage', 'district', 'result'];
  if (type === 'commercial') return ['type', 'commercial'];
  return ['type', 'district', 'details', 'equipment', 'result'];
};

/** Всё, что пользователь вводит, живёт только в памяти этого компонента (не сохраняется). */
interface Draft {
  type: PropertyType | '';
  district: District | '';
  districtOther: string;
  area: string;
  rooms: string;
  year: string;
  plot: string;
  floor: string;
  lift: boolean;
  condition: Condition | '';
  energy: EnergyClass | '';
  heating: Heating | '';
  options: Option[];
  parking: Record<ParkingKind, number>;
  servicing: Servicing | '';
  garageType: GarageType | '';
  garageCount: number;
  commercialType: CommercialType | '';
  commercialText: string;
  kitchen: Kitchen | '';
  bathrooms: Bathrooms | '';
  cellar: Cellar | '';
  erbbau: Erbbaurecht | '';
  occupancy: Occupancy | '';
}
const EMPTY: Draft = {
  type: '', district: '', districtOther: '', area: '', rooms: '', year: '', plot: '', floor: '',
  lift: false, condition: '', energy: '', heating: '', options: [],
  parking: { parkingSpace: 0, garage: 0, undergroundGarage: 0, carport: 0 },
  servicing: '', garageType: '', garageCount: 1, commercialType: '', commercialText: '',
  kitchen: '', bathrooms: '', cellar: '', erbbau: '', occupancy: '',
};

type FieldKey = CalcErrorCode | 'type' | 'district' | 'condition' | 'energy' | 'heating';

const num = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(',', '.')));

const toInput = (d: Draft): CalcInput | null => {
  if (!d.type) return null;
  const base = { type: d.type, options: [] as Option[] };
  if (d.type === 'commercial') {
    return {
      ...base,
      commercialType: d.commercialType || undefined,
      commercialText: d.commercialText,
    };
  }
  const districtOther =
    d.district === 'other' ? sanitizeDistrictOther(d.districtOther).trim() || undefined : undefined;
  if (!d.district) return null;
  if (d.type === 'land') {
    return d.servicing
      ? { ...base, district: d.district, districtOther, plot: num(d.plot), servicing: d.servicing }
      : null;
  }
  if (d.type === 'garage') {
    return d.garageType
      ? { ...base, district: d.district, districtOther, garageType: d.garageType, garageCount: d.garageCount }
      : null;
  }
  if (!d.condition || !d.energy || !d.heating) return null;
  return {
    ...base, district: d.district, districtOther,
    area: num(d.area), rooms: num(d.rooms), yearBuilt: num(d.year),
    plot: isHouse(d.type) ? num(d.plot) : undefined,
    floor: d.type === 'apartment' ? num(d.floor) : undefined,
    lift: d.type === 'apartment' ? d.lift : undefined,
    condition: d.condition, energy: d.energy, heating: d.heating,
    options: d.options.filter(o => optionApplies(o, d.type as PropertyType)),
    parking: d.parking,
    kitchen: d.kitchen || undefined,
    bathrooms: d.bathrooms || undefined,
    cellar: d.cellar || undefined,
    erbbaurecht: d.erbbau || undefined,
    occupancy: d.occupancy || undefined,
  };
};

const stepErrors = (key: StepKey, d: Draft): Partial<Record<FieldKey, true>> => {
  if (key === 'type') return d.type ? {} : { type: true };
  if (key === 'district') return d.district ? {} : { district: true };
  if (key === 'details') {
    return validateInput({
      type: d.type || undefined, area: num(d.area), rooms: num(d.rooms),
      yearBuilt: num(d.year), plot: num(d.plot), floor: num(d.floor),
    });
  }
  if (key === 'land') {
    return validateInput({ type: 'land', plot: num(d.plot), servicing: d.servicing || undefined });
  }
  if (key === 'garage') {
    return validateInput({
      type: 'garage', garageType: d.garageType || undefined, garageCount: d.garageCount,
    });
  }
  if (key === 'equipment') {
    const e: Partial<Record<FieldKey, true>> = {};
    if (!d.condition) e.condition = true;
    if (!d.energy) e.energy = true;
    if (!d.heating) e.heating = true;
    return e;
  }
  return {};
};

const LOCALES = { de: 'de-DE', en: 'en-GB', ru: 'ru-RU' } as const;
const standText = (lang: string) => {
  const [y, m, d] = STAND.configDate.split('-');
  return lang === 'en' ? STAND.configDate : `${d}.${m}.${y}`;
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Число «считается с нуля» до значения (≈700 мс, ease-out). При reduce-motion — сразу итог.
 *  Для скринридеров всегда отдаётся итоговое значение. */
const CountUp = ({ value, format }: { value: number; format: (v: number) => string }) => {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? value : 0));
  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(value);
      return;
    }
    const DURATION = 700;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / DURATION);
      const eased = 1 - (1 - p) ** 3;
      setShown(Math.round((value * eased) / 1000) * 1000);
      if (p < 1) raf = requestAnimationFrame(tick);
      else setShown(value);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <>
      <span className={styles.srOnly}>{format(value)}</span>
      <span aria-hidden="true" className={styles.num}>{format(shown)}</span>
    </>
  );
};

const ValueCalculator = () => {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language?.split('-')[0] ?? 'de') as keyof typeof LOCALES;
  const [step, setStep] = useState(1);
  const [animate, setAnimate] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [showErrors, setShowErrors] = useState(false);
  const started = useRef(false);
  const mountedOnce = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) =>
    setDraft(d => {
      const next = { ...d, [k]: v };
      // при смене типа убираем то, что к новому типу не относится
      if (k === 'type' && v) {
        next.options = d.options.filter(o => optionApplies(o, v as PropertyType));
      }
      return next;
    });

  const flow = useMemo(() => flowFor(draft.type), [draft.type]);
  const total = flow.length;
  const stepKey: StepKey = flow[Math.min(step, total) - 1] ?? 'type';
  const errors = showErrors ? stepErrors(stepKey, draft) : {};
  const input = useMemo(() => toInput(draft), [draft]);
  const outcome = useMemo(
    () => ((stepKey === 'result' || stepKey === 'commercial') && input ? calculate(input) : null),
    [stepKey, input],
  );

  // события GA4, уже отправленные в этом прохождении; сбрасывается кнопкой «Заново»
  const firedEvents = useRef(new Set<string>());
  const once = (key: string, send: () => void) => {
    if (firedEvents.current.has(key)) return;
    firedEvents.current.add(key);
    send();
  };

  // фокус на заголовок нового шага (клавиатура и скринридеры) + показ верха мастера
  useEffect(() => {
    if (!mountedOnce.current) {
      mountedOnce.current = true;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    rootRef.current?.scrollIntoView({ block: 'start' });
    // каждое событие — один раз за прохождение (возврат назад и повторный показ не дублируют)
    once(`step:${stepKey}`, () =>
      trackCalculator({ name: 'calculator_step', step, stepName: stepKey }),
    );
    if (stepKey === 'result' || stepKey === 'commercial')
      once('result', () =>
        trackCalculator({
          name: 'calculator_result_view',
          propertyType: draft.type,
          district: draft.district || undefined,
          area: num(draft.area),
        }),
      );
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const markStarted = () => {
    if (started.current) return;
    started.current = true;
    // метка ?from= (белый список) — только в GA4, в заявку не попадает
    trackCalculator({ name: 'calculator_start', source: parseCalculatorSource(window.location.search) });
  };

  const goNext = (e: FormEvent) => {
    e.preventDefault();
    if (Object.keys(stepErrors(stepKey, draft)).length > 0) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    setAnimate(true);
    setStep(s => Math.min(total, s + 1));
  };
  const goBack = () => {
    setShowErrors(false);
    setAnimate(true);
    setStep(s => Math.max(1, s - 1));
  };
  const restart = () => {
    firedEvents.current.clear();
    setDraft(EMPTY);
    setShowErrors(false);
    setAnimate(true);
    setStep(1);
  };

  const house = draft.type ? isHouse(draft.type) : false;
  const fmt = new Intl.NumberFormat(LOCALES[lang] ?? 'de-DE', {
    style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
  });
  const nf = new Intl.NumberFormat(LOCALES[lang] ?? 'de-DE');
  const pctFmt = new Intl.NumberFormat(LOCALES[lang] ?? 'de-DE', { maximumFractionDigits: 1 });
  const pct = (x: number) => pctFmt.format(x * 100);

  // обычная функция, а не компонент: иначе h2 пересоздавался бы при каждом вводе
  const heading = (text: ReactNode) => (
    <h2 className={styles.stepTitle} tabIndex={-1} ref={headingRef}>
      {text}
    </h2>
  );

  const radioGroup = <V extends string>(
    name: string, legend: string, values: V[], current: V | '', labels: Record<string, string>,
    onPick: (v: V) => void, invalid?: boolean, small?: boolean, visibleLegend?: boolean,
  ) => (
    <fieldset className={styles.group} aria-describedby={invalid ? `${name}-err` : undefined}>
      <legend className={visibleLegend ? styles.legend : styles.srOnly}>{legend}</legend>
      <div className={small ? styles.listWide : styles.list}>
        {values.map(v => (
          <label key={v} className={styles.option}>
            <input
              type="radio" name={name} value={v} checked={current === v}
              onChange={() => onPick(v)} required
            />
            <span>{labels[v]}</span>
          </label>
        ))}
      </div>
      {invalid && (
        <span className={styles.error} id={`${name}-err`} role="alert">
          {t('valueCalculator.optionRequired')}
        </span>
      )}
    </fieldset>
  );

  const textField = (
    id: string, label: string, key: keyof Draft, code: FieldKey, errText: string,
    mode: 'numeric' | 'decimal', limits: { min: number; max: number }, autoFocus?: boolean,
  ) => (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id} type="text" inputMode={mode} autoComplete="off" autoFocus={autoFocus}
        value={draft[key] as string}
        onChange={e => set(key, e.target.value as never)}
        aria-invalid={errors[code] ? true : undefined}
        aria-describedby={errors[code] ? `${id}-err` : undefined}
      />
      {errors[code] && (
        <span className={styles.error} id={`${id}-err`} role="alert">
          {t(errText, { min: limits.min, max: limits.max })}
        </span>
      )}
    </div>
  );

  const selectField = <V extends string>(
    id: string, label: string, values: V[], current: V | '', labels: Record<string, string>,
    onPick: (v: V) => void, invalid?: boolean,
  ) => (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <select
        id={id} value={current} onChange={e => onPick(e.target.value as V)}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={invalid ? `${id}-err` : undefined}
      >
        <option value="" disabled>{t('valueCalculator.step4.selectPlaceholder')}</option>
        {values.map(v => <option key={v} value={v}>{labels[v]}</option>)}
      </select>
      {invalid && (
        <span className={styles.error} id={`${id}-err`} role="alert">
          {t('valueCalculator.optionRequired')}
        </span>
      )}
    </div>
  );

  const labelsOf = (key: string) =>
    t(key, { returnObjects: true }) as unknown as Record<string, string>;

  /** Сегменты-степпер «0/1/2/3/4»: радиогруппа, тач-цель ≥ 48px. */
  const segmented = (
    name: string, legend: string, values: number[], current: number,
    onPick: (n: number) => void, visibleLegend?: boolean,
  ) => (
    <fieldset className={styles.sub}>
      <legend className={visibleLegend ? styles.subLegend : styles.srOnly}>{legend}</legend>
      <div className={styles.segmented} style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}>
        {values.map(n => (
          <label key={n} className={styles.segOption}>
            <input
              type="radio" name={name} value={n} checked={current === n} onChange={() => onPick(n)}
            />
            <span>{n}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  const toggleOption = (o: Option, on: boolean) =>
    set('options', on ? [...draft.options, o] : draft.options.filter(x => x !== o));

  /** Необязательный одиночный выбор: по умолчанию ничего не выбрано, выбор можно снять. */
  const optionalRadio = <V extends string | number>(
    name: string, legend: string, values: V[], current: V | '', labels: Record<string, string>,
    onPick: (v: V | '') => void,
  ) => (
    <fieldset className={styles.sub}>
      <legend className={styles.subLegend}>{legend}</legend>
      <div className={styles.listWide}>
        {values.map(v => (
          <label key={String(v)} className={styles.option}>
            <input
              type="radio" name={name} value={String(v)} checked={current === v}
              onChange={() => onPick(v)}
              onClick={() => { if (current === v) onPick(''); }}
            />
            <span>{labels[String(v)]}</span>
          </label>
        ))}
      </div>
      {current !== '' && (
        <button type="button" className={styles.clear} onClick={() => onPick('')}>
          {t('valueCalculator.step4.clear')}
        </button>
      )}
    </fieldset>
  );

  const checkList = (opts: Option[], extra?: ReactNode) => (
    <div className={styles.listWide}>
      {opts.map(o => (
        <label key={o} className={styles.option}>
          <input
            type="checkbox" checked={draft.options.includes(o)}
            onChange={e => toggleOption(o, e.target.checked)}
          />
          <span>{t(`valueCalculator.step4.options.${o}`)}</span>
        </label>
      ))}
      {extra}
    </div>
  );

  const groupBlock = (id: string, all: Option[], index: number) => {
    if (!draft.type) return null;
    const opts = all.filter(o => optionApplies(o, draft.type as PropertyType));
    const liftTile = id === 'comfort' && !house ? (
      <label key="lift" className={styles.option}>
        <input
          type="checkbox" checked={draft.lift} onChange={e => set('lift', e.target.checked)}
        />
        <span>{t('valueCalculator.step3.lift')}</span>
      </label>
    ) : null;
    const s4 = (k: string) => labelsOf(`valueCalculator.step4.${k}`);
    const hasSub = ['equipment', 'bath', 'cellar', 'legal', 'parking'].includes(id);
    if (opts.length === 0 && !liftTile && !hasSub) return null; // нет применимых опций к этому типу
    return (
      <fieldset
        key={id} className={styles.block}
        style={{ '--i': Math.min(index, 5) } as React.CSSProperties}
      >
        <legend className={styles.blockTitle}>{t(`valueCalculator.step4.groups.${id}`)}</legend>
        {id === 'legal' &&
          optionalRadio('erbbau', t('valueCalculator.step4.erbbauLabel'), ERBBAURECHT,
            draft.erbbau, s4('erbbau'), v => set('erbbau', v))}
        {(opts.length > 0 || liftTile) && checkList(opts, liftTile)}
        {id === 'parking' &&
          PARKING_KINDS.map(k => (
            <div key={k} className={`${styles.field} ${styles.fieldHalf}`}>
              <label htmlFor={`parking-${k}`}>
                {t(`valueCalculator.step4.parkingKinds.${k}`)}
                <span className={styles.segCaption}> · {t('valueCalculator.step4.countLabel')}</span>
              </label>
              <select
                id={`parking-${k}`} value={draft.parking[k]}
                onChange={e => set('parking', { ...draft.parking, [k]: Number(e.target.value) })}
              >
                {Array.from({ length: PARKING_MAX_COUNT + 1 }, (_, n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
          ))}
        {id === 'equipment' &&
          optionalRadio('kitchen', t('valueCalculator.step4.kitchenLabel'), KITCHENS,
            draft.kitchen, s4('kitchens'), v => set('kitchen', v))}
        {id === 'bath' &&
          optionalRadio('bathrooms', t('valueCalculator.step4.bathroomsLabel'), BATHROOMS,
            draft.bathrooms, s4('bathrooms'), v => set('bathrooms', v))}
        {id === 'cellar' &&
          optionalRadio('cellar', t('valueCalculator.step4.cellarLabel'), CELLARS,
            draft.cellar, s4('cellars'), v => set('cellar', v))}
        {id === 'legal' &&
          optionalRadio('occupancy', t('valueCalculator.step4.occupancyLabel'), OCCUPANCIES,
            draft.occupancy, s4('occupancies'), v => set('occupancy', v))}
      </fieldset>
    );
  };

  const nav = (last?: boolean) => (
    <div className={styles.nav}>
      {step > 1 && (
        <button type="button" className={styles.secondary} onClick={goBack}>
          {t('valueCalculator.back')}
        </button>
      )}
      <button type="submit" className={styles.primary}>
        {last ? t('valueCalculator.showResult') : t('valueCalculator.next')}
      </button>
    </div>
  );

  const stepNames = labelsOf('valueCalculator.stepNames');
  const lim = LIMITS;
  const multi = draft.type === 'multiFamily';
  const areaLim = multi ? lim.areaMultiFamily : house ? lim.areaHouse : lim.areaApartment;
  const roomsLim = multi ? lim.roomsMultiFamily : lim.rooms;
  const yearMax = new Date().getFullYear() + lim.yearFutureYears;

  const result = outcome && outcome.ok ? outcome.result : null;
  const districtText = (i: CalcInput) =>
    i.district === 'other' && i.districtOther
      ? i.districtOther
      : i.district ? t(`valueCalculator.step2.districts.${i.district}`) : '';
  const summary =
    input && result
      ? input.type === 'garage'
        ? [
            `${input.garageCount}× ${t(`valueCalculator.garageStep.types.${input.garageType}`)}`,
            districtText(input),
          ].join(', ')
        : input.type === 'land'
          ? [t('valueCalculator.step1.types.land'), districtText(input), `${nf.format(input.plot ?? 0)} m²`].join(', ')
          : [
              t(`valueCalculator.step1.types.${input.type}`),
              districtText(input),
              `${nf.format(input.area ?? 0)} m²`,
            ].join(', ')
      : '';

  return (
    <section className={styles.wizardSection}>
      <div className={styles.wizard} ref={rootRef} onChangeCapture={markStarted}>
        <div className={styles.progress}>
          <p className={styles.progressText} aria-live="polite">
            {t('valueCalculator.stepOf', { current: step, total })}
            {' · '}
            {stepNames[stepKey]}
          </p>
          <div
            className={styles.segments} role="progressbar" aria-label={t('valueCalculator.progress')}
            aria-valuemin={1} aria-valuemax={total} aria-valuenow={step}
            aria-valuetext={t('valueCalculator.stepOf', { current: step, total })}
          >
            {flow.map((k, i) => (
              <span
                key={k}
                className={`${styles.seg} ${i + 1 < step ? styles.segDone : ''} ${i + 1 === step ? styles.segCurrent : ''}`}
              />
            ))}
          </div>
        </div>

        {Object.keys(errors).length > 0 && (
          <p className={styles.errorsHint} role="alert">{t('valueCalculator.errorsHint')}</p>
        )}

        <div key={stepKey} className={animate ? styles.stepIn : undefined}>
        {stepKey === 'type' && (
          <form onSubmit={goNext} noValidate>
            {heading(t('valueCalculator.step1.heading'))}
            {radioGroup(
              'type', t('valueCalculator.step1.heading'), PROPERTY_TYPES, draft.type,
              labelsOf('valueCalculator.step1.types'), v => set('type', v), !!errors.type, true,
            )}
            {nav()}
          </form>
        )}

        {stepKey === 'district' && (
          <form onSubmit={goNext} noValidate>
            {heading(t('valueCalculator.step2.heading'))}
            {radioGroup(
              'district', t('valueCalculator.step2.heading'), DISTRICTS, draft.district,
              labelsOf('valueCalculator.step2.districts'), v => set('district', v),
              !!errors.district, true,
            )}
            {draft.district === 'other' && (
              <div className={styles.field}>
                <label htmlFor="f-district-other">{t('valueCalculator.step2.otherLabel')}</label>
                <input
                  id="f-district-other" type="text" autoComplete="off" maxLength={DISTRICT_OTHER_MAX}
                  value={draft.districtOther}
                  onChange={e => set('districtOther', sanitizeDistrictOther(e.target.value))}
                  aria-describedby="f-district-other-hint"
                />
                <span className={styles.hint} id="f-district-other-hint">
                  {t('valueCalculator.step2.otherHint')}
                </span>
              </div>
            )}
            {nav()}
          </form>
        )}

        {stepKey === 'details' && (
          <form onSubmit={goNext} noValidate>
            {heading(t('valueCalculator.step3.heading'))}
            <div className={styles.grid2}>
              {textField('f-area', t('valueCalculator.step3.area'), 'area', 'area',
                'valueCalculator.step3.errArea', 'decimal', areaLim)}
              {textField('f-rooms', t('valueCalculator.step3.rooms'), 'rooms', 'rooms',
                'valueCalculator.step3.errRooms', 'numeric', roomsLim)}
              {textField('f-year', t('valueCalculator.step3.year'), 'year', 'year',
                'valueCalculator.step3.errYear', 'numeric', { min: lim.yearMin, max: yearMax })}
              {house &&
                textField('f-plot', t('valueCalculator.step3.plot'), 'plot', 'plot',
                  'valueCalculator.step3.errPlot', 'numeric', lim.plot)}
              {!house &&
                textField('f-floor', t('valueCalculator.step3.floor'), 'floor', 'floor',
                  'valueCalculator.step3.errFloor', 'numeric', lim.floor)}
            </div>
            {nav()}
          </form>
        )}

        {stepKey === 'equipment' && (
          <form onSubmit={goNext} noValidate>
            {heading(t('valueCalculator.step4.heading'))}
            {radioGroup(
              'condition', t('valueCalculator.step4.conditionLabel'), CONDITIONS, draft.condition,
              labelsOf('valueCalculator.step4.conditions'), v => set('condition', v),
              !!errors.condition, true, true,
            )}
            <div className={styles.grid2}>
              {selectField('f-energy', t('valueCalculator.step4.energyLabel'), ENERGY_CLASSES,
                draft.energy, labelsOf('valueCalculator.step4.energy'),
                v => set('energy', v), !!errors.energy)}
              {selectField('f-heating', t('valueCalculator.step4.heatingLabel'), HEATINGS,
                draft.heating, labelsOf('valueCalculator.step4.heatings'),
                v => set('heating', v), !!errors.heating)}
            </div>
            <p className={styles.hint}>{t('valueCalculator.step4.optionalHint')}</p>
            {OPTION_GROUPS.map((g, i) => groupBlock(g.id, g.options, i))}
            {nav(true)}
          </form>
        )}

        {stepKey === 'land' && (
          <form onSubmit={goNext} noValidate>
            {heading(t('valueCalculator.landStep.heading'))}
            {textField('f-plot', t('valueCalculator.step3.plot'), 'plot', 'plot',
              'valueCalculator.step3.errPlot', 'numeric', lim.landPlot, true)}
            {radioGroup(
              'servicing', t('valueCalculator.landStep.servicingLabel'), SERVICINGS, draft.servicing,
              labelsOf('valueCalculator.landStep.servicings'), v => set('servicing', v),
              !!errors.servicing, false, true,
            )}
            <p className={styles.hint}>{t('valueCalculator.landStep.note')}</p>
            {nav()}
          </form>
        )}

        {stepKey === 'garage' && (
          <form onSubmit={goNext} noValidate>
            {heading(t('valueCalculator.garageStep.heading'))}
            {radioGroup(
              'garageType', t('valueCalculator.garageStep.typeLabel'), GARAGE_TYPES, draft.garageType,
              labelsOf('valueCalculator.garageStep.types'), v => set('garageType', v),
              !!errors.garageType, true, true,
            )}
            {segmented('garageCount', t('valueCalculator.garageStep.countLabel'), GARAGE_COUNTS,
              draft.garageCount, n => set('garageCount', n), true)}
            {nav()}
          </form>
        )}

        {stepKey === 'commercial' && input && result && (
          <div>
            {heading(t('valueCalculator.commercial.heading'))}
            <p className={styles.lede}>{t('valueCalculator.commercial.text')}</p>
            <div className={styles.field}>
              <label htmlFor="f-ctype">{t('valueCalculator.commercial.typeLabel')}</label>
              <select
                id="f-ctype" value={draft.commercialType}
                onChange={e => set('commercialType', e.target.value as CommercialType)}
              >
                <option value="" disabled>{t('valueCalculator.step4.selectPlaceholder')}</option>
                {COMMERCIAL_TYPES.map(c => (
                  <option key={c} value={c}>{t(`valueCalculator.commercial.types.${c}`)}</option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="f-ctext">{t('valueCalculator.commercial.descLabel')}</label>
              <textarea
                id="f-ctext" rows={4} maxLength={COMMERCIAL_TEXT_MAX} value={draft.commercialText}
                onChange={e => set('commercialText', e.target.value)}
                aria-describedby="f-ctext-hint"
              />
              <span className={styles.hint} id="f-ctext-hint">
                {t('valueCalculator.commercial.descHint', { max: COMMERCIAL_TEXT_MAX })}
              </span>
            </div>
            <LeadForm input={input} result={result} />
            <div className={styles.nav}>
              <button type="button" className={styles.secondary} onClick={goBack}>
                {t('valueCalculator.back')}
              </button>
            </div>
          </div>
        )}

        {stepKey === 'result' && result && input && (
          <div>
            {heading(t('valueCalculator.result.title'))}
            {result.notApplicable ? (
              <div className={styles.warn} role="alert">
                <p className={styles.warnTitle}>
                  {t(result.notApplicableReason === 'consultation'
                    ? 'valueCalculator.result.consultationTitle'
                    : 'valueCalculator.result.erbbauTitle')}
                </p>
                <p>
                  {t(result.notApplicableReason === 'consultation'
                    ? 'valueCalculator.result.consultationText'
                    : 'valueCalculator.result.erbbauText')}
                </p>
                <p className={styles.resultFor}>{t('valueCalculator.result.for', { summary })}</p>
              </div>
            ) : (
              <div className={styles.result}>
                <p className={styles.resultLabel}>{t('valueCalculator.result.estimate')}</p>
                <p className={styles.resultMid}>
                  <span className={styles.approx}>{t('valueCalculator.result.approx')}</span>{' '}
                  <CountUp value={result.mid} format={v => fmt.format(v)} />
                </p>
                <div className={styles.rangeBlock}>
                  <p className={styles.rangeLabel}>{t('valueCalculator.result.range')}</p>
                  <p className={styles.resultRange}>
                    <span className={styles.approx}>{t('valueCalculator.result.approx')}</span>{' '}
                    <strong>{fmt.format(result.min)}</strong>
                    <span className={styles.dash} aria-hidden="true"> – </span>
                    <span className={styles.srOnly}> {t('valueCalculator.result.to')} </span>
                    <strong>{fmt.format(result.max)}</strong>
                  </p>
                </div>
                {result.showPerSqm && (
                  <p className={styles.resultSqm}>
                    {t('valueCalculator.result.perSqm')}:{' '}
                    <strong>
                      {fmt.format(result.pricePerSqmMin)} – {fmt.format(result.pricePerSqmMax)}
                    </strong>
                  </p>
                )}
                {result.consultation && (
                  <p className={styles.resultSqm}>{t('valueCalculator.result.consultationNote')}</p>
                )}
                <p className={styles.resultFor}>{t('valueCalculator.result.for', { summary })}</p>
              </div>
            )}

            <aside className={styles.notice} aria-labelledby="calc-notice-title">
              <h3 id="calc-notice-title">{t('valueCalculator.hinweis.title')}</h3>
              <p>{t('valueCalculator.hinweis.p1')}</p>
              <p>
                {t('valueCalculator.hinweis.p2', { stand: standText(lang) })}
              </p>
              <p>
                {t('valueCalculator.hinweis.p3', { low: pct(RANGE_LOW_PCT), high: pct(RANGE_HIGH_PCT) })}
              </p>
              <p>{t('valueCalculator.hinweis.p4')}</p>
              <p>
                <Trans
                  i18nKey="valueCalculator.hinweis.p5"
                  components={{
                    privacy: <Link to="/privacypolicy" target="_blank" rel="noopener noreferrer" />,
                  }}
                />
              </p>
            </aside>

            <LeadForm input={input} result={result} />

            <div className={styles.nav}>
              <button type="button" className={styles.secondary} onClick={goBack}>
                {t('valueCalculator.editInput')}
              </button>
              <button type="button" className={styles.secondary} onClick={restart}>
                {t('valueCalculator.restart')}
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </section>
  );
};

export default ValueCalculator;
