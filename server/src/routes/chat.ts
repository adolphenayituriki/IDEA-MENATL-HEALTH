import { Router } from 'express';
import { z } from 'zod';
import { ChatSession } from '../models/ChatSession.js';
import { Message } from '../models/Message.js';
import { SafetyEvent } from '../models/SafetyEvent.js';
import { CrisisContact } from '../models/CrisisContact.js';
import { assessRisk, RiskLevel } from '../services/riskService.js';
import { generateCompanionReply } from '../services/companionService.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { validateBody, languageSchema } from '../middleware/validation.js';
import { decrypt, encrypt } from '../utils/crypto.js';
import { donateSample, rateDonatedReply } from '../services/learningService.js';

export const chatRouter = Router();

const sessionSchema = z.object({
  language: languageSchema.default('en')
});

const messageSchema = z.object({
  text: z.string().trim().min(1).max(4000),
  language: languageSchema.optional()
});

function serializeMessage(message: any) {
  return {
    id: String(message._id),
    role: message.role,
    text: decrypt(message.ciphertext),
    language: message.language,
    risk: message.risk || { level: 'low', score: 0, signals: [] },
    createdAt: message.createdAt,
    // Kept on reload too, so quick replies and safety notes do not disappear.
    suggestions: message.meta?.suggestions ?? [],
    safetyNotice: message.meta?.safetyNotice ?? null,
    helpful: typeof message.meta?.helpful === 'boolean' ? message.meta.helpful : null
  };
}

const TITLE_LENGTH = 48;

/** A readable title from the first message: first line, cut at a word boundary. */
export function titleFromMessage(text: string): string {
  const firstLine = text.trim().split(/\r?\n/)[0].replace(/\s+/g, ' ');
  if (firstLine.length <= TITLE_LENGTH) return firstLine;
  const cut = firstLine.slice(0, TITLE_LENGTH);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 20 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:!?-]+$/, '')}…`;
}

function sessionTitle(session: { title?: string | null; titleCiphertext?: unknown }) {
  return session.titleCiphertext ? decrypt(session.titleCiphertext as never) : session.title || 'New conversation';
}

async function getOwnedSession(sessionId: string, ownerId: string) {
  const session = await ChatSession.findOne({ _id: sessionId, ownerId });
  if (!session) throw new ApiError(404, 'Conversation not found', 'not_found');
  return session;
}

chatRouter.post(
  '/sessions',
  validateBody(sessionSchema),
  asyncHandler(async (req, res) => {
    const session = await ChatSession.create({
      ownerId: req.ownerId,
      language: req.body.language,
      title: req.body.language === 'rw' ? 'Ibiganiro bishya' : 'New conversation'
    });
    res.status(201).json({ id: session.id, language: session.language, title: session.title, createdAt: session.createdAt });
  })
);

chatRouter.get(
  '/sessions',
  asyncHandler(async (req, res) => {
    const sessions = await ChatSession.find({ ownerId: req.ownerId, archivedAt: null })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    // Conversations started before titles existed get one from their first message, once.
    // timestamps: false keeps their place in the list (updatedAt is not touched).
    await Promise.all(
      sessions
        .filter((session) => !session.titleCiphertext)
        .map(async (session) => {
          const first = await Message.findOne({ sessionId: session._id, ownerId: req.ownerId, role: 'user' })
            .sort({ createdAt: 1 })
            .lean();
          if (!first) return;
          const titleCiphertext = encrypt(titleFromMessage(decrypt(first.ciphertext as never)));
          await ChatSession.updateOne({ _id: session._id }, { $set: { titleCiphertext } }, { timestamps: false });
          session.titleCiphertext = titleCiphertext;
        })
    );

    res.json(
      sessions.map((session) => ({
        id: String(session._id),
        language: session.language,
        title: sessionTitle(session),
        lastRiskLevel: session.lastRiskLevel,
        escalated: session.escalated,
        updatedAt: session.updatedAt
      }))
    );
  })
);

chatRouter.get(
  '/sessions/:id/messages',
  asyncHandler(async (req, res) => {
    await getOwnedSession(req.params.id, req.ownerId);
    const messages = await Message.find({ sessionId: req.params.id, ownerId: req.ownerId })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();
    res.json(messages.map(serializeMessage));
  })
);

chatRouter.post(
  '/sessions/:id/messages',
  validateBody(messageSchema),
  asyncHandler(async (req, res) => {
    const session = await getOwnedSession(req.params.id, req.ownerId);
    const language = (req.body.language || session.language) as 'en' | 'rw';

    const priorMessages = await Message.find({ sessionId: session._id, ownerId: req.ownerId })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();
    priorMessages.reverse();
    const recentLevels = priorMessages
      .filter((message) => message.role === 'user')
      .map((message) => (message.risk?.level || 'low') as RiskLevel);
    const assessment = assessRisk(req.body.text, undefined, { recentLevels });

    const userMessage = await Message.create({
      sessionId: session._id,
      ownerId: req.ownerId,
      role: 'user',
      ciphertext: encrypt(req.body.text),
      language,
      risk: {
        level: assessment.level,
        score: assessment.score,
        signals: assessment.signals,
        modelVersion: assessment.modelVersion
      }
    });

    const history = priorMessages
      .map((message) => ({
        role: message.role === 'assistant' ? ('assistant' as const) : ('user' as const),
        text: decrypt(message.ciphertext as never)
      }));

    const reply = await generateCompanionReply({
      text: req.body.text,
      language,
      assessment,
      history
    });

    const assistantMessage = await Message.create({
      sessionId: session._id,
      ownerId: req.ownerId,
      role: 'assistant',
      ciphertext: encrypt(reply.text),
      language,
      risk: {
        level: assessment.level,
        score: assessment.score,
        signals: assessment.signals,
        modelVersion: assessment.modelVersion
      },
      meta: {
        replyTo: String(userMessage._id),
        provider: reply.provider,
        suggestions: reply.suggestions,
        safetyNotice: reply.safetyNotice
      }
    });

    // Only if the person switched on "Help Urumuri learn"; de-identified, see learningService.
    await donateSample({
      ownerId: req.ownerId,
      text: req.body.text,
      language,
      source: 'chat',
      conversationId: String(session._id),
      itemId: String(userMessage._id),
      risk: assessment
    });

    session.lastRiskLevel = assessment.level;
    if (assessment.level === 'high' || assessment.level === 'crisis') session.escalated = true;
    if (!session.titleCiphertext) session.titleCiphertext = encrypt(titleFromMessage(req.body.text));
    await session.save();

    if (assessment.level === 'high' || assessment.level === 'crisis') {
      await SafetyEvent.create({
        ownerId: req.ownerId,
        type: 'risk_detected',
        level: assessment.level,
        source: 'chat',
        details: {
          sessionId: session.id,
          score: assessment.score,
          signals: assessment.signals,
          modelVersion: assessment.modelVersion,
          language
        }
      });
    }

    let contacts: unknown[] = [];
    if (assessment.level === 'crisis' || assessment.level === 'high') {
      contacts = await CrisisContact.find({ active: true }).sort({ priority: 1 }).lean();
    }

    res.status(201).json({
      userMessage: serializeMessage(userMessage),
      reply: {
        ...serializeMessage(assistantMessage),
        provider: reply.provider,
        suggestions: reply.suggestions,
        safetyNotice: reply.safetyNotice
      },
      risk: {
        level: assessment.level,
        score: assessment.score,
        crisisDetected: assessment.crisisDetected,
        recommendedActions: assessment.recommendedActions
      },
      crisisContacts: contacts,
      sessionTitle: sessionTitle(session)
    });
  })
);

const replyFeedbackSchema = z.object({ helpful: z.boolean().nullable() });

/**
 * "Did this reply help?" on one of the companion's replies. Kept on the person's own message;
 * reports only ever count these. Tapping the same answer again clears it (helpful: null).
 */
chatRouter.patch(
  '/messages/:id/feedback',
  validateBody(replyFeedbackSchema),
  asyncHandler(async (req, res) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new ApiError(404, 'Message not found', 'not_found');
    const message = await Message.findOne({ _id: req.params.id, ownerId: req.ownerId, role: 'assistant' });
    if (!message) throw new ApiError(404, 'Message not found', 'not_found');
    message.set('meta', { ...(message.meta || {}), helpful: req.body.helpful });
    await message.save();
    const replyTo = (message.meta as { replyTo?: string } | undefined)?.replyTo;
    if (replyTo) await rateDonatedReply(replyTo, req.body.helpful);
    res.json({ id: String(message._id), helpful: req.body.helpful });
  })
);

chatRouter.delete(
  '/sessions/:id',
  asyncHandler(async (req, res) => {
    const session = await getOwnedSession(req.params.id, req.ownerId);
    await Message.deleteMany({ sessionId: session._id, ownerId: req.ownerId });
    await session.deleteOne();
    res.json({ ok: true });
  })
);

export function isHighRisk(level: RiskLevel): boolean {
  return level === 'high' || level === 'crisis';
}
