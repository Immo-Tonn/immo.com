import type { Request, Response } from 'express';
import nodemailer from 'nodemailer';
import {
  buildEmail,
  LIMITS,
  validateContactBody,
  type ValidationCode,
} from '../utils/emailSecurity';
import { verifyRecaptcha, type CaptchaOutcome } from '../utils/recaptcha';

export interface MailMessage {
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
}

export interface ContactDeps {
  /** Проверка токена reCAPTCHA (по умолчанию — реальный запрос к Google). */
  verifyCaptcha: (token: string) => Promise<CaptchaOutcome>;
  sendMail: (msg: MailMessage) => Promise<void>;
  /** Почтовый ящик сайта (адрес отправителя и получателя); пусто — не настроено. */
  mailbox: () => string | undefined;
  /** Секрет reCAPTCHA; пусто — не настроено. */
  captchaSecret: () => string | undefined;
}

const MESSAGES: Record<ValidationCode, string> = {
  invalid_body: 'Ungültige Anfrage.',
  invalid_name: 'Ungültiger Name.',
  invalid_email: 'Ungültige E-Mail-Adresse.',
  invalid_phone: 'Ungültige Telefonnummer.',
  invalid_message: 'Ungültige Nachricht.',
  invalid_details: 'Ungültige Angaben.',
};

/**
 * Порядок: (rate limit в middleware) → токен reCAPTCHA → проверка у Google (fail closed) →
 * валидация и очистка полей → сборка письма с экранированием → отправка.
 * Письмо уходит только после успешной проверки капчи.
 */
export const createContactHandler =
  (deps: ContactDeps) => async (req: Request, res: Response) => {
    const secret = deps.captchaSecret();
    const mailbox = deps.mailbox();
    if (!secret || !mailbox) {
      console.error('Kontaktformular: Serverkonfiguration unvollständig.');
      return res
        .status(500)
        .json({ message: 'Serverkonfiguration fehlerhaft.', code: 'server_misconfigured' });
    }

    const token = (req.body as { recaptchaToken?: unknown } | undefined)
      ?.recaptchaToken;
    if (
      typeof token !== 'string' ||
      token.trim() === '' ||
      token.length > LIMITS.recaptchaToken
    ) {
      return res
        .status(400)
        .json({ message: 'reCAPTCHA-Token fehlt.', code: 'captcha_missing' });
    }

    const outcome = await deps.verifyCaptcha(token);
    if (outcome === 'failed') {
      return res.status(403).json({
        message: 'reCAPTCHA-Überprüfung fehlgeschlagen',
        code: 'captcha_failed',
      });
    }
    if (outcome !== 'ok') {
      return res.status(503).json({
        message: 'reCAPTCHA-Überprüfung derzeit nicht möglich. Bitte später erneut versuchen.',
        code: 'captcha_unavailable',
      });
    }

    const parsed = validateContactBody(req.body);
    if (!parsed.ok) {
      return res
        .status(400)
        .json({ message: MESSAGES[parsed.code], code: parsed.code });
    }

    const email = buildEmail(parsed.data);
    try {
      await deps.sendMail({
        // from и to не зависят от ввода пользователя; replyTo — только валидированный адрес
        from: `"Kontaktformular" <${mailbox}>`,
        to: mailbox,
        replyTo: parsed.data.email,
        subject: email.subject,
        text: email.text,
        html: email.html,
      });
      return res
        .status(200)
        .json({ message: 'Nachricht wurde erfolgreich versendet' });
    } catch (error: unknown) {
      const e = error as { message?: string; code?: string };
      console.error('Fehler beim Mailversand:', e.message, e.code);
      return res.status(500).json({
        message: 'Serverfehler beim Versenden der Nachricht',
        code: 'send_failed',
      });
    }
  };

/** Боевая сборка: Google siteverify и SMTP Strato (настройки из окружения, как раньше). */
export const sendContactEmail = createContactHandler({
  verifyCaptcha: token =>
    verifyRecaptcha(token, process.env.RECAPTCHA_SECRET_KEY ?? ''),
  mailbox: () => process.env.EMAIL_USER || undefined,
  captchaSecret: () => process.env.RECAPTCHA_SECRET_KEY || undefined,
  sendMail: async msg => {
    const transporter = nodemailer.createTransport({
      host: 'smtp.strato.de',
      port: 587,
      secure: false, // STARTTLS
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
      // без таймаутов запрос мог висеть бесконечно
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    await transporter.sendMail(msg);
  },
});
