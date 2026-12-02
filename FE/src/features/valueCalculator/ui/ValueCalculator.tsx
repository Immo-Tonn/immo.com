import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from '@shared/lib/localeRouter';
import {
  CONDITIONS, DISTRICTS, ENERGY_CLASSES, HEATINGS, LIMITS, PROPERTY_TYPES,
  RANGE_PERCENT, STAND, isHouse,
} from '../model/config';
import type {
  Condition, District, EnergyClass, Feature, Heating, PropertyType,
} from '../model/config';
import { calculate, validateInput } from '../model/calculate';
import type { CalcInput, CalcErrorCode } from '../model/calculate';
import { trackCalculator } from '../model/analytics';
import LeadForm from './LeadForm';
import styles from './ValueCalculator.module.css';

const TOTAL_STEPS = 5;

/** Всё, что пользователь вводит, живёт только в памяти этого компонента (не сохраняется). */
interface Draft {
  type: PropertyType | '';
  district: District | '';
  area: string;
  rooms: string;
  year: string;
  plot: string;
  floor: string;
  lift: boolean;
  condition: Condition | '';
  energy: EnergyClass | '';
  heating: Heating | '';
  features: Feature[];
}
const EMPTY: Draft = {
  type: '', district: '', area: '', rooms: '', year: '', plot: '', floor: '',
  lift: false, condition: '', energy: '', heating: '', features: [],
};

type FieldKey = CalcErrorCode | 'type' | 'district' | 'condition' | 'energy' | 'heating';

const num = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(',', '.')));

const toInput = (d: Draft): CalcInput | null => {
  if (!d.type || !d.district || !d.condition || !d.energy || !d.heating) return null;
  return {
    type: d.type, district: d.district, area: num(d.area), rooms: num(d.rooms),
    yearBuilt: num(d.year),
    plot: isHouse(d.type) ? num(d.plot) : undefined,
    floor: d.type === 'apartment' ? num(d.floor) : undefined,
    lift: d.type === 'apartment' ? d.lift : undefined,
    condition: d.condition, energy: d.energy, heating: d.heating,
    features: d.features.filter(f => isHouse(d.type as PropertyType) || f !== 'garden'),
  };
};

const stepErrors = (step: number, d: Draft): Partial<Record<FieldKey, true>> => {
  if (step === 1) return d.type ? {} : { type: true };
  if (step === 2) return d.district ? {} : { district: true };
  if (step === 3) {
    return validateInput({
      type: d.type || undefined, area: num(d.area), rooms: num(d.rooms),
      yearBuilt: num(d.year), plot: num(d.plot), floor: num(d.floor),
    });
  }
  if (step === 4) {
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

const ValueCalculator = () => {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language?.split('-')[0] ?? 'de') as keyof typeof LOCALES;
  const [step, setStep] = useState(1);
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
      if (k === 'type' && v === 'apartment') next.features = d.features.filter(f => f !== 'garden');
      return next;
    });

  const errors = showErrors ? stepErrors(step, draft) : {};
  const input = useMemo(() => toInput(draft), [draft]);
  const outcome = useMemo(
    () => (step === TOTAL_STEPS && input ? calculate(input) : null),
    [step, input],
  );

  // фокус на заголовок нового шага (клавиатура и скринридеры) + показ верха мастера
  useEffect(() => {
    if (!mountedOnce.current) {
      mountedOnce.current = true;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    rootRef.current?.scrollIntoView({ block: 'start' });
    trackCalculator({ name: 'calculator_step', step });
    if (step === TOTAL_STEPS) trackCalculator({ name: 'calculator_result_view' });
  }, [step]);

  const markStarted = () => {
    if (started.current) return;
    started.current = true;
    trackCalculator({ name: 'calculator_start' });
  };

  const goNext = (e: FormEvent) => {
    e.preventDefault();
    if (Object.keys(stepErrors(step, draft)).length > 0) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    setStep(s => s + 1);
  };
  const goBack = () => {
    setShowErrors(false);
    setStep(s => Math.max(1, s - 1));
  };
  const restart = () => {
    setDraft(EMPTY);
    setShowErrors(false);
    setStep(1);
  };

  const house = draft.type ? isHouse(draft.type) : false;
  const fmt = new Intl.NumberFormat(LOCALES[lang] ?? 'de-DE', {
    style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
  });
  const nf = new Intl.NumberFormat(LOCALES[lang] ?? 'de-DE');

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
      <div className={small ? styles.chips : styles.cards}>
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

  const stepNames = labelsOf('valueCalculator.stepNames') as unknown as string[];
  const lim = LIMITS;
  const areaLim = house ? lim.areaHouse : lim.areaApartment;
  const yearMax = new Date().getFullYear() + lim.yearFutureYears;

  const result = outcome && outcome.ok ? outcome.result : null;
  const summary =
    input && result
      ? [
          t(`valueCalculator.step1.types.${input.type}`),
          t(`valueCalculator.step2.districts.${input.district}`),
          `${nf.format(input.area)} m²`,
        ].join(', ')
      : '';

  return (
    <section className={styles.wizardSection}>
      <div className={styles.wizard} ref={rootRef} onChangeCapture={markStarted}>
        <div className={styles.progress}>
          <p className={styles.progressText} aria-live="polite">
            {t('valueCalculator.stepOf', { current: step, total: TOTAL_STEPS })}
            {' · '}
            {stepNames[step - 1]}
          </p>
          <div
            className={styles.bar} role="progressbar" aria-label={t('valueCalculator.progress')}
            aria-valuemin={1} aria-valuemax={TOTAL_STEPS} aria-valuenow={step}
            aria-valuetext={t('valueCalculator.stepOf', { current: step, total: TOTAL_STEPS })}
          >
            <span style={{ width: `${(step / TOTAL_STEPS) * 100}%` }} />
          </div>
        </div>

        {Object.keys(errors).length > 0 && (
          <p className={styles.errorsHint} role="alert">{t('valueCalculator.errorsHint')}</p>
        )}

        {step === 1 && (
          <form onSubmit={goNext} noValidate>
            {heading(t('valueCalculator.step1.heading'))}
            {radioGroup(
              'type', t('valueCalculator.step1.heading'), PROPERTY_TYPES, draft.type,
              labelsOf('valueCalculator.step1.types'), v => set('type', v), !!errors.type,
            )}
            {nav()}
          </form>
        )}

        {step === 2 && (
          <form onSubmit={goNext} noValidate>
            {heading(t('valueCalculator.step2.heading'))}
            {radioGroup(
              'district', t('valueCalculator.step2.heading'), DISTRICTS, draft.district,
              labelsOf('valueCalculator.step2.districts'), v => set('district', v),
              !!errors.district, true,
            )}
            {nav()}
          </form>
        )}

        {step === 3 && (
          <form onSubmit={goNext} noValidate>
            {heading(t('valueCalculator.step3.heading'))}
            <div className={styles.grid2}>
              {textField('f-area', t('valueCalculator.step3.area'), 'area', 'area',
                'valueCalculator.step3.errArea', 'decimal', areaLim)}
              {textField('f-rooms', t('valueCalculator.step3.rooms'), 'rooms', 'rooms',
                'valueCalculator.step3.errRooms', 'numeric', lim.rooms)}
              {textField('f-year', t('valueCalculator.step3.year'), 'year', 'year',
                'valueCalculator.step3.errYear', 'numeric', { min: lim.yearMin, max: yearMax })}
              {house &&
                textField('f-plot', t('valueCalculator.step3.plot'), 'plot', 'plot',
                  'valueCalculator.step3.errPlot', 'numeric', lim.plot)}
              {!house &&
                textField('f-floor', t('valueCalculator.step3.floor'), 'floor', 'floor',
                  'valueCalculator.step3.errFloor', 'numeric', lim.floor)}
            </div>
            {!house && (
              <label className={styles.check}>
                <input
                  type="checkbox" checked={draft.lift}
                  onChange={e => set('lift', e.target.checked)}
                />
                <span>{t('valueCalculator.step3.lift')}</span>
              </label>
            )}
            {nav()}
          </form>
        )}

        {step === 4 && (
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
            <fieldset className={styles.group}>
              <legend className={styles.legend}>{t('valueCalculator.step4.featuresLabel')}</legend>
              <div className={styles.chips}>
                {(['balcony', 'parking', ...(house ? ['garden'] : [])] as Feature[]).map(f => (
                  <label key={f} className={styles.option}>
                    <input
                      type="checkbox" checked={draft.features.includes(f)}
                      onChange={e =>
                        set('features', e.target.checked
                          ? [...draft.features, f]
                          : draft.features.filter(x => x !== f))}
                    />
                    <span>{t(`valueCalculator.step4.features.${f}`)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {nav(true)}
          </form>
        )}

        {step === TOTAL_STEPS && result && input && (
          <div>
            {heading(t('valueCalculator.result.title'))}
            <div className={styles.result}>
              <p className={styles.resultLabel}>{t('valueCalculator.result.range')}</p>
              <p className={styles.resultRange}>
                {fmt.format(result.min)} – {fmt.format(result.max)}
              </p>
              <p className={styles.resultSqm}>
                {t('valueCalculator.result.perSqm')}:{' '}
                <strong>
                  {fmt.format(result.pricePerSqmMin)} – {fmt.format(result.pricePerSqmMax)}
                </strong>
              </p>
              <p className={styles.resultFor}>{t('valueCalculator.result.for', { summary })}</p>
            </div>

            <aside className={styles.notice} aria-labelledby="calc-notice-title">
              <h3 id="calc-notice-title">{t('valueCalculator.hinweis.title')}</h3>
              <p>{t('valueCalculator.hinweis.p1')}</p>
              <p>
                {t('valueCalculator.hinweis.p2', { stand: standText(lang) })}
              </p>
              <p>
                {t('valueCalculator.hinweis.p3', { percent: Math.round(RANGE_PERCENT * 100) })}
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
    </section>
  );
};

export default ValueCalculator;
