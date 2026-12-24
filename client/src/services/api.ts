import axios from 'axios';
import type {
  AdminCommunity,
  AdminCrisisContact,
  AuthUser,
  CommunityInput,
  CrisisContactInput,
  CareerGuidance,
  CareerInterest,
  ChatMessage,
  ChatSession,
  Community,
  CommunityPost,
  GroupMe,
  AdminReports,
  Consent,
  CounselingRequest,
  Counselor,
  CrisisContact,
  EducationLevel,
  FeedbackPayload,
  FeedbackSummary,
  JournalEntry,
  JournalPrompt,
  Language,
  MatchTopic,
  Metrics,
  ModelQuality,
  ModerationQueue,
  ReviewAction,
  ReportReason,
  ReviewDecision,
  RiskLevel,
  SafetyEvent,
  StaffInvite,
  StaffLink,
  StaffMember,
  StaffProfile,
  MoodEntry,
  MoodSummary,
  RiskInfo
} from '../types';
import { OFFLINE_CRISIS_CONTACTS } from '../pwa/crisisContacts';
import { canRetryAfterWake, serverWaker } from './serverWake';
import { buildReadableExport, type DataExport } from '../privacy/readableExport';

export const http = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 20000
});

// A sleeping API: wait for it to start before sending, instead of timing out.
http.interceptors.request.use(async (config) => {
  if (!config.skipWake) await serverWaker.ensureAwake().catch(() => undefined);
  return config;
});
// It fell asleep since the last request: wake it and send the request once more.
http.interceptors.response.use(undefined, async (error: unknown) => {
  const config = axios.isAxiosError(error) ? error.config : undefined;
  const online = typeof navigator === 'undefined' || navigator.onLine;
  if (config && !config.skipWake && !config.wakeRetried && online && canRetryAfterWake(error)) {
    serverWaker.markAsleep();
    try {
      await serverWaker.ensureAwake();
    } catch {
      return Promise.reject(error);
    }
    return http({ ...config, wakeRetried: true });
  }
  return Promise.reject(error);
});

export function getApiError(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === 'string') return message;
  }
  return fallback;
}

/** The server's short error code ("last_contact", "has_open_requests"...), to show a translated message. */
export function getApiErrorCode(error: unknown): string | null {
  if (axios.isAxiosError(error)) {
    const code = error.response?.data?.code;
    if (typeof code === 'string') return code;
  }
  return null;
}

export const api = {
  admin: {
    staff: () =>
      http.get<{ staff: StaffMember[]; invites: StaffInvite[] }>('/admin/staff').then((response) => response.data),
    invite: (payload: { email: string; displayName: string; languages: Language[]; emailLanguage?: Language }) =>
      http.post<{ invite: StaffInvite; token: string; emailSent?: boolean; emailConfigured?: boolean; emailReason?: string }>('/admin/invites', payload).then((response) => response.data),
    cancelInvite: (id: string) => http.delete(`/admin/invites/${id}`).then((response) => response.data),
    updateProfile: (userId: string, payload: Partial<Omit<StaffProfile, 'id'>>) =>
      http.patch(`/admin/staff/${userId}/profile`, payload).then((response) => response.data),
    setAccess: (userId: string, active: boolean) =>
      http.post(`/admin/staff/${userId}/access`, { active }).then((response) => response.data),
    passwordLink: (userId: string) =>
      http.post<{ token: string; expiresAt: string; emailSent?: boolean; emailConfigured?: boolean; emailReason?: string }>(`/admin/staff/${userId}/password-link`).then((response) => response.data),
    deleteCounsellor: (userId: string, payload: { openRequests?: 'reassign' | 'close'; reassignTo?: string }) =>
      http.delete<{ ok: true; moved: number; closed: number }>(`/admin/staff/${userId}`, { data: payload }).then((response) => response.data),
    crisisContacts: () => http.get<AdminCrisisContact[]>('/admin/crisis-contacts').then((response) => response.data),
    createCrisisContact: (payload: CrisisContactInput) =>
      http.post<AdminCrisisContact>('/admin/crisis-contacts', payload).then((response) => response.data),
    updateCrisisContact: (id: string, payload: Partial<CrisisContactInput>) =>
      http.patch<AdminCrisisContact>(`/admin/crisis-contacts/${id}`, payload).then((response) => response.data),
    deleteCrisisContact: (id: string) => http.delete(`/admin/crisis-contacts/${id}`).then((response) => response.data),
    communities: () => http.get<AdminCommunity[]>('/admin/communities').then((response) => response.data),
    createCommunity: (payload: CommunityInput) => http.post<AdminCommunity>('/admin/communities', payload).then((response) => response.data),
    updateCommunity: (id: string, payload: Partial<CommunityInput>) =>
      http.patch<AdminCommunity>(`/admin/communities/${id}`, payload).then((response) => response.data),
    deleteCommunity: (id: string) =>
      http.delete<{ ok: true; deletedPosts: number }>(`/admin/communities/${id}`).then((response) => response.data),
    /** Counts only: usage, counselling, safety, AI quality and the learning dataset. */
    reports: (days: number) => http.get<AdminReports>('/admin/reports', { params: { days } }).then((response) => response.data)
  },
  staff: {
    link: (token: string) => http.get<StaffLink>(`/staff/links/${token}`).then((response) => response.data),
    accept: (
      token: string,
      payload: {
        email: string;
        password: string;
        title?: string;
        bio?: { en: string; rw: string };
        languages?: Language[];
        specialties?: string[];
        responseTimeHours?: number;
      }
    ) => http.post<{ ok: true; role: string }>(`/staff/links/${token}/accept`, payload).then((response) => response.data),
    /** The signed-in counsellor's own profile: what people see before they write. */
    myProfile: () => http.get<StaffProfile>('/staff/me/profile').then((response) => response.data),
    updateMyProfile: (
      payload: Partial<Pick<StaffProfile, 'displayName' | 'title' | 'bio' | 'languages' | 'specialties' | 'responseTimeHours' | 'acceptingRequests'>>
    ) => http.patch<StaffProfile>('/staff/me/profile', payload).then((response) => response.data),
    /** A small square picture as a data URL (see utils/resizeImage). */
    uploadMyPhoto: (image: string) => http.put<StaffProfile>('/staff/me/photo', { image }).then((response) => response.data),
    removeMyPhoto: () => http.delete<StaffProfile>('/staff/me/photo').then((response) => response.data)
  },
  auth: {
    me: () => http.get<AuthUser>('/auth/me').then((response) => response.data),
    login: (payload: { email: string; password: string }) =>
      http.post<AuthUser>('/auth/login', payload).then((response) => response.data),
    logout: () => http.post('/auth/logout').then((response) => response.data),
    createKey: (payload: { pin: string; language?: Language }) =>
      http.post<AuthUser>('/auth/key', payload).then((response) => response.data),
    restoreKey: (payload: { privateKey: string; pin: string }) =>
      http.post<AuthUser>('/auth/key/restore', payload).then((response) => response.data),
    rotateKey: (pin: string) =>
      http.post<{ privateKey: string }>('/auth/key/rotate', { pin }).then((response) => response.data),
    unlock: (pin: string) => http.post('/auth/unlock', { pin }).then((response) => response.data),
    lock: () => http.post('/auth/lock').then((response) => response.data),
    setPin: (payload: { currentPin?: string; newPin: string }) =>
      http.post('/auth/pin', payload).then((response) => response.data)
  },
  chat: {
    list: () => http.get<ChatSession[]>('/chat/sessions').then((response) => response.data),
    create: (language: Language) =>
      http.post<ChatSession>('/chat/sessions', { language }).then((response) => response.data),
    messages: (id: string) =>
      http.get<ChatMessage[]>(`/chat/sessions/${id}/messages`).then((response) => response.data),
    send: (id: string, payload: { text: string; language: Language }) =>
      http
        .post<{
          userMessage: ChatMessage;
          reply: ChatMessage;
          risk: RiskInfo;
          crisisContacts: CrisisContact[];
          sessionTitle?: string;
        }>(`/chat/sessions/${id}/messages`, payload)
        .then((response) => response.data),
    remove: (id: string) => http.delete(`/chat/sessions/${id}`).then((response) => response.data),
    /** "Did this reply help?" on a companion reply; null clears the answer. */
    rateReply: (messageId: string, helpful: boolean | null) =>
      http.patch<{ id: string; helpful: boolean | null }>(`/chat/messages/${messageId}/feedback`, { helpful }).then((response) => response.data)
  },
  journal: {
    prompts: (language: Language) =>
      http.get<JournalPrompt[]>('/journal/prompts', { params: { language } }).then((response) => response.data),
    list: () => http.get<JournalEntry[]>('/journal/entries').then((response) => response.data),
    create: (payload: {
      promptId: string;
      content: string;
      mood?: number;
      tags?: string[];
      language: Language;
    }) => http.post<{ entry: JournalEntry; risk: RiskInfo }>('/journal/entries', payload).then((response) => response.data),
    remove: (id: string) => http.delete(`/journal/entries/${id}`).then((response) => response.data)
  },
  mood: {
    list: () => http.get<MoodEntry[]>('/mood').then((response) => response.data),
    save: (payload: MoodEntry) => http.post<MoodEntry>('/mood', payload).then((response) => response.data),
    summary: (days = 14) =>
      http.get<MoodSummary>('/mood/summary', { params: { days } }).then((response) => response.data),
    remove: (id: string) => http.delete(`/mood/${id}`).then((response) => response.data)
  },
  communities: {
    list: () => http.get<Community[]>('/communities').then((response) => response.data),
    nameIdeas: (slug: string, language: Language) =>
      http.get<{ ideas: string[] }>(`/communities/${slug}/name-ideas`, { params: { language } }).then((response) => response.data.ideas),
    setMembership: (slug: string, payload: { alias?: string; pinned?: boolean; language: Language }) =>
      http.put<{ me: GroupMe }>(`/communities/${slug}/membership`, payload).then((response) => response.data.me),
    editPost: (id: string, payload: { content: string; language: Language }) =>
      http.patch<{ post: CommunityPost; status: string }>(`/communities/posts/${id}`, payload).then((response) => response.data),
    deletePost: (id: string) => http.delete<{ ok: boolean }>(`/communities/posts/${id}`).then((response) => response.data),
    leave: (slug: string) => http.delete<{ me: GroupMe }>(`/communities/${slug}/membership`).then((response) => response.data.me),
    posts: (slug: string, status?: 'all') =>
      http
        .get<{ community: Community; posts: CommunityPost[]; me: GroupMe | null }>(`/communities/${slug}/posts`, { params: { status } })
        .then((response) => response.data),
    createPost: (slug: string, payload: { content: string; language: Language; replyToId?: string }) =>
      http
        .post<{
          post: CommunityPost;
          me: GroupMe | null;
          status: string;
          moderationMessage: string | null;
          risk: RiskInfo;
          crisisContacts: CrisisContact[];
        }>(`/communities/${slug}/posts`, payload)
        .then((response) => response.data),
    react: (id: string) =>
      http.post<{ reactions: number; reacted: boolean }>(`/communities/posts/${id}/react`).then((response) => response.data),
    report: (id: string, reason: ReportReason) =>
      http.post(`/communities/posts/${id}/report`, { reason }).then((response) => response.data),
    moderate: (id: string, status: 'published' | 'removed') =>
      http.patch(`/communities/posts/${id}/moderate`, { status }).then((response) => response.data)
  },
  counseling: {
    counselors: (language: Language) =>
      http.get<Counselor[]>('/counseling/counselors', { params: { language } }).then((response) => response.data),
    request: (payload: {
      counselorId?: string;
      message: string;
      language: Language;
      urgency: 'low' | 'medium' | 'high';
    }) =>
      http
        .post<{
          request: CounselingRequest;
          counselor: { id: string; displayName: string; responseTimeHours: number };
          risk: RiskInfo;
          crisisContacts: CrisisContact[];
        }>('/counseling/requests', payload)
        .then((response) => response.data),
    /** Smart search for the counsellor list: topics understood from loose or mistyped words. Nothing is stored. */
    search: (payload: { text: string; language: Language }) =>
      http
        .post<{ topics: MatchTopic[]; method: 'ai' | 'keywords'; counselorIds: string[]; urgent: boolean; crisisContacts: CrisisContact[] }>(
          '/counseling/search',
          payload
        )
        .then((response) => response.data),
    /** Suggested counsellors for what the person describes. Nothing is stored. */
    suggest: (payload: { text: string; language: Language }) =>
      http
        .post<{
          topics: MatchTopic[];
          method: 'ai' | 'keywords';
          suggestions: Array<{ counselorId: string; topics: MatchTopic[]; speaksLanguage: boolean }>;
          risk: RiskInfo;
          crisisContacts: CrisisContact[];
        }>('/counseling/suggest', payload)
        .then((response) => response.data),
    requests: () => http.get<CounselingRequest[]>('/counseling/requests').then((response) => response.data),
    followUp: (id: string, text: string) =>
      http
        .post<{ request: CounselingRequest; risk: RiskInfo; crisisContacts: CrisisContact[] }>(
          `/counseling/requests/${id}/messages`,
          { text }
        )
        .then((response) => response.data),
    remove: (id: string) => http.delete(`/counseling/requests/${id}`).then((response) => response.data),
    /** Only a number for the header badge: conversations waiting for this person. */
    unread: () =>
      http.get<{ role: 'staff' | 'user'; count: number; groups?: { count: number; slug: string | null } }>('/counseling/unread').then((response) => response.data),
    inbox: (status?: 'all') =>
      http.get<CounselingRequest[]>('/counseling/inbox', { params: { status } }).then((response) => response.data),
    respond: (id: string, payload: { status?: 'accepted' | 'declined' | 'completed'; response?: string }) =>
      http.patch<CounselingRequest>(`/counseling/requests/${id}/respond`, payload).then((response) => response.data),
    /** The counsellor's view of the AI's risk level for a conversation. */
    riskReview: (id: string, level: RiskLevel) =>
      http.patch<CounselingRequest>(`/counseling/requests/${id}/risk-review`, { level }).then((response) => response.data)
  },
  crisis: {
    // Crisis numbers must always show: with no signal or a sleeping server, use the built-in copy.
    contacts: () =>
      http
        .get<CrisisContact[]>('/crisis/contacts', { timeout: 8000, skipWake: true })
        .then((response) => (Array.isArray(response.data) && response.data.length ? response.data : OFFLINE_CRISIS_CONTACTS))
        .catch(() => OFFLINE_CRISIS_CONTACTS),
    alert: (reason: string, language: Language) =>
      http
        .post<{ ok: boolean; message: string; contacts: CrisisContact[] }>('/crisis/alert', { reason, language })
        .then((response) => response.data)
  },
  privacy: {
    consent: () => http.get<{ consent: Consent | null }>('/privacy/consent').then((response) => response.data),
    saveConsent: (payload: { version: string; analyticsOptIn: boolean; learningOptIn?: boolean; emergencyUnderstanding: boolean }) =>
      http.post<{ consent: Consent; removedSamples?: number }>('/privacy/consent', payload).then((response) => response.data),
    /** "readable": one page to open in any browser or print. "json": the raw data file, for other apps. */
    exportData: async (format: 'readable' | 'json', language: Language) => {
      const { data } = await http.get<DataExport>('/privacy/export');
      const day = new Date().toISOString().slice(0, 10);
      const file =
        format === 'readable'
          ? new Blob([buildReadableExport(data, language)], { type: 'text/html;charset=utf-8' })
          : new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = format === 'readable' ? `nzigira-my-data-${day}.html` : `nzigira-my-data-${day}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    deleteAll: () => http.delete('/privacy/me').then((response) => response.data)
  },
  moderation: {
    queue: () => http.get<ModerationQueue>('/moderation/queue').then((response) => response.data),
    metrics: () => http.get<Metrics>('/moderation/metrics').then((response) => response.data),
    reviewEvent: (
      id: string,
      payload: { decision: ReviewDecision; reviewerLevel?: RiskLevel; action?: ReviewAction; note?: string }
    ) => http.patch<SafetyEvent>(`/moderation/safety-events/${id}/review`, payload).then((response) => response.data),
    modelQuality: () => http.get<ModelQuality>('/moderation/model-quality').then((response) => response.data)
  },
  career: {
    options: (language: Language) =>
      http
        .get<{ interests: Array<{ id: CareerInterest; label: string }>; educationLevels: EducationLevel[] }>(
          '/career/options',
          { params: { language } }
        )
        .then((response) => response.data),
    guidance: (payload: { interests: CareerInterest[]; educationLevel: EducationLevel; concern?: string; language: Language }) =>
      http
        .post<{ guidance: CareerGuidance; risk: RiskInfo; crisisContacts: CrisisContact[] }>('/career/guidance', payload)
        .then((response) => response.data)
  },
  feedback: {
    mine: () =>
      http
        .get<{ version: string; submitted: boolean; susScore: number | null }>('/feedback/mine')
        .then((response) => response.data),
    submit: (payload: FeedbackPayload) =>
      http.post<{ submitted: boolean; susScore: number }>('/feedback', payload).then((response) => response.data),
    summary: () => http.get<FeedbackSummary>('/feedback/summary').then((response) => response.data)
  },
  research: {
    track: (payload: {
      event: string;
      feature?: string;
      language: Language;
      riskLevel?: RiskInfo['level'];
      meta?: Record<string, string | number | boolean>;
    }) => http.post('/research/events', payload).catch(() => undefined)
  }
};
