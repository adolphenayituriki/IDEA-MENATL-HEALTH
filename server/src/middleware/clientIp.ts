import type { Request } from 'express';

/**
 * The address that actually connected to the edge. Cloudflare (in front of Render) writes
 * CF-Connecting-IP itself and replaces any value a caller sends, so unlike X-Forwarded-For it
 * cannot be forged. Through Vercel this is a Vercel server, so it is only used for a generous
 * second limit; the per-visitor limit uses req.ip (see TRUST_PROXY).
 * Without Cloudflare (local development) it falls back to req.ip.
 */
export function connectingIp(req: Pick<Request, 'headers' | 'ip'>): string {
  const header = req.headers['cf-connecting-ip'];
  const value = Array.isArray(header) ? header[0] : header;
  return value?.trim() || req.ip || 'unknown';
}
