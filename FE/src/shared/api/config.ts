// Адрес API. По умолчанию — боевой api.immo-tonn.de; для тестового окружения (сквозные тесты
// автопересборки) переопределяется переменной окружения при сборке.
export const API_BASE: string =
  import.meta.env.VITE_API_BASE_URL ?? 'https://api.immo-tonn.de/api';
