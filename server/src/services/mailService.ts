import { env } from '../config/env.js';

type MailResult = { sent: true } | { sent: false; reason: string };

interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const TIMEOUT_MS = 15_000;

export function mailConfigured(): boolean {
  return Boolean(env.BREVO_API_KEY && env.BREVO_SENDER_EMAIL);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function siteBase(): string {
  return env.CLIENT_URL.split(',')[0].trim().replace(/\/$/, '');
}

function logoUrl(): string {
  return env.BREVO_LOGO_URL || `${siteBase()}/logo-idea.png`;
}

function layout(title: string, body: string, footer: string): string {
  return `<!doctype html><html lang="en"><body style="margin:0;padding:0;background:#f5f8fc;font-family:Arial,Helvetica,sans-serif;color:#102a43;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f8fc;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #d9e6f2;border-radius:12px;padding:28px;">
        <tr><td style="padding:0 0 18px;border-bottom:1px solid #e3ecf5;">
          <img src="${escapeHtml(logoUrl())}" alt="Urumuri" width="96" height="72" style="display:block;width:96px;max-width:96px;height:auto;border:0;outline:none;text-decoration:none;">
        </td></tr>
        <tr><td style="padding:24px 0 0;">
          <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#1f5fa8;">A little light for the mind</p>
          <h1 style="margin:0;font-size:22px;line-height:1.3;color:#102a43;">${escapeHtml(title)}</h1>
        </td></tr>
        <tr><td style="padding:20px 0 0;">${body}</td></tr>
        <tr><td style="padding:22px 0 0;border-top:1px solid #e3ecf5;">
          <p style="margin:0;font-size:12px;line-height:1.6;color:#627d98;">${footer}</p>
          <p style="margin:12px 0 0;font-size:12px;font-weight:700;letter-spacing:0.06em;color:#486581;">URUMURI</p>
        </td></tr>
      </table>
    </td></tr>
  </table></body></html>`;
}

function button(link: string, label: string): string {
  const safe = escapeHtml(link);
  return `<p style="margin:24px 0;"><a href="${safe}" style="display:inline-block;background:#1f5fa8;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:8px;">${escapeHtml(label)}</a></p>
  <p style="margin:0;font-size:13px;line-height:1.6;color:#486581;word-break:break-word;">If the button does not work, copy this link:<br><span style="color:#1f5fa8;">${safe}</span></p>`;
}

function plainText(lines: string[], footer: string): string {
  return ['Urumuri - A little light for the mind', '', ...lines, '', '--', footer].join('\n');
}

async function sendMail(input: SendMailInput): Promise<MailResult> {
  if (!mailConfigured()) return { sent: false, reason: 'not_configured' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'api-key': env.BREVO_API_KEY as string
      },
      body: JSON.stringify({
        sender: { email: env.BREVO_SENDER_EMAIL, name: env.BREVO_SENDER_NAME },
        to: [{ email: input.to }],
        replyTo: env.BREVO_REPLY_TO ? { email: env.BREVO_REPLY_TO } : undefined,
        subject: input.subject,
        htmlContent: input.html,
        textContent: input.text
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      // Never log the response body or the recipient; it may contain personal data.
      console.error(`Brevo email failed (status ${response.status})`);
      return { sent: false, reason: 'provider_error' };
    }
    return { sent: true };
  } catch (error) {
    const name = error instanceof Error ? error.name : 'error';
    console.error(`Brevo email failed (${name})`);
    return { sent: false, reason: 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendCounsellorInviteEmail(input: {
  to: string;
  displayName: string;
  link: string;
  expiresInDays: number;
}): Promise<MailResult> {
  const name = input.displayName.trim() || 'there';
  const subject = 'You are invited to join Urumuri as a counsellor';
  const text = plainText(
    [
      `Hello ${name},`,
      '',
      'You have been invited to join Urumuri as a counsellor.',
      'Open this link to set up your account:',
      input.link,
      '',
      `This link expires in ${input.expiresInDays} days and can be used once.`
    ],
    'If you were not expecting this, you can ignore this message. No account will be created unless the link is used.'
  );
  const html = layout(
    'Counsellor invitation',
    `<p style="margin:0 0 12px;font-size:15px;line-height:1.7;">Hello ${escapeHtml(name)},</p>
     <p style="margin:0 0 12px;font-size:15px;line-height:1.7;">You have been invited to join <strong>Urumuri</strong> as a counsellor. Open the link below to set up your account.</p>
     ${button(input.link, 'Set up my account')}
     <p style="margin:16px 0 0;font-size:13px;line-height:1.6;color:#486581;">This link expires in ${input.expiresInDays} days and can be used once.</p>`,
    'If you were not expecting this, you can ignore this message. No account will be created unless the link is used.'
  );
  return sendMail({ to: input.to, subject, html, text });
}

export async function sendStaffPasswordResetEmail(input: {
  to: string;
  displayName: string;
  link: string;
  expiresInHours: number;
}): Promise<MailResult> {
  const name = input.displayName.trim() || 'there';
  const subject = 'Reset your Urumuri password';
  const text = plainText(
    [
      `Hello ${name},`,
      '',
      'A password reset link was created for your Urumuri account.',
      'Open this link to choose a new password:',
      input.link,
      '',
      `This link expires in ${input.expiresInHours} hours and can be used once.`
    ],
    'If you did not expect this, please contact the Urumuri administrator.'
  );
  const html = layout(
    'Reset your password',
    `<p style="margin:0 0 12px;font-size:15px;line-height:1.7;">Hello ${escapeHtml(name)},</p>
     <p style="margin:0 0 12px;font-size:15px;line-height:1.7;">A password reset link was created for your Urumuri account. Open the link below to choose a new password.</p>
     ${button(input.link, 'Choose a new password')}
     <p style="margin:16px 0 0;font-size:13px;line-height:1.6;color:#486581;">This link expires in ${input.expiresInHours} hours and can be used once.</p>`,
    'If you did not expect this, please contact the Urumuri administrator.'
  );
  return sendMail({ to: input.to, subject, html, text });
}

export async function sendNewCounselingRequestEmail(input: {
  to: string;
  counselorName: string;
  urgency: 'low' | 'medium' | 'high';
  language: 'en' | 'rw';
  dashboardUrl: string;
}): Promise<MailResult> {
  const name = input.counselorName.trim() || 'Counsellor';
  const urgent = input.urgency === 'high';
  const subject = urgent
    ? 'Urgent: new counselling request on Urumuri'
    : 'New counselling request on Urumuri';
  const text = plainText(
    [
      `Hello ${name},`,
      '',
      urgent
        ? 'A new counselling request marked urgent is waiting for you on Urumuri.'
        : 'A new counselling request is waiting for you on Urumuri.',
      'Sign in to your dashboard to read and reply. For privacy, the message is not included in this email.',
      input.dashboardUrl,
      '',
      'If you are not signed in, you will be asked to sign in first.'
    ],
    'For privacy and safety, Urumuri emails never include counselling message content.'
  );
  const html = layout(
    urgent ? 'Urgent counselling request' : 'New counselling request',
    `<p style="margin:0 0 12px;font-size:15px;line-height:1.7;">Hello ${escapeHtml(name)},</p>
     <p style="margin:0 0 12px;font-size:15px;line-height:1.7;">${urgent ? 'A new counselling request marked <strong>urgent</strong> is waiting for you on Urumuri.' : 'A new counselling request is waiting for you on Urumuri.'}</p>
     <p style="margin:0 0 12px;font-size:15px;line-height:1.7;">Sign in to your dashboard to read and reply. For privacy, the message is not included in this email.</p>
     ${button(input.dashboardUrl, 'Open dashboard')}`,
    'For privacy and safety, Urumuri emails never include counselling message content.'
  );
  return sendMail({ to: input.to, subject, html, text });
}
