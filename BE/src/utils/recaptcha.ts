import axios from 'axios';
import qs from 'qs';

export type CaptchaOutcome = 'ok' | 'failed' | 'unavailable';

export const RECAPTCHA_VERIFY_URL =
  'https://www.google.com/recaptcha/api/siteverify';

/**
 * Проверка reCAPTCHA v2 (fail closed): «ok» только при HTTP 200 и success === true.
 * Ошибка сети, таймаут, не-200 или мусор в ответе → «unavailable»; отказ Google → «failed».
 * Секрет и токен не логируются.
 */
export const verifyRecaptcha = async (
  token: string,
  secret: string,
  options: { url?: string; timeoutMs?: number } = {},
): Promise<CaptchaOutcome> => {
  try {
    const res = await axios.post(
      options.url ?? RECAPTCHA_VERIFY_URL,
      qs.stringify({ secret, response: token }),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: options.timeoutMs ?? 5000,
        validateStatus: () => true,
      },
    );
    if (res.status !== 200 || typeof res.data !== 'object' || res.data === null) {
      return 'unavailable';
    }
    return res.data.success === true ? 'ok' : 'failed';
  } catch {
    return 'unavailable';
  }
};
