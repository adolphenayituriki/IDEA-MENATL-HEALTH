import { describe, expect, it } from 'vitest';
import { buildReadableExport, type DataExport } from './readableExport';

const sample: DataExport = {
  exportedAt: '2026-12-23T10:00:00.000Z',
  account: { anonymous: true },
  sessions: [{ _id: 's1', title: 'Exams', createdAt: '2026-12-01T08:00:00.000Z' }],
  messages: [
    { sessionId: 's1', role: 'user', text: 'I feel <b>tired</b>\nevery day', createdAt: '2026-12-01T08:01:00.000Z' },
    { sessionId: 's1', role: 'assistant', text: 'That sounds hard.', createdAt: '2026-12-01T08:02:00.000Z' },
    { sessionId: 's1', role: 'system', text: 'hidden prompt', createdAt: '2026-12-01T08:00:30.000Z' }
  ],
  mood: [{ date: '2026-12-02', score: 2, energy: 3, factors: ['school', 'sleep'], note: 'Bad night' }],
  posts: [{ groupName: { en: 'Grief and loss', rw: 'Agahinda' }, alias: 'Calm River', status: 'published', content: 'Hello', createdAt: '2026-12-03T09:00:00.000Z' }],
  consent: [{ analyticsOptIn: false, learningOptIn: true, acceptedAt: '2026-12-01T07:00:00.000Z' }]
};

describe('buildReadableExport', () => {
  it('shows chats, moods and posts in plain words', () => {
    const html = buildReadableExport(sample, 'en');
    expect(html).toContain('<h3>Exams</h3>');
    expect(html).toContain('That sounds hard.');
    expect(html).toContain('Low (2/5)');
    expect(html).toContain('School, Sleep');
    expect(html).toContain('Grief and loss');
    expect(html).not.toContain('hidden prompt');
  });

  it('never lets written text become page code, and keeps line breaks', () => {
    const html = buildReadableExport(sample, 'en');
    expect(html).toContain('I feel &lt;b&gt;tired&lt;/b&gt;<br>every day');
    expect(html).not.toContain('<b>tired</b>');
  });

  it('uses Kinyarwanda labels and group names', () => {
    const html = buildReadableExport(sample, 'rw');
    expect(html).toContain('<html lang="rw">');
    expect(html).toContain('Amakuru yanjye yo kuri Nzigira');
    expect(html).toContain('Agahinda');
    expect(html).toContain('Ishuri, Ibitotsi');
  });

  it('says so when a section is empty', () => {
    const html = buildReadableExport({ account: { anonymous: true } }, 'en');
    expect(html).toContain('Nothing here.');
  });
});
