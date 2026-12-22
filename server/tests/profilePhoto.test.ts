import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { MAX_PHOTO_BYTES, parsePhotoDataUrl, photoUrl, sniffImageType } from '../src/services/profilePhoto.js';

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(64, 1)]);
const dataUrl = (type: string, bytes: Buffer) => `data:${type};base64,${bytes.toString('base64')}`;

describe('profile photos', () => {
  it('recognise JPEG, PNG and WebP by their first bytes', () => {
    expect(sniffImageType(jpeg)).toBe('image/jpeg');
    expect(sniffImageType(png)).toBe('image/png');
    expect(sniffImageType(webp)).toBe('image/webp');
    expect(sniffImageType(Buffer.from('<svg onload="alert(1)">'))).toBeNull();
  });

  it('accept a small picture and keep its real type, whatever the upload claims', () => {
    const result = parsePhotoDataUrl(dataUrl('image/png', jpeg));
    expect('problem' in result).toBe(false);
    if (!('problem' in result)) expect(result.contentType).toBe('image/jpeg');
  });

  it('refuse other files, SVG, HTML pretending to be a picture, and large pictures', () => {
    expect(parsePhotoDataUrl(dataUrl('image/svg+xml', Buffer.from('<svg/>')))).toEqual({ problem: 'not_image' });
    expect(parsePhotoDataUrl(dataUrl('image/jpeg', Buffer.from('<html><script>x</script>')))).toEqual({ problem: 'not_image' });
    expect(parsePhotoDataUrl('https://example.com/me.jpg')).toEqual({ problem: 'not_image' });
    const big = Buffer.concat([jpeg, Buffer.alloc(MAX_PHOTO_BYTES, 1)]);
    expect(parsePhotoDataUrl(dataUrl('image/jpeg', big))).toEqual({ problem: 'too_large' });
  });

  it('give each photo version its own address, and none without a photo', () => {
    const when = new Date('2026-12-22T10:00:00Z');
    expect(photoUrl('abc', when)).toBe(`/api/counseling/counselors/abc/photo?v=${when.getTime()}`);
    expect(photoUrl('abc', null)).toBeNull();
  });
});

describe('counsellor profile routes', () => {
  const app = createApp();
  const routes: Array<[method: 'get' | 'patch' | 'put' | 'delete', path: string]> = [
    ['get', '/api/staff/me/profile'],
    ['patch', '/api/staff/me/profile'],
    ['put', '/api/staff/me/photo'],
    ['delete', '/api/staff/me/photo']
  ];

  it.each(routes)('refuse %s %s without a counsellor session', async (method, path) => {
    const response = await request(app)[method](path).send({});
    expect(response.status).toBe(403);
  });
});
