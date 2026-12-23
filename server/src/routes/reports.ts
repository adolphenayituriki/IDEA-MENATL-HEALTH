import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { ChatSession } from '../models/ChatSession.js';
import { Consent } from '../models/Consent.js';
import { CounselingRequest } from '../models/CounselingRequest.js';
import { LearningSample } from '../models/LearningSample.js';
import { Message } from '../models/Message.js';
import { MoodEntry } from '../models/MoodEntry.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { SafetyEvent } from '../models/SafetyEvent.js';
import { Feedback } from '../models/Feedback.js';
import { Post } from '../models/Post.js';
import { Community } from '../models/Community.js';
import { Counselor } from '../models/Counselor.js';
import { asyncHandler } from '../middleware/errors.js';
import { requireRole } from '../middleware/auth.js';
import { loadRiskModel } from '../services/riskService.js';

/**
 * Admin reports. Numbers only: no message, journal or mood text, no titles, no ids of people.
 * Everything is counted in the database; nothing here decrypts anything.
 */
export const reportsRouter = Router();
reportsRouter.use(requireRole('admin'));

const LEVELS = ['low', 'moderate', 'high', 'crisis'] as const;
type Level = (typeof LEVELS)[number];
const ALLOWED_DAYS = [7, 30, 90];
const DAY_MS = 86_400_000;

const here = path.dirname(fileURLToPath(import.meta.url));

/** Turns [{ _id: key, count }] into { key: count }, with every expected key present. */
function countsBy<K extends string>(rows: Array<{ _id: unknown; count: number }>, keys: readonly K[]): Record<K, number> {
  const result = Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
  for (const row of rows) if (keys.includes(row._id as K)) result[row._id as K] = row.count;
  return result;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((first, second) => first - second);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** How a counsellor's level compares with the AI's: the AI too low is the case that matters most. */
export function agreementSummary(pairs: Array<{ aiLevel: Level; level: Level }>) {
  const rank = (level: Level) => LEVELS.indexOf(level);
  const matrix = Object.fromEntries(LEVELS.map((ai) => [ai, Object.fromEntries(LEVELS.map((human) => [human, 0]))])) as Record<
    Level,
    Record<Level, number>
  >;
  let agreed = 0;
  let aiTooLow = 0;
  let aiTooHigh = 0;
  for (const { aiLevel, level } of pairs) {
    matrix[aiLevel][level] += 1;
    if (aiLevel === level) agreed += 1;
    else if (rank(aiLevel) < rank(level)) aiTooLow += 1;
    else aiTooHigh += 1;
  }
  const share = (count: number) => (pairs.length ? Number((count / pairs.length).toFixed(4)) : null);
  return {
    reviewed: pairs.length,
    agreed,
    aiTooLow,
    aiTooHigh,
    agreementRate: share(agreed),
    tooLowRate: share(aiTooLow),
    matrix
  };
}

function readOfflineEvaluation() {
  try {
    const file = path.resolve(here, '../ml/evaluation-report.json');
    const fallback = path.resolve(process.cwd(), 'src/ml/evaluation-report.json');
    const chosen = fs.existsSync(file) ? file : fs.existsSync(fallback) ? fallback : null;
    if (!chosen) return null;
    const report = JSON.parse(fs.readFileSync(chosen, 'utf8'));
    const fourLevel = report?.pipeline?.overall?.fourLevel;
    const crisisIndicator = report?.pipeline?.overall?.crisisIndicator?.perClass?.crisis;
    const perClass = Object.fromEntries(
      LEVELS.map((level) => {
        const row = fourLevel?.perClass?.[level];
        return [level, { precision: row?.precision ?? null, recall: row?.recall ?? null, f1: row?.f1 ?? null, support: row?.support ?? null }];
      })
    );
    // Rows: the true level; columns: what the system said.
    const confusion = Object.fromEntries(
      LEVELS.map((actual) => [actual, Object.fromEntries(LEVELS.map((predicted) => [predicted, Number(fourLevel?.confusion?.[actual]?.[predicted] ?? 0)]))])
    );
    return {
      generatedAt: report.generatedAt ?? null,
      method: report.method ?? null,
      examples: report?.dataset?.n ?? null,
      byLanguage: report?.dataset?.byLanguage ?? null,
      byLabel: report?.dataset?.byLabel ?? null,
      accuracy: fourLevel?.accuracy ?? null,
      macroF1: fourLevel?.macro?.f1 ?? null,
      crisisRecall: fourLevel?.perClass?.crisis?.recall ?? null,
      highRecall: fourLevel?.perClass?.high?.recall ?? null,
      perClass,
      confusion,
      accuracyByLanguage: {
        en: report?.pipeline?.byLanguage?.en?.fourLevel?.accuracy ?? null,
        rw: report?.pipeline?.byLanguage?.rw?.fourLevel?.accuracy ?? null
      },
      // The full system (model + safety words) against the model alone.
      modelOnlyAccuracy: report?.modelOnly?.overall?.fourLevel?.accuracy ?? null,
      distressAccuracy: report?.pipeline?.overall?.distressIndicator?.accuracy ?? null,
      crisisIndicator: crisisIndicator
        ? { precision: crisisIndicator.precision ?? null, recall: crisisIndicator.recall ?? null, f1: crisisIndicator.f1 ?? null }
        : null
    };
  } catch {
    return null;
  }
}

reportsRouter.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const requested = Number(req.query.days);
    const days = ALLOWED_DAYS.includes(requested) ? requested : 30;
    const since = new Date(Date.now() - days * DAY_MS);
    since.setUTCHours(0, 0, 0, 0);
    const inPeriod = { createdAt: { $gte: since } };
    const perDay = [
      { $match: inPeriod },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }
    ];

    const [
      chatDays,
      requestDays,
      moodDays,
      activePeople,
      newConversations,
      journalEntries,
      chatRisk,
      requestStatus,
      requestUrgency,
      requestLanguage,
      requestRisk,
      requestTopics,
      waitingNow,
      firstReplies,
      reviews,
      safetyEvents,
      helpfulRows,
      learningTotals,
      learningBySource,
      learningByLanguage,
      learningLabelled,
      learningRated,
      latestConsents
    ] = await Promise.all([
      Message.aggregate([{ $match: { role: 'user' } }, ...perDay]),
      CounselingRequest.aggregate(perDay),
      MoodEntry.aggregate(perDay),
      Message.distinct('ownerId', { role: 'user', ...inPeriod }).then((ids) => ids.length),
      ChatSession.countDocuments(inPeriod),
      JournalEntry.countDocuments(inPeriod),
      Message.aggregate([{ $match: { role: 'user', ...inPeriod } }, { $group: { _id: '$risk.level', count: { $sum: 1 } } }]),
      CounselingRequest.aggregate([{ $match: inPeriod }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      CounselingRequest.aggregate([{ $match: inPeriod }, { $group: { _id: '$urgency', count: { $sum: 1 } } }]),
      CounselingRequest.aggregate([{ $match: inPeriod }, { $group: { _id: '$language', count: { $sum: 1 } } }]),
      CounselingRequest.aggregate([{ $match: inPeriod }, { $group: { _id: '$risk.level', count: { $sum: 1 } } }]),
      CounselingRequest.aggregate([
        { $match: inPeriod },
        { $unwind: '$topics' },
        { $group: { _id: '$topics', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 }
      ]),
      CounselingRequest.countDocuments({ status: { $in: ['pending', 'accepted'] }, awaitingReplyFrom: { $ne: 'user' } }),
      // Hours from the request to the counsellor's first message; only the time, not the message.
      CounselingRequest.aggregate([
        { $match: inPeriod },
        {
          $project: {
            createdAt: 1,
            first: {
              $min: {
                $map: {
                  input: { $filter: { input: '$thread', as: 'item', cond: { $eq: ['$$item.author', 'counsellor'] } } },
                  as: 'item',
                  in: '$$item.createdAt'
                }
              }
            }
          }
        },
        { $project: { hours: { $cond: [{ $ifNull: ['$first', false] }, { $divide: [{ $subtract: ['$first', '$createdAt'] }, 3_600_000] }, null] } } }
      ]),
      CounselingRequest.find({ 'riskReview.reviewedAt': { $ne: null } }).select('riskReview language').lean(),
      SafetyEvent.aggregate([{ $match: inPeriod }, { $group: { _id: '$level', count: { $sum: 1 } } }]),
      Message.aggregate([
        { $match: { role: 'assistant', ...inPeriod, 'meta.helpful': { $in: [true, false] } } },
        { $group: { _id: { helpful: '$meta.helpful', language: '$language' }, count: { $sum: 1 } } }
      ]),
      LearningSample.countDocuments(),
      LearningSample.aggregate([{ $group: { _id: '$source', count: { $sum: 1 } } }]),
      LearningSample.aggregate([{ $group: { _id: '$language', count: { $sum: 1 } } }]),
      LearningSample.aggregate([{ $match: { humanLabel: { $ne: null } } }, { $group: { _id: '$humanLabel', count: { $sum: 1 } } }]),
      LearningSample.countDocuments({ replyHelpful: { $ne: null } }),
      // Each person's latest choice counts once.
      Consent.aggregate([
        { $sort: { acceptedAt: -1 } },
        { $group: { _id: '$ownerId', learningOptIn: { $first: '$learningOptIn' }, analyticsOptIn: { $first: '$analyticsOptIn' } } },
        {
          $group: {
            _id: null,
            people: { $sum: 1 },
            learning: { $sum: { $cond: ['$learningOptIn', 1, 0] } },
            analytics: { $sum: { $cond: ['$analyticsOptIn', 1, 0] } }
          }
        }
      ])
    ]);

    // The same length of time just before, so each total can show its change.
    const previousRange = { createdAt: { $gte: new Date(since.getTime() - days * DAY_MS), $lt: since } };
    const dayKey = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } };
    const [
      activeDays,
      elevatedDays,
      previousMessages,
      previousPeople,
      previousRequests,
      previousMood,
      moodScores,
      feedbackAll,
      feedbackInPeriod,
      postsInPeriod,
      postsWaiting,
      activeGroups,
      verifiedCounsellors,
      acceptingCounsellors
    ] = await Promise.all([
      // People per day, counted once each day; no one is named.
      Message.aggregate([
        { $match: { role: 'user', ...inPeriod } },
        { $group: { _id: { day: dayKey, owner: '$ownerId' } } },
        { $group: { _id: '$_id.day', count: { $sum: 1 } } }
      ]),
      Message.aggregate([
        { $match: { role: 'user', 'risk.level': { $in: ['high', 'crisis'] }, ...inPeriod } },
        { $group: { _id: dayKey, count: { $sum: 1 } } }
      ]),
      Message.countDocuments({ role: 'user', ...previousRange }),
      Message.distinct('ownerId', { role: 'user', ...previousRange }).then((ids) => ids.length),
      CounselingRequest.countDocuments(previousRange),
      MoodEntry.countDocuments(previousRange),
      MoodEntry.aggregate([{ $match: inPeriod }, { $group: { _id: '$score', count: { $sum: 1 } } }]),
      Feedback.aggregate([{ $group: { _id: null, responses: { $sum: 1 }, average: { $avg: '$susScore' }, scores: { $push: '$susScore' } } }]),
      Feedback.countDocuments(inPeriod),
      Post.countDocuments(inPeriod),
      Post.countDocuments({ status: 'pending' }),
      Community.countDocuments({ isActive: true }),
      Counselor.countDocuments({ verified: true }),
      Counselor.countDocuments({ verified: true, acceptingRequests: true })
    ]);

    // One row per day, oldest first, with zeros for quiet days.
    const byDay = (rows: Array<{ _id: string; count: number }>) => new Map(rows.map((row) => [row._id, row.count]));
    const chatMap = byDay(chatDays);
    const requestMap = byDay(requestDays);
    const moodMap = byDay(moodDays);
    const peopleMap = byDay(activeDays);
    const elevatedMap = byDay(elevatedDays);
    const activity = Array.from({ length: days }, (_, index) => {
      const date = new Date(since.getTime() + index * DAY_MS).toISOString().slice(0, 10);
      return {
        date,
        activePeople: peopleMap.get(date) ?? 0,
        chatMessages: chatMap.get(date) ?? 0,
        counsellingRequests: requestMap.get(date) ?? 0,
        moodCheckIns: moodMap.get(date) ?? 0,
        elevatedMessages: elevatedMap.get(date) ?? 0
      };
    });

    const moodCounts = countsBy(
      moodScores.map((row) => ({ _id: String(row._id), count: row.count })),
      ['1', '2', '3', '4', '5'] as const
    );
    const moodTotal = Object.values(moodCounts).reduce((sum, count) => sum + count, 0);
    const moodAverage = moodTotal
      ? Number((Object.entries(moodCounts).reduce((sum, [score, count]) => sum + Number(score) * count, 0) / moodTotal).toFixed(2))
      : null;
    const feedback = feedbackAll[0] as { responses: number; average: number; scores: number[] } | undefined;

    const replyHours = firstReplies.map((row) => row.hours).filter((hours): hours is number => typeof hours === 'number' && hours >= 0);
    const medianHours = median(replyHours);

    const pairs = reviews
      .map((request) => request.riskReview)
      .filter((review): review is { aiLevel: Level; level: Level; reviewedAt: Date } =>
        Boolean(review?.aiLevel && review?.level && LEVELS.includes(review.aiLevel as Level) && LEVELS.includes(review.level as Level))
      );
    const reviewsByLanguage = Object.fromEntries(
      (['en', 'rw'] as const).map((language) => [
        language,
        agreementSummary(
          reviews
            .filter((request) => request.language === language)
            .map((request) => request.riskReview)
            .filter((review): review is { aiLevel: Level; level: Level; reviewedAt: Date } => Boolean(review?.aiLevel && review?.level))
        ).agreementRate
      ])
    );

    const helpful = { yes: 0, no: 0, byLanguage: { en: { yes: 0, no: 0 }, rw: { yes: 0, no: 0 } } };
    for (const row of helpfulRows as Array<{ _id: { helpful: boolean; language: 'en' | 'rw' }; count: number }>) {
      const key = row._id.helpful ? 'yes' : 'no';
      helpful[key] += row.count;
      if (row._id.language in helpful.byLanguage) helpful.byLanguage[row._id.language][key] += row.count;
    }

    const consents = latestConsents[0] ?? { people: 0, learning: 0, analytics: 0 };
    const labelled = countsBy(learningLabelled, LEVELS);

    res.json({
      generatedAt: new Date().toISOString(),
      days,
      since: since.toISOString(),
      usage: {
        activePeople,
        newConversations,
        chatMessages: chatDays.reduce((sum, row) => sum + row.count, 0),
        counsellingRequests: requestDays.reduce((sum, row) => sum + row.count, 0),
        moodCheckIns: moodDays.reduce((sum, row) => sum + row.count, 0),
        journalEntries,
        activity,
        previous: {
          activePeople: previousPeople,
          chatMessages: previousMessages,
          counsellingRequests: previousRequests,
          moodCheckIns: previousMood
        }
      },
      platform: {
        verifiedCounsellors,
        acceptingCounsellors,
        activeGroups,
        postsInPeriod,
        postsWaitingReview: postsWaiting
      },
      wellbeing: {
        moodCounts,
        moodAverage,
        // System Usability Scale (0–100); 68 is the usual average.
        sus: {
          responses: feedback?.responses ?? 0,
          responsesInPeriod: feedbackInPeriod,
          average: feedback ? Number(feedback.average.toFixed(1)) : null,
          median: feedback ? median(feedback.scores) : null
        }
      },
      counselling: {
        byStatus: countsBy(requestStatus, ['pending', 'accepted', 'declined', 'completed'] as const),
        byUrgency: countsBy(requestUrgency, ['low', 'medium', 'high'] as const),
        byLanguage: countsBy(requestLanguage, ['en', 'rw'] as const),
        byRisk: countsBy(requestRisk, LEVELS),
        topics: requestTopics.map((row) => ({ topic: String(row._id), count: row.count })),
        waitingForReplyNow: waitingNow,
        replied: replyHours.length,
        medianFirstReplyHours: medianHours === null ? null : Number(medianHours.toFixed(1)),
        repliedWithin24h: replyHours.filter((hours) => hours <= 24).length
      },
      safety: {
        chatRisk: countsBy(chatRisk, LEVELS),
        safetyEvents: countsBy(safetyEvents, LEVELS)
      },
      ai: {
        deployedModelVersion: loadRiskModel()?.version || 'lexicon-v1',
        counsellorReview: { ...agreementSummary(pairs), agreementByLanguage: reviewsByLanguage },
        replyFeedback: helpful,
        offlineEvaluation: readOfflineEvaluation()
      },
      learning: {
        consentGiven: consents.people,
        learningOptIn: consents.learning,
        analyticsOptIn: consents.analytics,
        samples: learningTotals,
        bySource: countsBy(learningBySource, ['chat', 'counselling'] as const),
        byLanguage: countsBy(learningByLanguage, ['en', 'rw'] as const),
        labelled: Object.values(labelled).reduce((sum, count) => sum + count, 0),
        labelledByLevel: labelled,
        withReplyRating: learningRated
      }
    });
  })
);
