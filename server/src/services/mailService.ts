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

/**
 * The link a counsellor opens to join or reset. The secret is part of the path, not after "#":
 * email click tracking (Brevo) can drop the "#..." part, which left the page with no link to
 * open. The join page removes the secret from the address bar as soon as it has read it.
 */
export function staffLinkUrl(token: string, language: MailLanguage): string {
  return siteUrl(`/staff/join/${encodeURIComponent(token)}`, language);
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
  return env.BREVO_LOGO_URL || siteUrl('/logo-nzigira-email.png');
}

const COPY = {
  en: {
    tagline: 'A trusted place for your wellbeing',
    copyLink: 'If the button does not work, copy this link into your browser:',
    signature: 'The Nzigira Wellness TrustPoint team',
    privacy: 'For privacy, Nzigira emails never include what anyone wrote.'
  },
  rw: {
    tagline: 'Ahantu hizewe ho kwita ku buzima bwawe',
    copyLink: 'Niba buto idakora, koporora uyu murongo uwushyire muri mushakisha:',
    signature: 'Itsinda rya Nzigira Wellness TrustPoint',
    privacy: 'Kubw’ibanga, imeyili za Nzigira ntizigera zishyiramo ibyo umuntu yanditse.'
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
  /** Key facts in a box above the text, e.g. which email to use and when the link expires. */
  details?: Array<{ label: string; value: string }>;
  /** Numbered steps shown after the paragraphs. Use **word** for bold. */
  steps?: string[];
  /** Small print under the button, e.g. when the link expires. */
  note?: string;
  footer: string;
  /** Optional coloured banner above the title, for urgent notices. */
  banner?: string;
}

function richText(value: string): string {
  return escapeHtml(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

// Brand colours (as on the website): navy, blue, gold and green.
const C = {
  page: '#eef3f8',
  navy: '#162d42',
  ink: '#102a43',
  text: '#243b53',
  muted: '#52667a',
  blue: '#066e9d',
  blueSoft: '#eaf4fa',
  line: '#d9e6f2',
  gold: '#ffc15b',
  green: '#b9e8a5'
} as const;

function renderHtml(content: EmailContent): string {
  const copy = COPY[content.language];
  const site = siteBase();
  const paragraphs = content.paragraphs
    .map((paragraph) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.65;color:${C.text};">${richText(paragraph)}</p>`)
    .join('');
  const details = content.details?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;background:${C.blueSoft};border-left:4px solid ${C.blue};border-radius:8px;">
         ${content.details
           .map(
             (row, index) => `<tr><td style="padding:${index === 0 ? '14px' : '7px'} 16px ${index === content.details!.length - 1 ? '14px' : '7px'};">
               <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;color:${C.muted};">${escapeHtml(row.label)}</p>
               <p style="margin:3px 0 0;font-size:16px;font-weight:700;line-height:1.4;color:${C.ink};word-break:break-word;">${escapeHtml(row.value)}</p>
             </td></tr>`
           )
           .join('')}
       </table>`
    : '';
  const steps = content.steps?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:2px 0 4px;">
         ${content.steps
           .map(
             (step, index) => `<tr>
               <td width="40" valign="top" style="padding:0 0 14px;">
                 <table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="28" height="28" align="center" valign="middle" bgcolor="${C.blue}" style="width:28px;height:28px;border-radius:14px;background:${C.blue};color:#ffffff;font-size:14px;font-weight:700;line-height:28px;text-align:center;">${index + 1}</td></tr></table>
               </td>
               <td valign="top" style="padding:4px 0 14px;font-size:16px;line-height:1.6;color:${C.text};">${richText(step)}</td>
             </tr>`
           )
           .join('')}
       </table>`
    : '';
  // A "bulletproof" button: the whole coloured block is the link, so it works in every email
  // app, is easy to tap on a phone and still shows when images are blocked.
  const action = content.action
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 20px;"><tr>
         <td align="center" bgcolor="${C.blue}" style="border-radius:10px;background:${C.blue};">
           <a href="${escapeHtml(content.action.url)}" target="_blank" style="display:block;padding:17px 24px;font-size:17px;font-weight:700;line-height:1.3;color:#ffffff;text-align:center;text-decoration:none;border-radius:10px;">${escapeHtml(content.action.label)}&nbsp;&rarr;</a>
         </td></tr></table>
       <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7fafc;border:1px dashed #b8cbdd;border-radius:8px;"><tr><td style="padding:12px 14px;">
         <p style="margin:0 0 6px;font-size:13px;line-height:1.5;color:${C.muted};">${escapeHtml(copy.copyLink)}</p>
         <p style="margin:0;font-size:13px;line-height:1.5;word-break:break-all;"><a href="${escapeHtml(content.action.url)}" target="_blank" style="color:${C.blue};text-decoration:underline;">${escapeHtml(content.action.url)}</a></p>
       </td></tr></table>`
    : '';
  const note = content.note
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0;background:#fff8ed;border-left:4px solid #e6a33f;border-radius:8px;"><tr><td style="padding:12px 14px;font-size:14px;line-height:1.6;color:#5c3a10;">${richText(content.note)}</td></tr></table>`
    : '';
  const banner = content.banner
    ? `<tr><td style="padding:0 28px;"><p style="margin:22px 0 0;padding:12px 14px;background:#fff1f2;border:1px solid #fecdd3;border-radius:8px;font-size:14px;font-weight:700;line-height:1.5;color:#9f1239;">${escapeHtml(content.banner)}</p></td></tr>`
    : '';

  return `<!doctype html>
<html lang="${content.language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(content.title)}</title>
<style>
  @media (max-width: 480px) {
    .px { padding-left: 20px !important; padding-right: 20px !important; }
    .h1 { font-size: 22px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.page};font-family:Arial,Helvetica,sans-serif;color:${C.ink};-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(content.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.page}" style="background:${C.page};">
    <tr><td align="center" style="padding:24px 10px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 2px 10px rgba(16,42,67,0.08);">
        <tr><td style="font-size:0;line-height:0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td width="50%" height="6" bgcolor="#078acb" style="height:6px;background:#078acb;"></td>
            <td width="25%" height="6" bgcolor="${C.gold}" style="height:6px;background:${C.gold};"></td>
            <td width="25%" height="6" bgcolor="${C.green}" style="height:6px;background:${C.green};"></td>
          </tr></table>
        </td></tr>
        <tr><td class="px" style="padding:20px 28px 18px;">
          <a href="${escapeHtml(site)}" target="_blank" style="text-decoration:none;color:${C.navy};font-size:18px;font-weight:700;">
            <img src="${escapeHtml(logoUrl())}" alt="Nzigira Wellness TrustPoint" width="160" style="display:block;width:160px;max-width:160px;height:auto;border:0;outline:none;text-decoration:none;color:${C.navy};font-size:18px;font-weight:700;">
          </a>
        </td></tr>
        <tr><td class="px" bgcolor="${C.navy}" style="padding:26px 28px 28px;background:${C.navy};">
          <p style="margin:0 0 10px;font-size:12px;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:${C.gold};">${escapeHtml(copy.tagline)}</p>
          <h1 class="h1" style="margin:0;font-size:25px;line-height:1.3;font-weight:700;color:#ffffff;">${escapeHtml(content.title)}</h1>
          <p style="margin:10px 0 0;font-size:15px;line-height:1.55;color:#d1e9f7;">${escapeHtml(content.preheader)}</p>
        </td></tr>
        ${banner}
        <tr><td class="px" style="padding:26px 28px 28px;">${details}${paragraphs}${steps}${action}${note}</td></tr>
        <tr><td class="px" bgcolor="#f7fafc" style="padding:20px 28px 24px;background:#f7fafc;border-top:1px solid ${C.line};">
          <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:${C.muted};">${richText(content.footer)}</p>
          <p style="margin:0;font-size:13px;line-height:1.6;color:${C.muted};">&#128274;&nbsp;${escapeHtml(copy.privacy)}</p>
          <p style="margin:14px 0 0;font-size:12px;font-weight:700;letter-spacing:0.07em;color:${C.navy};">${escapeHtml(copy.signature.toUpperCase())}</p>
        </td></tr>
      </table>
      <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:${C.muted};"><a href="${escapeHtml(site)}" target="_blank" style="color:${C.muted};text-decoration:underline;">${escapeHtml(site.replace(/^https?:\/\//, ''))}</a></p>
    </td></tr>
  </table>
</body>
</html>`;
}
function renderText(content: EmailContent): string {
  const copy = COPY[content.language];
  const strip = (value: string) => value.replace(/\*\*(.+?)\*\*/g, '$1');
  const lines = [`Nzigira Wellness TrustPoint - ${copy.tagline}`, ''];
  if (content.banner) lines.push(`! ${content.banner}`, '');
  lines.push(content.title, '');
  if (content.details?.length) {
    for (const row of content.details) lines.push(`${row.label}: ${row.value}`);
    lines.push('');
  }
  for (const paragraph of content.paragraphs) lines.push(strip(paragraph), '');
  if (content.steps?.length) {
    content.steps.forEach((step, index) => lines.push(`${index + 1}. ${strip(step)}`));
    lines.push('');
  }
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

// Normally sends through Brevo; previewStaffEmails swaps it for a moment to capture the emails.
let transport: (input: SendMailInput) => Promise<MailResult> = sendMail;

function send(to: string, tag: string, subject: string, content: EmailContent): Promise<MailResult> {
  return transport({ to, tag, subject, html: renderHtml(content), text: renderText(content) });
}

const RW_MONTHS = ['Mutarama', 'Gashyantare', 'Werurwe', 'Mata', 'Gicurasi', 'Kamena', 'Nyakanga', 'Kanama', 'Nzeri', 'Ukwakira', 'Ugushyingo', 'Ukuboza'];

/**
 * "29 December 2026" / "29 Ukuboza 2026", in Rwanda's time zone. Kinyarwanda is written by
 * hand because built-in date formats put the year first ("2026 Ukuboza 29").
 */
export function formatMailDate(date: Date, language: MailLanguage): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Africa/Kigali' })
      .formatToParts(date)
      .map((part) => [part.type, part.value])
  );
  if (language === 'rw') return `${Number(parts.day)} ${RW_MONTHS[Number(parts.month) - 1]} ${parts.year}`;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Kigali' });
}

/** "English and Kinyarwanda" / "Icyongereza n’Ikinyarwanda". */
function joinLanguages(codes: readonly string[], language: MailLanguage): string {
  const names = codes.map((code) => LANGUAGE_NAMES[language][code] ?? code);
  if (names.length < 2) return names.join('');
  const last = names[names.length - 1];
  const rest = names.slice(0, -1).join(', ');
  // Kinyarwanda "na" becomes "n’" before a vowel; both language names start with "I".
  if (language === 'rw') return /^[aeiou]/i.test(last) ? `${rest} n’${last}` : `${rest} na ${last}`;
  return `${rest} and ${last}`;
}

export interface EmailPreview {
  name: string;
  subject: string;
  html: string;
  text: string;
}

/** Every staff email with sample data, in both languages, rendered without sending anything. */
export function previewStaffEmails(): EmailPreview[] {
  const previews: EmailPreview[] = [];
  const previous = transport;
  let current = '';
  transport = async (input) => {
    previews.push({ name: current, subject: input.subject, html: input.html, text: input.text });
    return { sent: true };
  };
  try {
    for (const language of ['en', 'rw'] as const) {
      const link = staffLinkUrl('sample-token-not-real', language);
      const named = (name: string) => (current = `${name}-${language}`);
      named('counsellor-invite');
      void sendCounsellorInviteEmail({ to: 'counsellor@example.org', displayName: 'Aline Uwase', link, expiresInDays: 7, languages: ['en', 'rw'], language });
      named('staff-password-reset');
      void sendStaffPasswordResetEmail({ to: 'counsellor@example.org', displayName: 'Aline Uwase', link, expiresInHours: 24, language });
      named('counsellor-approved');
      void sendCounsellorApprovedEmail({ to: 'counsellor@example.org', displayName: 'Aline Uwase', language });
      named('admin-counsellor-joined');
      void sendNewCounsellorJoinedEmail({ to: 'admin@example.org', counsellorName: 'Aline Uwase', language });
      named('counselling-request-urgent');
      void sendNewCounselingRequestEmail({ to: 'counsellor@example.org', counselorName: 'Aline Uwase', urgency: 'high', language });
    }
  } finally {
    transport = previous;
  }
  return previews;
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

const LANGUAGE_NAMES: Record<MailLanguage, Record<string, string>> = {
  en: { en: 'English', rw: 'Kinyarwanda' },
  rw: { en: 'Icyongereza', rw: 'Ikinyarwanda' }
};

export function sendCounsellorInviteEmail(input: {
  to: string;
  displayName: string;
  link: string;
  expiresInDays: number;
  /** The languages the admin chose for this counsellor. */
  languages?: readonly string[];
  language: MailLanguage;
}): Promise<MailResult> {
  const rw = input.language === 'rw';
  const name = cleanName(input.displayName, rw ? 'muvandimwe' : 'there');
  const days = input.expiresInDays;
  const expires = formatMailDate(new Date(Date.now() + days * 24 * 60 * 60_000), input.language);
  const languages = joinLanguages(input.languages ?? [], input.language);
  return send(
    input.to,
    'counsellor-invite',
    // The name first makes the subject personal in a crowded inbox; without one, a plain subject.
    cleanName(input.displayName, '')
      ? rw
        ? `${name}, watumiwe kuba umujyanama kuri Nzigira`
        : `${name}, you are invited to counsel on Nzigira`
      : rw
        ? 'Watumiwe kuba umujyanama kuri Nzigira'
        : 'You are invited to counsel on Nzigira',
    rw
      ? {
          language: 'rw',
          preheader: `Shyiraho konti yawe y’umujyanama mbere ya ${expires}.`,
          title: 'Watumiwe kuba umujyanama',
          details: [
            { label: 'Iyandikishe ukoresheje iyi meyili', value: input.to },
            ...(languages ? [{ label: 'Indimi uzakoresha', value: languages }] : []),
            { label: 'Umurongo urangira', value: `${expires} (iminsi ${days})` }
          ],
          paragraphs: [
            `Muraho ${name},`,
            '**Nzigira Wellness TrustPoint** ifasha urubyiruko mu Rwanda kubona ubufasha ku buzima bwo mu mutwe mu ibanga. Umuyobozi yagutumiye kwinjira nk’umujyanama.',
            'Kwiyandikisha bimara iminota nka 3:'
          ],
          steps: [
            'Kanda kuri buto **Shyiraho konti yanjye** iri hasi.',
            'Andika imeyili yanditse haruguru, maze uhitemo **ijambo ry’ibanga** (nibura inyuguti 6).',
            'Ongeraho umutwe w’akazi kawe, indimi n’amagambo make akuranga.',
            'Umuyobozi yemeza umwirondoro wawe. Tuzakoherereza imeyili abantu nibatangira kukubona.'
          ],
          action: { label: 'Shyiraho konti yanjye', url: input.link },
          note: `Uyu murongo ni uwawe wenyine: ukoreshwa **rimwe gusa** kandi urangira ku itariki **${expires}**. Niba warangiye, saba umuyobozi ubutumire bushya.`,
          footer: 'Niba utari witeze ubu butumire, wirengagize iyi meyili. Nta konti izafungurwa udakoresheje umurongo.'
        }
      : {
          language: 'en',
          preheader: `Set up your counsellor account before ${expires}.`,
          title: 'You are invited to counsel on Nzigira Wellness TrustPoint',
          details: [
            { label: 'Sign up with this email', value: input.to },
            ...(languages ? [{ label: 'Languages you will counsel in', value: languages }] : []),
            { label: 'Link expires', value: `${expires} (${days} days)` }
          ],
          paragraphs: [
            `Hello ${name},`,
            '**Nzigira Wellness TrustPoint** helps young people in Rwanda reach mental health support privately. The administrator has invited you to join as a counsellor.',
            'Setting up takes about 3 minutes:'
          ],
          steps: [
            'Press **Set up my account** below.',
            'Enter the email address shown above and choose a **password** (at least 6 characters).',
            'Add your professional title, your languages and a short bio.',
            'The administrator approves your profile. We will email you when people can find you.'
          ],
          action: { label: 'Set up my account', url: input.link },
          note: `This link is only for you: it works **once** and expires on **${expires}**. If it has expired, ask the administrator for a new invitation.`,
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
    rw ? 'Hindura ijambo ry’ibanga rya Nzigira' : 'Choose a new Nzigira password',
    rw
      ? {
          language: 'rw',
          preheader: `Umurongo wo guhindura ijambo ry’ibanga. Umara amasaha ${hours}.`,
          title: 'Hindura ijambo ry’ibanga',
          paragraphs: [
            `Muraho ${name},`,
            'Umuyobozi wa Nzigira yagukoreye umurongo wo guhitamo ijambo ry’ibanga rishya.',
            'Kanda kuri buto iri hasi, wandike imeyili usanzwe winjiriraho, maze uhitemo ijambo ry’ibanga rishya.'
          ],
          action: { label: 'Hitamo ijambo ry’ibanga rishya', url: input.link },
          note: `Uyu murongo ukoreshwa **rimwe gusa** kandi urangira mu **masaha ${hours}**. Ijambo ry’ibanga rya kera rirakomeza gukora kugeza urihinduye.`,
          footer: 'Niba utabisabye, menyesha umuyobozi wa Nzigira.'
        }
      : {
          language: 'en',
          preheader: `A link to choose a new password. It works for ${hours} hours.`,
          title: 'Choose a new password',
          paragraphs: [
            `Hello ${name},`,
            'The Nzigira administrator created a link for you to choose a new password.',
            'Use the button below, enter the email address you sign in with, and choose your new password.'
          ],
          action: { label: 'Choose a new password', url: input.link },
          note: `This link can be used **once** and expires in **${hours} hours**. Your old password keeps working until you change it.`,
          footer: 'If you did not ask for this, please tell the Nzigira administrator.'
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
    rw ? 'Umwirondoro wawe kuri Nzigira wemejwe' : 'Your Nzigira profile is approved',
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
  // Straight to the counsellors list, where the approval is.
  const admin = siteUrl('/admin?tab=counsellors', input.language);
  return send(
    input.to,
    'admin-counsellor-joined',
    rw ? `${counsellor} ategereje kwemezwa kuri Nzigira` : `${counsellor} is waiting for approval on Nzigira`,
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
          footer: 'Wakiriye iyi meyili kuko uri umuyobozi wa Nzigira.'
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
          footer: 'You get this email because you are the Nzigira administrator.'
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
    ? `${urgent ? 'Byihutirwa: ' : ''}${message ? 'Ubutumwa bushya' : 'Ubusabe bushya'} kuri Nzigira`
    : `${urgent ? 'Urgent: ' : ''}${message ? 'New message' : 'New counselling request'} on Nzigira`;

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
              ? 'Umuntu muganira yakwandikiye ubutumwa bushya kuri Nzigira.'
              : 'Umuntu yohereje ubusabe bushya bwo kuganira nawe kuri Nzigira.',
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
              ? 'Someone you are talking with sent you a new message on Nzigira.'
              : 'Someone sent you a new counselling request on Nzigira.',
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
