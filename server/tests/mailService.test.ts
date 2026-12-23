import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({
  CLIENT_URL: 'https://urumuri.example, http://localhost:5173',
  BREVO_API_KEY: 'test-key' as string | undefined,
  BREVO_SENDER_EMAIL: 'hello@urumuri.example' as string | undefined,
  BREVO_SENDER_NAME: 'Nzigira Wellness TrustPoint',
  BREVO_REPLY_TO: undefined as string | undefined,
  BREVO_LOGO_URL: undefined as string | undefined
}));
vi.mock('../src/config/env.js', () => ({ env: mockEnv }));
vi.mock('../src/utils/crypto.js', () => ({
  decrypt: (value: unknown) => {
    if (value === 'broken') throw new Error('bad ciphertext');
    return String(value);
  }
}));

const mail = await import('../src/services/mailService.js');

type BrevoBody = { to: Array<{ email: string }>; subject: string; htmlContent: string; textContent: string; tags: string[] };
const fetchMock = vi.fn();
const lastBody = (): BrevoBody => JSON.parse(fetchMock.mock.calls.at(-1)![1].body);

beforeEach(() => {
  mockEnv.BREVO_API_KEY = 'test-key';
  mockEnv.BREVO_SENDER_EMAIL = 'hello@urumuri.example';
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response('{}', { status: 201 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('links', () => {
  it('points at the public site, with /rw for Kinyarwanda and the secret after #', () => {
    expect(mail.siteUrl('/dashboard')).toBe('https://urumuri.example/dashboard');
    expect(mail.siteUrl('/dashboard', 'rw')).toBe('https://urumuri.example/rw/dashboard');
    expect(mail.staffLinkUrl('abc123', 'rw')).toBe('https://urumuri.example/rw/staff/join#abc123');
  });

  it('prefers Kinyarwanda when the counsellor speaks it', () => {
    expect(mail.preferredLanguage(['en', 'rw'])).toBe('rw');
    expect(mail.preferredLanguage(['en'])).toBe('en');
    expect(mail.preferredLanguage(undefined)).toBe('en');
  });

  it('reads stored emails and ignores missing or broken ones', () => {
    expect(mail.decryptEmail('aline@example.com')).toBe('aline@example.com');
    expect(mail.decryptEmail(undefined)).toBeNull();
    expect(mail.decryptEmail('broken')).toBeNull();
    expect(mail.decryptEmail('not-an-email')).toBeNull();
  });
});

describe('sending', () => {
  it('does nothing when Brevo is not configured', async () => {
    mockEnv.BREVO_API_KEY = undefined;
    const result = await mail.sendCounsellorInviteEmail({ to: 'a@b.co', displayName: 'Aline', link: 'https://x', expiresInDays: 7, language: 'en' });
    expect(result).toEqual({ sent: false, reason: 'not_configured' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends an invite in English with the link, expiry and both HTML and text', async () => {
    const link = 'https://urumuri.example/staff/join#tok';
    const result = await mail.sendCounsellorInviteEmail({ to: 'aline@example.com', displayName: 'Aline K.', link, expiresInDays: 7, language: 'en' });
    expect(result).toEqual({ sent: true });
    const body = lastBody();
    expect(fetchMock.mock.calls[0][1].headers['api-key']).toBe('test-key');
    expect(body.to).toEqual([{ email: 'aline@example.com' }]);
    expect(body.tags).toEqual(['counsellor-invite']);
    expect(body.htmlContent).toContain(`href="${link}"`);
    expect(body.htmlContent).toContain('lang="en"');
    expect(body.textContent).toContain(link);
    expect(body.textContent).toContain('7 days');
  });

  it('sends the invite in Kinyarwanda when asked', async () => {
    await mail.sendCounsellorInviteEmail({ to: 'a@b.co', displayName: 'Aline', link: 'https://x', expiresInDays: 7, language: 'rw' });
    const body = lastBody();
    expect(body.subject).toContain('umujyanama');
    expect(body.htmlContent).toContain('lang="rw"');
  });

  it('makes the invite clear: which email to use, languages, expiry date, steps and a working link', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-22T09:00:00Z'));
    try {
      const link = 'https://urumuri.example/staff/join#tok';
      await mail.sendCounsellorInviteEmail({ to: 'aline@example.com', displayName: 'Aline', link, expiresInDays: 7, languages: ['en', 'rw'], language: 'en' });
      const en = lastBody();
      expect(en.subject).toBe('Aline, you are invited to counsel on Nzigira');
      expect(en.textContent).toContain('Sign up with this email: aline@example.com');
      expect(en.textContent).toContain('Languages you will counsel in: English and Kinyarwanda');
      expect(en.textContent).toContain('Link expires: 29 December 2026 (7 days)');
      expect(en.textContent).toMatch(/1\. Press Set up my account below\.[\s\S]*4\. The administrator approves/);
      expect(en.textContent).toContain('at least 12 characters');
      expect(en.htmlContent.match(new RegExp(`href="${link.replace(/[.#/]/g, '\\$&')}"`, 'g'))).toHaveLength(2);

      await mail.sendCounsellorInviteEmail({ to: 'aline@example.com', displayName: 'Aline', link, expiresInDays: 7, languages: ['en', 'rw'], language: 'rw' });
      const rw = lastBody();
      expect(rw.textContent).toContain('Indimi uzakoresha: Icyongereza n’Ikinyarwanda');
      expect(rw.textContent).toContain('29 Ukuboza 2026');
    } finally {
      vi.useRealTimers();
    }
  });

  it('formats dates in Rwanda time, day first in both languages', () => {
    // 23:30 UTC is already the next day in Kigali (UTC+2).
    const date = new Date('2026-03-31T23:30:00Z');
    expect(mail.formatMailDate(date, 'en')).toBe('1 April 2026');
    expect(mail.formatMailDate(date, 'rw')).toBe('1 Mata 2026');
  });

  it('renders every staff email for preview without sending anything', () => {
    const previews = mail.previewStaffEmails();
    expect(previews.map((preview) => preview.name)).toContain('counsellor-invite-rw');
    expect(previews).toHaveLength(10);
    expect(fetchMock).not.toHaveBeenCalled();
    for (const preview of previews) expect(preview.html).toContain('<!doctype html>');
  });

  it('escapes names so they cannot inject HTML', async () => {
    await mail.sendCounsellorInviteEmail({ to: 'a@b.co', displayName: '<script>x</script>', link: 'https://x', expiresInDays: 7, language: 'en' });
    expect(lastBody().htmlContent).not.toContain('<script>');
    expect(lastBody().htmlContent).toContain('&lt;script&gt;');
  });

  it('marks urgent requests and tells new messages apart from new requests', async () => {
    await mail.sendNewCounselingRequestEmail({ to: 'c@d.co', counselorName: 'Florence', urgency: 'high', language: 'en' });
    expect(lastBody().subject).toBe('Urgent: New counselling request on Nzigira');
    expect(lastBody().htmlContent).toContain('https://urumuri.example/dashboard');

    await mail.sendNewCounselingRequestEmail({ to: 'c@d.co', counselorName: 'Florence', urgency: 'low', language: 'rw', kind: 'message' });
    expect(lastBody().subject).toBe('Ubutumwa bushya kuri Nzigira');
    expect(lastBody().tags).toEqual(['counselling-message']);
    expect(lastBody().htmlContent).toContain('https://urumuri.example/rw/dashboard');
  });

  it('retries once on a temporary Brevo error, but not on a rejected request', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 503 })).mockResolvedValueOnce(new Response('{}', { status: 201 }));
    expect(await mail.sendCounsellorApprovedEmail({ to: 'a@b.co', displayName: 'A', language: 'en' })).toEqual({ sent: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response('', { status: 401 }));
    expect(await mail.sendCounsellorApprovedEmail({ to: 'a@b.co', displayName: 'A', language: 'en' })).toEqual({ sent: false, reason: 'provider_error' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports network failures without throwing or logging the recipient', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const result = await mail.sendNewCounsellorJoinedEmail({ to: 'admin@private.co', counsellorName: 'Aline', language: 'en' });
    expect(result).toEqual({ sent: false, reason: 'network_error' });
    const logged = (console.error as unknown as { mock: { calls: unknown[][] } }).mock.calls.flat().join(' ');
    expect(logged).not.toContain('admin@private.co');
  });
});
