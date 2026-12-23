import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { Consent } from '../models/Consent.js';
import { LearningSample } from '../models/LearningSample.js';
import { encrypt } from '../utils/crypto.js';
import type { RiskLevel } from './riskService.js';

export const LEARNING_RETENTION_DAYS = 730;
const MIN_CHARS = 5;
const MAX_CHARS = 1000;

/**
 * Removes details that could identify someone before a message is kept for learning.
 * Names cannot be found reliably, which is one reason the text is encrypted and never shown.
 */
export function scrubPersonalDetails(text: string): string {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi, '[email]')
    .replace(/(https?:\/\/|www\.)\S+/gi, '[link]')
    .replace(/\+?\d[\d\s().-]{5,}\d/g, (match) => (match.replace(/\D/g, '').length >= 7 ? '[number]' : match))
    .replace(/(^|\s)@\w{2,}/g, '$1[handle]')
    .replace(/\s+/g, ' ')
    .trim();
}

function keyedHash(purpose: string, value: string): string {
  return crypto.createHmac('sha256', env.JWT_SECRET).update(`learning-${purpose}:${value}`).digest('hex');
}

export const donorHash = (ownerId: string) => keyedHash('donor', ownerId);
export const conversationKey = (source: 'chat' | 'counselling', id: string) => keyedHash(source, id);
export const messageKey = (messageId: string) => keyedHash('message', messageId);

/** The person rated the companion's reply to one of their donated messages. */
export async function rateDonatedReply(userMessageId: string, helpful: boolean | null): Promise<void> {
  await LearningSample.updateOne({ itemKey: messageKey(userMessageId) }, { $set: { replyHelpful: helpful } });
}

/** True only if the person's latest consent switched "Help Nzigira learn" on. */
export async function learningAllowed(ownerId: string | undefined): Promise<boolean> {
  if (!ownerId) return false;
  const consent = await Consent.findOne({ ownerId }).sort({ acceptedAt: -1 }).select('learningOptIn').lean();
  return consent?.learningOptIn === true;
}

interface Donation {
  ownerId: string;
  text: string;
  language: 'en' | 'rw';
  source: 'chat' | 'counselling';
  conversationId: string;
  /** The message's own id, when its reply can be rated later. */
  itemId?: string;
  risk: { level: RiskLevel; score?: number; modelVersion?: string | null };
}

/**
 * Keeps a de-identified copy of a message, if and only if the person opted in. Never throws and
 * never logs the text: learning must not get in the way of someone asking for help.
 * Returns the sample id, or null when nothing was kept.
 */
export async function donateSample(donation: Donation): Promise<string | null> {
  try {
    if (!(await learningAllowed(donation.ownerId))) return null;
    const text = scrubPersonalDetails(donation.text).slice(0, MAX_CHARS);
    if (text.length < MIN_CHARS) return null;
    const sample = await LearningSample.create({
      donorHash: donorHash(donation.ownerId),
      groupKey: conversationKey(donation.source, donation.conversationId),
      itemKey: donation.itemId ? messageKey(donation.itemId) : null,
      source: donation.source,
      language: donation.language,
      ciphertext: encrypt(text),
      modelRisk: {
        level: donation.risk.level,
        score: donation.risk.score ?? 0,
        modelVersion: donation.risk.modelVersion ?? null
      },
      expiresAt: new Date(Date.now() + LEARNING_RETENTION_DAYS * 86_400_000)
    });
    return String(sample._id);
  } catch {
    return null;
  }
}

/** Deletes everything this person donated (withdrawing consent, or deleting their data). */
export async function withdrawLearning(ownerId: string): Promise<number> {
  const result = await LearningSample.deleteMany({ donorHash: donorHash(ownerId) });
  return result.deletedCount ?? 0;
}

/** When an anonymous session signs in, its donations follow it, so withdrawing still finds them. */
export async function moveDonations(fromOwnerId: string, toOwnerId: string): Promise<void> {
  await LearningSample.updateMany({ donorHash: donorHash(fromOwnerId) }, { $set: { donorHash: donorHash(toOwnerId) } });
}

/**
 * A counsellor's review of the AI's risk level for a conversation. The label goes on the donated
 * message that set the conversation's level (the earliest one the model rated at that level).
 */
export async function labelConversation(requestId: string, modelLevel: RiskLevel, humanLabel: RiskLevel): Promise<boolean> {
  const sample = await LearningSample.findOneAndUpdate(
    { groupKey: conversationKey('counselling', requestId), 'modelRisk.level': modelLevel },
    { $set: { humanLabel, labelledAt: new Date() } },
    { sort: { createdAt: 1 } }
  );
  return Boolean(sample);
}
