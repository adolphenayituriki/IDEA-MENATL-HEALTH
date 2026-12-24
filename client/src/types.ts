export type Language = 'en' | 'rw';
export type RiskLevel = 'low' | 'moderate' | 'high' | 'crisis';

export interface AuthUser {
  anonymous: boolean;
  role: 'user' | 'counsellor' | 'admin';
  language?: Language;
  userId: string | null;
  /** How this account comes back on another device: a private key + PIN, or email + password. */
  method?: 'key' | 'email';
  pinEnabled?: boolean;
  /** PIN-protected and not unlocked on this device right now. */
  locked?: boolean;
  /** Only in the response that creates a key: shown once, never stored. */
  privateKey?: string;
}

export interface ChatSession {
  id: string;
  language: Language;
  title: string;
  lastRiskLevel?: RiskLevel;
  escalated?: boolean;
  updatedAt?: string;
}

export interface RiskInfo {
  level: RiskLevel;
  score?: number;
  signals?: string[];
  crisisDetected?: boolean;
  recommendedActions?: string[];
  /** Why the check gave this level, built from what it actually found. */
  explanation?: RiskExplanation;
  /** The server moved the request to urgent because of this message. */
  urgencyRaised?: boolean;
}

export interface RiskExplanation {
  basis: 'phrases' | 'model' | 'none';
  phrases: string[];
  modelConfidence: number | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  language: Language;
  risk?: RiskInfo;
  createdAt?: string;
  provider?: 'local' | 'openai' | 'gemini';
  suggestions?: string[];
  safetyNotice?: string | null;
  /** The person's answer to "Did this reply help?" (assistant messages only). */
  helpful?: boolean | null;
}

export interface CrisisContact {
  id: string;
  name: string;
  phone: string;
  description: { en: string; rw: string };
  category: string;
  sourceUrl: string;
  verifiedAt?: string;
  priority?: number;
}

export interface JournalPrompt {
  id: string;
  prompt: string;
}

export interface JournalEntry {
  id: string;
  promptId: string;
  prompt: string;
  content: string;
  mood?: number | null;
  tags: string[];
  risk?: RiskInfo;
  createdAt?: string;
}

export interface MoodEntry {
  id?: string;
  date: string;
  score: number;
  energy?: number;
  note?: string;
  factors?: MoodFactor[];
  createdAt?: string;
}

export type MoodFactor = 'school' | 'family' | 'friends' | 'sleep' | 'health' | 'money' | 'work' | 'love';

export interface MoodSummary {
  days: number;
  average: number | null;
  count: number;
  streak: number;
  distribution: Array<{ score: number; count: number }>;
  entries: Array<{ date: string; score: number; energy?: number }>;
}

export interface Community {
  id: string;
  slug: string;
  name: { en: string; rw: string };
  description: { en: string; rw: string };
  rules: Array<{ en: string; rw: string }>;
  displayColor: string;
  postCount: number;
  lastPostAt?: string | null;
  /** Set when this person joined the group: their name there, the pin, posts since their last visit. */
  membership?: { alias: string; pinned: boolean; newCount: number } | null;
}

/** This person in one group. Not joined yet: no name, the first post or Join gives one. */
export interface GroupMe {
  joined: boolean;
  alias: string | null;
  pinned: boolean;
  lastVisitAt: string | null;
  /** Never saved: the name changes after this many minutes without using the app. */
  temporary?: boolean;
  idleMinutes?: number | null;
}

export type ReportReason = 'unsafe_advice' | 'harassment' | 'personal_info' | 'spam' | 'other';

export interface CommunityPost {
  id: string;
  alias: string;
  content: string;
  reactions: number;
  reactedByMe: boolean;
  replyToId: string | null;
  /** Set when the author changed it after posting. */
  editedAt?: string | null;
  pinned: boolean;
  isMine: boolean;
  createdAt?: string;
  /** Only present on your own posts (or for moderators). */
  status?: 'published' | 'pending' | 'removed';
  /** A peer (anonymous nickname), or a counsellor / the Nzigira team shown by name. */
  authorRole?: 'member' | 'counsellor' | 'team';
  /** A counsellor's reply only you can see while your post waits for review. */
  onlyYou?: boolean;
  /** Why the safety check hid this post (your own posts, and moderators). */
  hiddenReason?: string | null;
  /** Moderators only. */
  risk?: RiskInfo;
  reports?: number;
  hiddenBy?: 'rules' | 'ai' | null;
  privateReply?: boolean;
}

export interface StaffProfile {
  id: string;
  displayName: string;
  title: string;
  bio: { en: string; rw: string };
  languages: Language[];
  specialties: string[];
  verified: boolean;
  acceptingRequests: boolean;
  responseTimeHours: number;
  /** Address of the profile photo, or null when there is none. */
  photoUrl?: string | null;
}

export interface StaffMember {
  userId: string;
  role: 'counsellor' | 'admin';
  emailHint: string;
  disabled: boolean;
  createdAt: string;
  lastSeenAt: string | null;
  openRequests: number;
  profile: StaffProfile | null;
}

export interface StaffInvite {
  id: string;
  displayName: string;
  emailHint: string;
  languages: Language[];
  /** The language the invitation email was written in. */
  emailLanguage?: Language;
  expiresAt: string;
  createdAt: string;
}

/** Topics used to suggest a counsellor (same list as the server's counsellorMatch). */
export type MatchTopic =
  | 'stress'
  | 'anxiety'
  | 'depression'
  | 'trauma'
  | 'grief'
  | 'family'
  | 'relationships'
  | 'school'
  | 'work'
  | 'addiction'
  | 'abuse'
  | 'sleep'
  | 'selfesteem';

export type CrisisCategory = 'emergency' | 'health' | 'counselling' | 'child' | 'gbv';

/** A crisis contact as the admin manages it, hidden ones included. */
export interface AdminCrisisContact {
  id: string;
  name: string;
  phone: string;
  description: { en: string; rw: string };
  category: CrisisCategory;
  sourceUrl: string;
  verifiedAt: string;
  priority: number;
  active: boolean;
  updatedAt?: string;
}

export type CrisisContactInput = Omit<AdminCrisisContact, 'id' | 'updatedAt'>;

/** A peer group as the admin manages it, hidden ones included. */
export interface AdminCommunity extends Community {
  isActive: boolean;
  /** Every post, including ones waiting for review or removed. */
  totalPosts: number;
  createdAt?: string;
}

export type CommunityInput = Pick<AdminCommunity, 'name' | 'description' | 'rules' | 'displayColor' | 'isActive'>;

export interface StaffLink {
  kind: 'join' | 'reset';
  /** The language the admin chose for the invitation; null for password links. */
  language?: Language | null;
  displayName: string;
  emailHint: string;
  languages: Language[];
  expiresAt: string;
}

export interface Counselor {
  id: string;
  displayName: string;
  title: string;
  bio: string;
  languages: Language[];
  specialties: string[];
  responseTimeHours: number;
  /** Address of the profile photo, or null when there is none. */
  photoUrl?: string | null;
}

export interface CounselingRequest {
  id: string;
  language: Language;
  urgency: 'low' | 'medium' | 'high';
  message: string;
  status: 'pending' | 'accepted' | 'declined' | 'completed';
  risk: RiskInfo;
  response: string | null;
  thread: CounselingThreadMessage[];
  awaitingReplyFrom: 'user' | 'counsellor' | null;
  counselorId: string | null;
  /** Desk only: the counsellor's view of the AI's risk level. */
  riskReview?: { aiLevel: RiskLevel; level: RiskLevel; reviewedAt: string } | null;
  createdAt?: string;
  lastActivityAt?: string;
}

export interface CounselingThreadMessage {
  id: string;
  author: 'user' | 'counsellor';
  text: string;
  createdAt?: string;
}

export interface Consent {
  _id?: string;
  ownerId?: string;
  version: string;
  acceptedAt: string;
  analyticsOptIn: boolean;
  learningOptIn?: boolean;
  emergencyUnderstanding: boolean;
}

export interface ModerationQueue {
  posts: Array<{
    id: string;
    alias: string;
    content: string;
    risk: RiskInfo;
    reports: number;
    createdAt?: string;
    community: { en: string; rw: string };
    communitySlug?: string | null;
    status?: 'pending' | 'removed';
    hiddenBy?: 'rules' | 'ai' | null;
    hiddenReason?: string | null;
  }>;
  safetyEvents: SafetyEvent[];
}

export type ReviewDecision = 'confirm' | 'correct' | 'dismiss';
export type ReviewAction = 'none' | 'contacted_user' | 'referred' | 'monitoring';

export interface SafetyEvent {
  _id: string;
  type: string;
  level: RiskLevel;
  source: string;
  createdAt?: string;
  details: {
    score: number | null;
    signals: string[];
    modelVersion: string | null;
    language: Language | null;
    reason: string | null;
  };
  review: {
    status: 'open' | 'confirmed' | 'corrected' | 'dismissed';
    reviewerLevel?: RiskLevel | null;
    action?: ReviewAction | null;
    note?: string | null;
  };
}

export interface ClassMetrics {
  precision: number;
  recall: number;
  f1: number;
  support: number;
}

interface TaskReport<L extends string> {
  n: number;
  accuracy: number;
  perClass: Record<L, ClassMetrics>;
  macro: { precision: number; recall: number; f1: number };
}

export interface TaskReports {
  fourLevel: TaskReport<RiskLevel>;
  distressIndicator: TaskReport<'no_indicator' | 'indicator'>;
  crisisIndicator: TaskReport<'other' | 'crisis'>;
}

export interface LiveReviewSummary {
  reviewed: number;
  confirmed: number;
  corrected: number;
  dismissed: number;
  exactAgreement: number | null;
  flagPrecision: number | null;
}

export interface ModelQuality {
  deployedModelVersion: string;
  offline: null | {
    generatedAt: string;
    method: string;
    dataset: { n: number; byLanguage: Record<string, number>; sources: string[] };
    pipeline: { overall: TaskReports; byLanguage: Partial<Record<Language, TaskReports>> };
    modelOnly: { overall: TaskReports; byLanguage: Partial<Record<Language, TaskReports>> };
    notes: string[];
  };
  live: LiveReviewSummary & { open: number; byLanguage: Partial<Record<Language, LiveReviewSummary>> };
}

export interface FeedbackSummary {
  version: string;
  overall: { n: number; susMean: number | null; susMedian: number | null; susAboveAverage: number | null };
  byLanguage: Record<Language, { n: number; susMean: number | null }>;
}

export type CareerInterest =
  | 'helping_people'
  | 'technology'
  | 'creative'
  | 'business'
  | 'science_health'
  | 'hands_on'
  | 'agriculture'
  | 'teaching'
  | 'hospitality';

export type EducationLevel = 'secondary' | 'tvet' | 'university' | 'graduate' | 'not_in_school';

export interface CareerGuidance {
  pathways: Array<{ id: CareerInterest; title: string; careers: string[]; routes: string[]; firstStep: string }>;
  nextSteps: string[];
  reflection: string | null;
  wellbeingNote: string | null;
  disclaimer: string;
  provider: 'local' | 'openai' | 'gemini';
}

export type FeedbackFeature = 'companion' | 'journal' | 'mood' | 'community' | 'counselling' | 'crisis' | 'career';

export interface FeedbackPayload {
  language: Language;
  sus: number[];
  acceptability: {
    useful: number;
    languageComfort: number;
    feltSafe: number;
    trustPrivacy: number;
    wouldRecommend: number;
  };
  featuresUsed: FeedbackFeature[];
  comment?: string;
}

export interface Metrics {
  publishedPosts: number;
  pendingPosts: number;
  highRiskEvents: number;
  crisisEvents: number;
  pendingCounselingRequests: number;
  completedCounselingRequests: number;
  userMessages: number;
  journalEntries: number;
  moodEntries: number;
  openSafetyReviews: number;
  feedbackResponses: number;
  averageSusScore: number | null;
}

type LevelCounts = Record<RiskLevel, number>;

/** GET /api/admin/reports: numbers only, never anyone's words. */
export interface AdminReports {
  generatedAt: string;
  days: number;
  since: string;
  usage: {
    activePeople: number;
    newConversations: number;
    chatMessages: number;
    counsellingRequests: number;
    moodCheckIns: number;
    journalEntries: number;
    activity: Array<{
      date: string;
      activePeople: number;
      chatMessages: number;
      counsellingRequests: number;
      moodCheckIns: number;
      elevatedMessages: number;
    }>;
    previous: { activePeople: number; chatMessages: number; counsellingRequests: number; moodCheckIns: number };
  };
  platform: {
    verifiedCounsellors: number;
    acceptingCounsellors: number;
    activeGroups: number;
    postsInPeriod: number;
    postsWaitingReview: number;
  };
  wellbeing: {
    moodCounts: Record<'1' | '2' | '3' | '4' | '5', number>;
    moodAverage: number | null;
    sus: { responses: number; responsesInPeriod: number; average: number | null; median: number | null };
  };
  counselling: {
    byStatus: Record<'pending' | 'accepted' | 'declined' | 'completed', number>;
    byUrgency: Record<'low' | 'medium' | 'high', number>;
    byLanguage: Record<Language, number>;
    byRisk: LevelCounts;
    topics: Array<{ topic: string; count: number }>;
    waitingForReplyNow: number;
    replied: number;
    medianFirstReplyHours: number | null;
    repliedWithin24h: number;
  };
  safety: { chatRisk: LevelCounts; safetyEvents: LevelCounts };
  ai: {
    deployedModelVersion: string;
    counsellorReview: {
      reviewed: number;
      agreed: number;
      aiTooLow: number;
      aiTooHigh: number;
      agreementRate: number | null;
      tooLowRate: number | null;
      matrix: Record<RiskLevel, LevelCounts>;
      agreementByLanguage: Record<Language, number | null>;
    };
    replyFeedback: { yes: number; no: number; byLanguage: Record<Language, { yes: number; no: number }> };
    offlineEvaluation: {
      generatedAt: string | null;
      method: string | null;
      examples: number | null;
      byLanguage: Record<Language, number> | null;
      accuracy: number | null;
      macroF1: number | null;
      crisisRecall: number | null;
      highRecall: number | null;
      byLabel?: LevelCounts | null;
      perClass?: Record<RiskLevel, { precision: number | null; recall: number | null; f1: number | null; support: number | null }>;
      /** Rows: the true level; columns: what the system said. */
      confusion?: Record<RiskLevel, LevelCounts>;
      accuracyByLanguage?: Record<Language, number | null>;
      modelOnlyAccuracy?: number | null;
      distressAccuracy?: number | null;
      crisisIndicator?: { precision: number | null; recall: number | null; f1: number | null } | null;
    } | null;
  };
  learning: {
    consentGiven: number;
    learningOptIn: number;
    analyticsOptIn: number;
    samples: number;
    bySource: Record<'chat' | 'counselling', number>;
    byLanguage: Record<Language, number>;
    labelled: number;
    labelledByLevel: LevelCounts;
    withReplyRating: number;
  };
}