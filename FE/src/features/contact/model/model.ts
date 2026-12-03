import axios from 'axios';
export type ContactData = {
  name: string;
  surname: string;
  phone: string;
  email: string;
  message: string;
  consent: boolean;
};

export type ContactFormPayload = {
  name: string;
  phone?: string;
  email: string;
  message: string;
  recaptchaToken: string;
};

/** Ошибка отправки: HTTP-статус и код ответа backend (поле code), если они есть. */
export class ContactSendError extends Error {
  status?: number;
  code?: string;
  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = 'ContactSendError';
    this.status = status;
    this.code = code;
  }
}

export const sendContactForm = async (data: ContactFormPayload) => {
  try {
    const response = await axios.post(
      `${import.meta.env.VITE_HOST}/api/email`,
      data,
      {
        headers: {
          'Content-Type': 'application/json',
        },
      },
    );
    return response.data;
  } catch (error: any) {
    console.error(
      '❌ Fehler beim Senden des Kontaktformulars:',
      error?.response || error,
    );
    throw new ContactSendError(
      error?.response?.data?.message || 'Unbekannter Fehler beim Senden.',
      error?.response?.status,
      error?.response?.data?.code,
    );
  }
};
