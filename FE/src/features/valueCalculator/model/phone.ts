// Телефон в заявке калькулятора необязателен. Правила формата — как в форме /kontakt;
// пробелы, дефисы, скобки, точки и слэши убираем до проверки.
export const normalizePhone = (s: string): string => s.replace(/[\s\-()/.]/g, '');

const PHONE_RE = /^[0-9+]{10,15}$/;

/** Пустой телефон допустим; заполненный должен пройти проверку формата. */
export const isPhoneValid = (s: string | undefined | null): boolean => {
  const n = normalizePhone(s ?? '');
  return n === '' || PHONE_RE.test(n);
};

/** Поле для payload: пустой телефон не передаём вовсе (ни '', ни null). */
export const phonePayload = (
  s: string | undefined | null,
): { phone?: string } => {
  const n = normalizePhone(s ?? '');
  return n ? { phone: n } : {};
};
