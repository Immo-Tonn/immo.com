/**
 * Согласие на сервис «Besuchsstatistik» из Usercentrics (window.__ucCmp).
 * Пустой ID сервиса или неготовый CMP = «нет согласия» (fail-closed).
 */
interface UcCmp {
  isInitialized?: () => boolean;
  getConsentDetails?: () => Promise<{
    services?: Record<string, { consent?: { given?: boolean } }>;
  }>;
}

export const UC_EVENTS = [
  'UC_CONSENT',
  'UC_CMP_API_READY',
  'UC_UI_INITIALIZED',
  'UC_UI_CMP_EVENT',
] as const;

export const hasVisitConsent = async (serviceId: string): Promise<boolean> => {
  if (!serviceId) return false;
  try {
    const cmp = (window as unknown as { __ucCmp?: UcCmp }).__ucCmp;
    if (!cmp?.isInitialized?.() || !cmp.getConsentDetails) return false;
    const details = await cmp.getConsentDetails();
    return details.services?.[serviceId]?.consent?.given === true;
  } catch {
    return false;
  }
};
