/**
 * ID сервиса «Besuchsstatistik» в Usercentrics (категория Statistik, по умолчанию выключен).
 * Создан в конфигурации mfufpW0PUoxzLj (категория Marketing — в ней нет «Statistik»).
 * Пустой ID = отправка визитов выключена (нет согласия = нет отправки).
 */
export const USERCENTRICS_VISITS_SERVICE_ID = 'JD2JwPspxyScfn';

/** Маршруты служебной части: визиты на них не отслеживаются. */
export const IGNORED_PATH_PREFIXES = [
  '/add-property',
  '/create-object',
  '/edit-object',
  '/preview-object',
  '/change-password',
  '/register',
  '/forgot-password',
];

/** Opt-out владельца: ?notrack=1 выключает отправку на этом устройстве, ?track=1 включает снова. */
export const OPT_OUT_KEY = 'immo_notrack';
/** Флаг внутреннего трафика GA (?internal=1) — тоже исключает владельца. */
export const INTERNAL_KEY = 'immo_internal';
