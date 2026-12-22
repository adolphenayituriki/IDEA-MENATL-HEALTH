import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { slugify } from '../src/routes/adminManage.js';

describe('slugify', () => {
  it('turns an English group name into a web address', () => {
    expect(slugify('Exam stress')).toBe('exam-stress');
    expect(slugify('  Family & Home!  ')).toBe('family-home');
    expect(slugify('Café talk')).toBe('cafe-talk');
  });

  it('never returns an empty or over-long address', () => {
    expect(slugify('!!!')).toBe('group');
    const long = slugify('a very long name '.repeat(10));
    expect(long.length).toBeLessThanOrEqual(48);
    expect(long.endsWith('-')).toBe(false);
  });
});

describe('admin management routes', () => {
  const app = createApp();
  const routes: Array<[method: 'get' | 'post' | 'patch' | 'delete', path: string]> = [
    ['get', '/api/admin/crisis-contacts'],
    ['post', '/api/admin/crisis-contacts'],
    ['patch', '/api/admin/crisis-contacts/507f1f77bcf86cd799439011'],
    ['delete', '/api/admin/crisis-contacts/507f1f77bcf86cd799439011'],
    ['get', '/api/admin/communities'],
    ['post', '/api/admin/communities'],
    ['patch', '/api/admin/communities/507f1f77bcf86cd799439011'],
    ['delete', '/api/admin/communities/507f1f77bcf86cd799439011'],
    ['delete', '/api/admin/staff/some-counsellor']
  ];

  it.each(routes)('refuses %s %s without an administrator session', async (method, path) => {
    const response = await request(app)[method](path).send({});
    expect(response.status).toBe(403);
  });
});
