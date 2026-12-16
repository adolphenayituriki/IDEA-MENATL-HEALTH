import express from 'express';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectingIp } from '../src/middleware/clientIp.js';

// Headers as measured on the live site (Dec 2026) for one visitor (203.0.113.7, a documentation address)
// coming through Vercel: Vercel -> Cloudflare -> Render load balancer -> Render local proxy.
const VIA_VERCEL = {
  'x-forwarded-for': '203.0.113.7,16.28.97.217, 172.71.194.153, 10.31.124.134',
  'cf-connecting-ip': '16.28.97.217'
};
// The same visitor calling the Render address directly: Cloudflare -> load balancer -> local proxy.
const DIRECT = {
  'x-forwarded-for': '203.0.113.7, 172.70.35.167, 10.25.190.63',
  'cf-connecting-ip': '203.0.113.7'
};

describe('client IP behind Vercel and Render', () => {
  let base = '';
  let close: () => void = () => undefined;

  beforeAll(async () => {
    const app = express();
    app.set('trust proxy', 4);
    app.get('/ip', (req, res) => res.json({ ip: req.ip, edge: connectingIp(req) }));
    await new Promise<void>((resolve) => {
      const server = app.listen(0, '127.0.0.1', () => {
        base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        resolve();
      });
      close = () => server.close();
    });
  });
  afterAll(() => close());

  it('TRUST_PROXY=4 finds the real visitor behind Vercel', async () => {
    const result = await (await fetch(`${base}/ip`, { headers: VIA_VERCEL })).json();
    expect(result.ip).toBe('203.0.113.7');
  });

  it('a forged X-Forwarded-For on a direct call cannot hide the caller from the edge limit', async () => {
    const forged = { ...DIRECT, 'x-forwarded-for': `198.51.100.99, ${DIRECT['x-forwarded-for']}` };
    const result = await (await fetch(`${base}/ip`, { headers: forged })).json();
    expect(result.edge).toBe('203.0.113.7');
  });

  it('falls back to req.ip without Cloudflare (local development)', () => {
    expect(connectingIp({ headers: {}, ip: '127.0.0.1' })).toBe('127.0.0.1');
  });
});
