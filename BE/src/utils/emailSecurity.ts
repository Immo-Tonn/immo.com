/**
 * Безопасная обработка данных контактной формы: валидация, экранирование, сборка письма.
 * Чистые функции без побочных эффектов (тестируются отдельно).
 */

export const LIMITS = {
  name: 100,
  email: 254,
  emailLocal: 64,
  phone: 40,
  message: 5000,
  recaptchaToken: 4096,
  detailsKeys: 40,
  detailsValue: 200,
} as const;

/** Допустимые ключи структурированных данных (details) и их подписи в письме. */
export const DETAILS_LABELS: Record<string, string> = {
  objectType: 'Objektart',
  district: 'Stadtteil',
  livingArea: 'Wohnfläche (m²)',
  rooms: 'Zimmer',
  yearBuilt: 'Baujahr',
  plotArea: 'Grundstücksfläche (m²)',
  floor: 'Etage',
  lift: 'Aufzug',
  condition: 'Zustand',
  energyClass: 'Energieeffizienzklasse',
  heating: 'Heizung',
  features: 'Besonderheiten',
  rangeMin: 'Berechnete Spanne ab (€)',
  rangeMax: 'Berechnete Spanne bis (€)',
  pricePerSqmMin: 'Preis pro m² ab (€)',
  pricePerSqmMax: 'Preis pro m² bis (€)',
  configDate: 'Rechenstand',
  uiLanguage: 'Seitensprache',
  source: 'Quelle',
  consent: 'Einwilligung Datenverarbeitung',
};

export type ValidationCode =
  | 'invalid_body'
  | 'invalid_name'
  | 'invalid_email'
  | 'invalid_phone'
  | 'invalid_message'
  | 'invalid_details';

export interface ContactData {
  name: string;
  email: string;
  phone: string;
  message: string;
  details: [label: string, value: string][];
}

export type ValidationResult =
  | { ok: true; data: ContactData }
  | { ok: false; code: ValidationCode };

/** Экранирование для вставки в HTML (текст и значения атрибутов). */
export const escapeHtml = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g;

/** Однострочное значение: CR/LF и прочие управляющие символы → пробел (защита заголовков). */
export const singleLine = (s: string): string =>
  s.replace(CONTROL, ' ').replace(/ {2,}/g, ' ').trim();

/** Многострочный текст: переносы нормализуются в \n, прочие управляющие символы удаляются. */
export const multiLine = (s: string): string =>
  s
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u2028\u2029]/g, '')
    .trim();

const EMAIL_RE =
  /^[A-Za-z0-9](?:[A-Za-z0-9._%+-]*[A-Za-z0-9])?@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;

export const isValidEmail = (s: string): boolean => {
  if (s.length > LIMITS.email) return false;
  const [local = ''] = s.split('@');
  if (local.length > LIMITS.emailLocal) return false;
  if (s.includes('..')) return false;
  return EMAIL_RE.test(s);
};

const PHONE_RE = /^[0-9+()\-./ ]+$/;

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) &&
  Object.getPrototypeOf(v) === Object.prototype;

/**
 * Проверка тела запроса. Принимаются только строки; лишние поля игнорируются.
 * phone и message необязательны (message: отсутствует, null или пусто/пробелы — допустимо),
 * name и email обязательны.
 */
export const validateContactBody = (body: unknown): ValidationResult => {
  if (!isPlainObject(body)) return { ok: false, code: 'invalid_body' };

  const { name, email, phone, message, details } = body;

  if (typeof name !== 'string') return { ok: false, code: 'invalid_name' };
  const cleanName = singleLine(name);
  if (!cleanName || cleanName.length > LIMITS.name) {
    return { ok: false, code: 'invalid_name' };
  }

  if (typeof email !== 'string') return { ok: false, code: 'invalid_email' };
  const cleanEmail = email.trim(); // CR/LF внутри не пройдёт строгую проверку формата
  if (!isValidEmail(cleanEmail)) return { ok: false, code: 'invalid_email' };

  let cleanPhone = '';
  if (phone !== undefined && phone !== null && phone !== '') {
    if (typeof phone !== 'string') return { ok: false, code: 'invalid_phone' };
    cleanPhone = phone.trim();
    if (cleanPhone.length > LIMITS.phone || !PHONE_RE.test(cleanPhone)) {
      return { ok: false, code: 'invalid_phone' };
    }
  }

  let cleanMessage = '';
  if (message !== undefined && message !== null) {
    if (typeof message !== 'string') return { ok: false, code: 'invalid_message' };
    cleanMessage = multiLine(message);
    if (cleanMessage.length > LIMITS.message) {
      return { ok: false, code: 'invalid_message' };
    }
  }

  const rows = validateDetails(details);
  if (!rows) return { ok: false, code: 'invalid_details' };

  return {
    ok: true,
    data: {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      message: cleanMessage,
      details: rows,
    },
  };
};

/**
 * details: необязательный плоский объект «ключ → строка/число».
 * Неизвестные ключи игнорируются (заявка не теряется), но их общее число ≤ 40;
 * значения строк ≤ 200 символов; вложенность, массивы, булевы значения и null запрещены.
 * Возвращает строки таблицы [подпись, значение] или null при нарушении правил.
 */
const validateDetails = (details: unknown): [string, string][] | null => {
  if (details === undefined) return [];
  if (!isPlainObject(details)) return null;
  const keys = Object.keys(details);
  if (keys.length > LIMITS.detailsKeys) return null;
  const rows: [string, string][] = [];
  for (const key of keys) {
    const value = details[key];
    let text: string;
    if (typeof value === 'string') {
      text = singleLine(value);
      if (text.length > LIMITS.detailsValue) return null;
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      text = String(value);
    } else {
      return null;
    }
    if (Object.prototype.hasOwnProperty.call(DETAILS_LABELS, key)) {
      rows.push([DETAILS_LABELS[key]!, text]);
    }
  }
  return rows;
};

export interface BuiltEmail {
  subject: string;
  text: string;
  html: string;
}

/** Подпись вместо пустого сообщения (одна константа для text и HTML). */
export const NO_MESSAGE = '(keine Nachricht)';

/** Письмо: text/plain и HTML. Все пользовательские значения экранируются, ссылки не создаются. */
export const buildEmail = (d: ContactData): BuiltEmail => {
  const messageText = d.message || NO_MESSAGE;
  const textRows = [
    `Name: ${d.name}`,
    `E-Mail: ${d.email}`,
    `Telefon: ${d.phone || '–'}`,
    '',
    'Nachricht:',
    messageText,
  ];
  if (d.details.length) {
    textRows.push('', 'Angaben aus dem Rechner:');
    for (const [label, value] of d.details) textRows.push(`${label}: ${value}`);
  }

  const cell = 'padding:4px 12px 4px 0;vertical-align:top;';
  const detailsHtml = d.details.length
    ? `<h4>Angaben aus dem Rechner</h4><table style="border-collapse:collapse">${d.details
        .map(
          ([label, value]) =>
            `<tr><td style="${cell}"><strong>${escapeHtml(label)}</strong></td><td style="${cell}">${escapeHtml(value)}</td></tr>`,
        )
        .join('')}</table>`
    : '';

  const html = `
        <h3>Neue Nachricht von der Website</h3>
        <p><strong>Name:</strong> ${escapeHtml(d.name)}</p>
        <p><strong>Email:</strong> ${escapeHtml(d.email)}</p>
        <p><strong>Telefon:</strong> ${escapeHtml(d.phone || '–')}</p>
        <p><strong>Nachricht:</strong><br/>${escapeHtml(messageText).replace(/\n/g, '<br>')}</p>
        ${detailsHtml}
      `;

  return { subject: 'Neue Kontaktanfrage', text: textRows.join('\n'), html };
};
