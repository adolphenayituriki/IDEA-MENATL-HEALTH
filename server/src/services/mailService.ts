import { env } from '../config/env.js';
import { decrypt } from '../utils/crypto.js';

/**
 * Transactional email through Brevo. Every email is optional: when Brevo is not configured or
 * fails, the app keeps working (the admin page shows the link to send by hand).
 *
 * Privacy rules: emails go to staff only (never to people seeking help), never include what
 * anyone wrote, and nothing personal is logged.
 */

export type MailLanguage = 'en' | 'rw';
export type MailResult = { sent: true } | { sent: false; reason: 'not_configured' | 'no_email' | 'provider_error' | 'network_error' };

interface SendMailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  tag: string;
}

const TIMEOUT_MS = 10_000;
const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

export function mailConfigured(): boolean {
  return Boolean(env.BREVO_API_KEY && env.BREVO_SENDER_EMAIL);
}

/** The public website. Links in emails must point there, not at the API (which has no pages). */
export function siteBase(): string {
  return (env.PUBLIC_SITE_URL || env.CLIENT_URL.split(',')[0]).trim().replace(/\/$/, '');
}

/**
 * True when email links would open the API server instead of the website, e.g. on Render when
 * neither PUBLIC_SITE_URL nor CLIENT_URL is set and CLIENT_URL falls back to RENDER_EXTERNAL_URL.
 */
export function siteLooksLikeApi(apiUrl = process.env.RENDER_EXTERNAL_URL): boolean {
  if (!apiUrl) return false;
  try {
    return new URL(siteBase()).host === new URL(apiUrl).host;
  } catch {
    return false;
  }
}

export function siteUrl(path: string, language: MailLanguage = 'en'): string {
  const base = siteBase();
  return `${base}${language === 'rw' ? '/rw' : ''}${path.startsWith('/') ? path : `/${path}`}`;
}

/** The link a counsellor opens to join or reset. The secret sits after "#", so it never reaches server logs. */
export function staffLinkUrl(token: string, language: MailLanguage): string {
  return `${siteUrl('/staff/join', language)}#${token}`;
}

/** Reads a stored (encrypted) staff email; null when missing or unreadable. */
export function decryptEmail(value: unknown): string | null {
  if (!value) return null;
  try {
    const email = decrypt(value as Parameters<typeof decrypt>[0]);
    return email && email.includes('@') ? email : null;
  } catch {
    return null;
  }
}

/** Counsellors who speak Kinyarwanda get Kinyarwanda emails, matching the link the admin page shows. */
export function preferredLanguage(languages: readonly string[] | null | undefined): MailLanguage {
  return languages?.includes('rw') ? 'rw' : 'en';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Names come from people; keep them to one short line so they cannot reshape a subject or body. */
function cleanName(value: string | null | undefined, fallback: string): string {
  const name = (value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 60);
  return name || fallback;
}

function logoUrl(): string {
  return env.BREVO_LOGO_URL || siteUrl('/logo-idea.png');
}

const COPY = {
  en: {
    tagline: 'A little light for the mind',
    copyLink: 'If the button does not work, copy this link into your browser:',
    signature: 'The Urumuri team',
    privacy: 'For privacy, Urumuri emails never include what anyone wrote.'
  },
  rw: {
    tagline: 'Urumuri ruto ku mutima',
    copyLink: 'Niba buto idakora, koporora uyu murongo uwushyire muri mushakisha:',
    signature: 'Itsinda rya Urumuri',
    privacy: 'Kubw’ibanga, imeyili za Urumuri ntizigera zishyiramo ibyo umuntu yanditse.'
  }
} as const;

interface EmailContent {
  language: MailLanguage;
  /** Shown as the inbox preview line. */
  preheader: string;
  title: string;
  /** Paragraphs of plain text; escaped for HTML. Use **word** for bold. */
  paragraphs: string[];
  action?: { label: string; url: string };
  /** Small print under the button, e.g. when the link expires. */
  note?: string;
  footer: string;
  /** Optional coloured banner above the title, for urgent notices. */
  banner?: string;
}

function richText(value: string): string {
  return escapeHtml(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function renderHtml(content: EmailContent): string {
  const copy = COPY[content.language];
  const paragraphs = content.paragraphs
    .map((paragraph) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.7;color:#243b53;">${richText(paragraph)}</p>`)
    .join('');
  const action = content.action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 18px;"><tr><td style="border-radius:8px;background:#1f5fa8;">
         <a href="${escapeHtml(content.action.url)}" style="display:inline-block;padding:13px 24px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(content.action.label)}</a>
       </td></tr></table>
       <p style="margin:0 0 6px;font-size:12px;line-height:1.6;color:#627d98;">${escapeHtml(copy.copyLink)}</p>
       <p style="margin:0;font-size:12px;line-height:1.6;word-break:break-all;"><a href="${escapeHtml(content.action.url)}" style="color:#1f5fa8;">${escapeHtml(content.action.url)}</a></p>`
    : '';
  const note = content.note
    ? `<p style="margin:18px 0 0;padding:10px 12px;background:#f0f5fb;border-radius:8px;font-size:13px;line-height:1.6;color:#334e68;">${richText(content.note)}</p>`
    : '';
  const banner = content.banner
    ? `<tr><td style="padding:16px 0 0;"><p style="margin:0;padding:10px 12px;background:#fff1f2;border:1px solid #fecdd3;border-radius:8px;font-size:13px;font-weight:700;color:#9f1239;">${escapeHtml(content.banner)}</p></td></tr>`
    : '';

  return `<!doctype html>
<html lang="${content.language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(content.title)}</title>
</head>
<body style="margin:0;padding:0;background:#f5f8fc;font-family:Arial,Helvetica,sans-serif;color:#102a43;-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(content.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f8fc;padding:20px 10px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #d9e6f2;border-radius:12px;">
        <tr><td style="padding:22px 24px 16px;border-bottom:1px solid #e3ecf5;">
          <img src="${escapeHtml(logoUrl())}" alt="Urumuri" width="88" style="display:block;width:88px;max-width:88px;height:auto;border:0;outline:none;text-decoration:none;">
        </td></tr>
        <tr><td style="padding:0 24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${banner}
            <tr><td style="padding:22px 0 0;">
              <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#1f5fa8;">${escapeHtml(copy.tagline)}</p>
              <h1 style="margin:0;font-size:22px;line-height:1.3;color:#102a43;">${escapeHtml(content.title)}</h1>
            </td></tr>
            <tr><td style="padding:18px 0 22px;">${paragraphs}${action}${note}</td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:18px 24px 22px;border-top:1px solid #e3ecf5;background:#fafcfe;border-radius:0 0 12px 12px;">
          <p style="margin:0 0 6px;font-size:12px;line-height:1.6;color:#627d98;">${richText(content.footer)}</p>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#627d98;">${escapeHtml(copy.privacy)}</p>
          <p style="margin:12px 0 0;font-size:12px;font-weight:700;letter-spacing:0.06em;color:#486581;">${escapeHtml(copy.signature.toUpperCase())}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function renderText(content: EmailContent): string {
  const copy = COPY[content.language];
  const strip = (value: string) => value.replace(/\*\*(.+?)\*\*/g, '$1');
  const lines = [`Urumuri - ${copy.tagline}`, ''];
  if (content.banner) lines.push(`! ${content.banner}`, '');
  lines.push(content.title, '');
  for (const paragraph of content.paragraphs) lines.push(strip(paragraph), '');
  if (content.action) lines.push(`${content.action.label}:`, content.action.url, '');
  if (content.note) lines.push(strip(content.note), '');
  lines.push('--', strip(content.footer), copy.privacy, copy.signature);
  return lines.join('\n');
}

async function postToBrevo(input: SendMailInput): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(BREVO_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'api-key': env.BREVO_API_KEY as string
      },
      body: JSON.stringify({
        sender: { email: env.BREVO_SENDER_EMAIL, name: env.BREVO_SENDER_NAME },
        to: [{ email: input.to }],
        ...(env.BREVO_REPLY_TO ? { replyTo: { email: env.BREVO_REPLY_TO } } : {}),
        subject: input.subject,
        htmlContent: input.html,
        textContent: input.text,
        tags: [input.tag]
      }),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

async function sendMail(input: SendMailInput): Promise<MailResult> {
  if (!mailConfigured()) return { sent: false, reason: 'not_configured' };

  // One retry for a network hiccup or a temporary Brevo problem (rate limit or 5xx).
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const response = await postToBrevo(input);
      if (response.ok) return { sent: true };
      const retryable = response.status === 429 || response.status >= 500;
      // Never log the response body or the recipient; they may contain personal data.
      console.error(`Brevo email "${input.tag}" failed (status ${response.status}, attempt ${attempt})`);
      if (!retryable || attempt === 2) return { sent: false, reason: 'provider_error' };
    } catch (error) {
      const name = error instanceof Error ? error.name : 'error';
      console.error(`Brevo email "${input.tag}" failed (${name}, attempt ${attempt})`);
      if (attempt === 2) return { sent: false, reason: 'network_error' };
    }
    await new Promise((resolve) => setTimeout(resolve, 600));
  }
  return { sent: false, reason: 'network_error' };
}

function send(to: string, tag: string, subject: string, content: EmailContent): Promise<MailResult> {
  return sendMail({ to, tag, subject, html: renderHtml(content), text: renderText(content) });
}

/**
 * For notifications nobody is waiting on (new request, approval): send after the response so a
 * slow email provider never delays the person asking for help. Never throws.
 */
export function sendInBackground(task: () => Promise<unknown>): void {
  setImmediate(() => {
    task().catch((error) => {
      console.error(`Background email failed (${error instanceof Error ? error.name : 'error'})`);
    });
  });
}

// ---------------------------------------------------------------------------------------------
// Emails
// ---------------------------------------------------------------------------------------------

export function sendCounsellorInviteEmail(input: {
  to: string;
  displayName: string;
  link: string;
  expiresInDays: number;
  language: MailLanguage;
}): Promise<MailResult> {
  const rw = input.language === 'rw';
  const name = cleanName(input.displayName, rw ? 'muvandimwe' : 'there');
  const days = input.expiresInDays;
  return send(
    input.to,
    'counsellor-invite',
    rw ? 'Watumiwe kuba umujyanama kuri Urumuri' : 'You are invited to counsel on Urumuri',
    rw
      ? {
          language: 'rw',
          preheader: 'Fungura umurongo ushyireho konti yawe. Umara iminsi ' + days + '.',
          title: 'Ubutumire bwo kuba umujyanama',
          paragraphs: [
            `Muraho ${name},`,
            'Watumiwe kwinjira kuri **Urumuri** nk’umujyanama. Urumuri rufasha urubyiruko mu Rwanda kubona ubufasha ku buzima bwo mu mutwe mu ibanga.',
            'Kanda kuri buto iri hasi ushyireho ijambo ry’ibanga, umutwe w’akazi kawe n’indimi ukoresha. Ukoresha imeyili iyi butumire bwoherejweho.',
            'Nyuma yo kwiyandikisha, umuyobozi azemeza umwirondoro wawe mbere y’uko abantu bakubona.'
          ],
          action: { label: 'Shyiraho konti yanjye', url: input.link },
          note: `Uyu murongo ukoreshwa **rimwe gusa** kandi urangira mu **minsi ${days}**.`,
          footer: 'Niba utari witeze ubu butumire, wirengagize iyi meyili. Nta konti izafungurwa udakoresheje umurongo.'
        }
      : {
          language: 'en',
          preheader: `Set up your counsellor account. The link works for ${days} days.`,
          title: 'Counsellor invitation',
          paragraphs: [
            `Hello ${name},`,
            'You have been invited to join **Urumuri** as a counsellor. Urumuri helps young people in Rwanda reach mental health support privately.',
            'Use the button below to choose a password and add your title and the languages you counsel in. Sign up with the email address this invitation was sent to.',
            'After you join, the administrator approves your profile before people can see it.'
          ],
          action: { label: 'Set up my account', url: input.link },
          note: `This link can be used **once** and expires in **${days} days**.`,
          footer: 'If you were not expecting this invitation, you can ignore this email. No account is created unless the link is used.'
        }
  );
}

export function sendStaffPasswordResetEmail(input: {
  to: string;
  displayName: string;
  link: string;
  expiresInHours: number;
  language: MailLanguage;
}): Promise<MailResult> {
  const rw = input.language === 'rw';
  const name = cleanName(input.displayName, rw ? 'muvandimwe' : 'there');
  const hours = input.expiresInHours;
  return send(
    input.to,
    'staff-password-reset',
    rw ? 'Hindura ijambo ry’ibanga rya Urumuri' : 'Choose a new Urumuri password',
    rw
      ? {
          language: 'rw',
          preheader: `Umurongo wo guhindura ijambo ry’ibanga. Umara amasaha ${hours}.`,
          title: 'Hindura ijambo ry’ibanga',
          paragraphs: [
            `Muraho ${name},`,
            'Umuyobozi wa Urumuri yagukoreye umurongo wo guhitamo ijambo ry’ibanga rishya.',
            'Kanda kuri buto iri hasi, wandike imeyili usanzwe winjiriraho, maze uhitemo ijambo ry’ibanga rishya.'
          ],
          action: { label: 'Hitamo ijambo ry’ibanga rishya', url: input.link },
          note: `Uyu murongo ukoreshwa **rimwe gusa** kandi urangira mu **masaha ${hours}**. Ijambo ry’ibanga rya kera rirakomeza gukora kugeza urihinduye.`,
          footer: 'Niba utabisabye, menyesha umuyobozi wa Urumuri.'
        }
      : {
          language: 'en',
          preheader: `A link to choose a new password. It works for ${hours} hours.`,
          title: 'Choose a new password',
          paragraphs: [
            `Hello ${name},`,
            'The Urumuri administrator created a link for you to choose a new password.',
            'Use the button below, enter the email address you sign in with, and choose your new password.'
          ],
          action: { label: 'Choose a new password', url: input.link },
          note: `This link can be used **once** and expires in **${hours} hours**. Your old password keeps working until you change it.`,
          footer: 'If you did not ask for this, please tell the Urumuri administrator.'
        }
  );
}

export function sendCounsellorApprovedEmail(input: {
  to: string;
  displayName: string;
  language: MailLanguage;
}): Promise<MailResult> {
  const rw = input.language === 'rw';
  const name = cleanName(input.displayName, rw ? 'muvandimwe' : 'there');
  const dashboard = siteUrl('/dashboard', input.language);
  return send(
    input.to,
    'counsellor-approved',
    rw ? 'Umwirondoro wawe kuri Urumuri wemejwe' : 'Your Urumuri profile is approved',
    rw
      ? {
          language: 'rw',
          preheader: 'Abantu bashobora noneho kukwandikira.',
          title: 'Umwirondoro wawe wemejwe',
          paragraphs: [
            `Muraho ${name},`,
            'Umuyobozi yemeje umwirondoro wawe. Abantu bashaka ubufasha bashobora noneho kukubona no kukwandikira.',
            'Tuzakoherereza imeyili igihe ubusabe bushya bukugezeho. Ubusabe bwose ubusanga ku rubuga rwawe rw’akazi.'
          ],
          action: { label: 'Fungura urubuga rwanjye', url: dashboard },
          footer: 'Ushobora guhagarika kwakira ubusabe bushya igihe icyo ari cyo cyose ku rubuga rwawe.'
        }
      : {
          language: 'en',
          preheader: 'People can now find you and write to you.',
          title: 'Your profile is approved',
          paragraphs: [
            `Hello ${name},`,
            'The administrator approved your profile. People looking for support can now find you and write to you.',
            'We will email you when a new request arrives. You will find every request on your dashboard.'
          ],
          action: { label: 'Open my dashboard', url: dashboard },
          footer: 'You can stop taking new requests at any time from your dashboard.'
        }
  );
}

export function sendNewCounsellorJoinedEmail(input: {
  to: string;
  counsellorName: string;
  language: MailLanguage;
}): Promise<MailResult> {
  const rw = input.language === 'rw';
  const counsellor = cleanName(input.counsellorName, rw ? 'Umujyanama mushya' : 'A new counsellor');
  const admin = siteUrl('/admin', input.language);
  return send(
    input.to,
    'admin-counsellor-joined',
    rw ? `${counsellor} ategereje kwemezwa kuri Urumuri` : `${counsellor} is waiting for approval on Urumuri`,
    rw
      ? {
          language: 'rw',
          preheader: 'Reba umwirondoro we maze umwemeze.',
          title: 'Umujyanama mushya yiyandikishije',
          paragraphs: [
            'Muraho,',
            `**${counsellor}** yakoresheje ubutumire maze ashyiraho konti.`,
            'Abantu ntibazamubona kugeza wemeje umwirondoro we. Reba umutwe w’akazi, indimi n’ibimuranga mbere yo kumwemeza.'
          ],
          action: { label: 'Fungura urupapuro rw’umuyobozi', url: admin },
          footer: 'Wakiriye iyi meyili kuko uri umuyobozi wa Urumuri.'
        }
      : {
          language: 'en',
          preheader: 'Review their profile and approve them.',
          title: 'A new counsellor joined',
          paragraphs: [
            'Hello,',
            `**${counsellor}** used their invitation and set up an account.`,
            'People will not see them until you approve their profile. Check their title, languages and bio before approving.'
          ],
          action: { label: 'Open the admin page', url: admin },
          footer: 'You get this email because you are the Urumuri administrator.'
        }
  );
}

export function sendNewCounselingRequestEmail(input: {
  to: string;
  counselorName: string;
  urgency: 'low' | 'medium' | 'high';
  /** The counsellor's language, not the language the request was written in. */
  language: MailLanguage;
  /** 'request' for a new conversation, 'message' for a new message in an open one. */
  kind?: 'request' | 'message';
}): Promise<MailResult> {
  const rw = input.language === 'rw';
  const name = cleanName(input.counselorName, rw ? 'Mujyanama' : 'Counsellor');
  const urgent = input.urgency === 'high';
  const message = input.kind === 'message';
  const dashboard = siteUrl('/dashboard', input.language);

  const subject = rw
    ? `${urgent ? 'Byihutirwa: ' : ''}${message ? 'Ubutumwa bushya' : 'Ubusabe bushya'} kuri Urumuri`
    : `${urgent ? 'Urgent: ' : ''}${message ? 'New message' : 'New counselling request'} on Urumuri`;

  return send(
    input.to,
    message ? 'counselling-message' : 'counselling-request',
    subject,
    rw
      ? {
          language: 'rw',
          banner: urgent ? 'Byihutirwa: uyu muntu ashobora kuba akeneye ubufasha vuba.' : undefined,
          preheader: message ? 'Umuntu ugufasha yakwandikiye ubundi butumwa.' : 'Umuntu ashaka kuganira nawe.',
          title: message ? 'Ubutumwa bushya' : urgent ? 'Ubusabe bwihutirwa' : 'Ubusabe bushya',
          paragraphs: [
            `Muraho ${name},`,
            message
              ? 'Umuntu muganira yakwandikiye ubutumwa bushya kuri Urumuri.'
              : 'Umuntu yohereje ubusabe bushya bwo kuganira nawe kuri Urumuri.',
            'Injira ku rubuga rwawe kugira ngo ubusome kandi usubize. Kubw’ibanga, ubutumwa ntibushyirwa muri iyi meyili.'
          ],
          action: { label: 'Fungura urubuga rwanjye', url: dashboard },
          note: urgent
            ? 'Niba ubona ko ari mu kaga, mwereke nimero z’ubutabazi ziri ku rubuga, nka **114** cyangwa **112**.'
            : undefined,
          footer: 'Niba utinjiye, uzabanza usabwe kwinjira.'
        }
      : {
          language: 'en',
          banner: urgent ? 'Urgent: this person may need help soon.' : undefined,
          preheader: message ? 'Someone you are supporting sent another message.' : 'Someone would like to talk with you.',
          title: message ? 'New message' : urgent ? 'Urgent counselling request' : 'New counselling request',
          paragraphs: [
            `Hello ${name},`,
            message
              ? 'Someone you are talking with sent you a new message on Urumuri.'
              : 'Someone sent you a new counselling request on Urumuri.',
            'Sign in to your dashboard to read and reply. For privacy, the message is not included in this email.'
          ],
          action: { label: 'Open my dashboard', url: dashboard },
          note: urgent
            ? 'If they seem to be in danger, point them to the crisis numbers in the app, such as **114** or **112**.'
            : undefined,
          footer: 'If you are not signed in, you will be asked to sign in first.'
        }
  );
}
