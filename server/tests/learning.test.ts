import path from 'node:path';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { conversationKey, donateSample, donorHash, messageKey, scrubPersonalDetails } from '../src/services/learningService.js';
import { agreementSummary, median } from '../src/routes/reports.js';
import { insideRepository } from '../src/ml/exportLearning.js';

describe('de-identifying donated messages', () => {
  it('removes emails, links, phone and ID numbers, and handles', () => {
    const text = 'Call me on +250 788 123 456 or 0788123456, mail jane.doe@gmail.com, see https://x.com/jane or @jane_r. ID 1199880012345678';
    const scrubbed = scrubPersonalDetails(text);
    expect(scrubbed).not.toMatch(/788|gmail|https|@jane|1199880012345678/);
    expect(scrubbed).toContain('[number]');
    expect(scrubbed).toContain('[email]');
    expect(scrubbed).toContain('[link]');
    expect(scrubbed).toContain('[handle]');
  });

  it('keeps ordinary words, ages and short numbers, which carry meaning for the model', () => {
    expect(scrubPersonalDetails('I am 17 and I failed 2 exams in S6.  I feel   lost.')).toBe('I am 17 and I failed 2 exams in S6. I feel lost.');
  });

  it('uses keyed hashes that differ by purpose and cannot be read back', () => {
    expect(donorHash('owner-1')).toMatch(/^[a-f\d]{64}$/);
    expect(donorHash('owner-1')).not.toContain('owner-1');
    expect(donorHash('owner-1')).toBe(donorHash('owner-1'));
    expect(donorHash('abc')).not.toBe(conversationKey('chat', 'abc'));
    expect(conversationKey('chat', 'abc')).not.toBe(conversationKey('counselling', 'abc'));
    expect(messageKey('abc')).not.toBe(donorHash('abc'));
  });

  it('keeps nothing when there is no person (and never throws)', async () => {
    await expect(
      donateSample({ ownerId: '', text: 'hello there', language: 'en', source: 'chat', conversationId: 'x', risk: { level: 'low' } })
    ).resolves.toBeNull();
  });
});

describe('report numbers', () => {
  it('compares the AI with counsellors, counting "AI too low" separately', () => {
    const summary = agreementSummary([
      { aiLevel: 'low', level: 'low' },
      { aiLevel: 'moderate', level: 'high' },
      { aiLevel: 'crisis', level: 'high' },
      { aiLevel: 'high', level: 'high' }
    ]);
    expect(summary).toMatchObject({ reviewed: 4, agreed: 2, aiTooLow: 1, aiTooHigh: 1, agreementRate: 0.5, tooLowRate: 0.25 });
    expect(summary.matrix.moderate.high).toBe(1);
    expect(agreementSummary([]).agreementRate).toBeNull();
  });

  it('finds the median', () => {
    expect(median([])).toBeNull();
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('training export', () => {
  it('refuses folders inside the repository', () => {
    const root = path.resolve('/work/urumuri');
    expect(insideRepository(path.join(root, 'server', 'out'), root)).toBe(true);
    expect(insideRepository(root, root)).toBe(true);
    expect(insideRepository(path.resolve('/work/labelling'), root)).toBe(false);
  });
});

describe('learning and report routes', () => {
  const app = createApp();

  it('keep the admin reports for admins', async () => {
    const response = await request(app).get('/api/admin/reports');
    expect(response.status).toBe(403);
  });

  it('keep the risk review for counsellors', async () => {
    const response = await request(app).patch('/api/counseling/requests/0123456789abcdef01234567/risk-review').send({ level: 'high' });
    expect(response.status).toBe(403);
  });
});
