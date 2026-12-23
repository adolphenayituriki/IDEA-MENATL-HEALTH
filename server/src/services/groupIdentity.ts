import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { GroupMember } from '../models/GroupMember.js';

/**
 * On a session that was never saved (no account, no private key), a group name lasts while the
 * person keeps using the app on that device. After this long without using it, the next visit
 * gets a new name, so a borrowed or shared phone does not carry someone's story to the next person.
 * A saved account keeps its names.
 */
export const TEMP_NAME_IDLE_MINUTES = 35;

// Activity is written at most this often per person, to keep requests light.
const NOTE_EVERY_MS = 60_000;
const lastNoted = new Map<string, number>();

/** True when a membership on an unsaved session has been idle too long to keep its name. */
export function isIdleTooLong(activeAt: Date | null | undefined, now = Date.now()): boolean {
  if (!activeAt) return false;
  return now - new Date(activeAt).getTime() > TEMP_NAME_IDLE_MINUTES * 60_000;
}

/**
 * Runs on every API request of an unsaved session: first drops names that went idle too long,
 * then marks the person active. Saved accounts and staff are left alone.
 */
export async function trackTemporaryNames(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const ownerId = req.anonId;
  // No database (tests, start-up): nothing to track.
  if (!ownerId || req.userId || mongoose.connection.readyState !== 1) return next();
  const now = Date.now();
  const noted = lastNoted.get(ownerId);
  if (noted && now - noted < NOTE_EVERY_MS) return next();
  lastNoted.set(ownerId, now);
  if (lastNoted.size > 50_000) lastNoted.clear();
  try {
    const cutoff = new Date(now - TEMP_NAME_IDLE_MINUTES * 60_000);
    await GroupMember.deleteMany({ ownerId, activeAt: { $lt: cutoff } });
    await GroupMember.updateMany({ ownerId }, { $set: { activeAt: new Date(now) } });
  } catch {
    // Never block the app because of this.
  }
  next();
}
