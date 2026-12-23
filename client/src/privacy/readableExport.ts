import type { Language } from '../types';

/**
 * Turns the data export into one page anyone can open and read: on a phone, in any
 * browser, or printed. Built on the device, so the copy never goes anywhere else.
 */

type Row = Record<string, unknown>;

export type DataExport = {
  exportedAt?: string;
  account?: Row;
  sessions?: Row[];
  messages?: Row[];
  journal?: Row[];
  mood?: Row[];
  posts?: Row[];
  counseling?: Row[];
  consent?: Row[];
  research?: Row[];
  feedback?: Row[];
  learningSamples?: Row[];
};

const LABELS = {
  en: {
    title: 'My data from Nzigira',
    exported: 'Downloaded on',
    keepSafe: 'This copy holds your private writing. Keep it somewhere only you can open, and delete it when you no longer need it.',
    summary: 'What is in this copy',
    account: 'Account',
    anonymous: 'Anonymous: no name, email or phone was stored.',
    savedWithKey: 'Saved with a private key and PIN. No name, email or phone was stored.',
    chats: 'Chats with Nzigira',
    journal: 'Journal',
    mood: 'Mood check-ins',
    posts: 'Posts in support groups',
    counselling: 'Counselling requests',
    feedback: 'Feedback you gave',
    choices: 'Your privacy choices',
    learning: 'Shared to help Nzigira learn',
    research: 'Anonymous usage counted for research',
    none: 'Nothing here.',
    you: 'You',
    assistant: 'Nzigira',
    counsellor: 'Counsellor',
    prompt: 'Prompt',
    moodLevel: 'Mood',
    energy: 'Energy',
    factors: 'Affected by',
    note: 'Note',
    date: 'Date',
    group: 'Group',
    shownAs: 'Shown as',
    status: 'Status',
    reply: 'Reply',
    to: 'To',
    urgency: 'Urgency',
    topics: 'Topics',
    yourMessage: 'Your message',
    response: 'Response',
    score: 'Ease-of-use score',
    comment: 'Comment',
    researchChoice: 'Share how you use the app, for research',
    learningChoice: 'Help Nzigira learn',
    on: 'On',
    off: 'Off',
    keptUntil: 'Kept until',
    event: 'What was counted',
    times: 'Times',
    tags: 'Tags',
    moodWords: ['', 'Very low', 'Low', 'Okay', 'Good', 'Very good'],
    factorWords: { school: 'School', family: 'Family', friends: 'Friends', sleep: 'Sleep', health: 'Health', money: 'Money', work: 'Work', love: 'Love' } as Record<string, string>,
    statusWords: { pending: 'Waiting', accepted: 'Accepted', declined: 'Declined', completed: 'Completed', published: 'Published', removed: 'Removed' } as Record<string, string>,
    urgencyWords: { low: 'Low', medium: 'Medium', high: 'High' } as Record<string, string>
  },
  rw: {
    title: 'Amakuru yanjye yo kuri Nzigira',
    exported: 'Byakuwe ku itariki',
    keepSafe: 'Iyi kopi irimo ibyo wanditse mu ibanga. Yibike aho wowe wenyine ushobora kuyifungura, kandi uyisibe igihe utakiyikeneye.',
    summary: 'Ibiri muri iyi kopi',
    account: 'Konti',
    anonymous: 'Utazwi: nta zina, imeyili cyangwa telefoni byabitswe.',
    savedWithKey: 'Byabitswe n’urufunguzo rwawe na PIN. Nta zina, imeyili cyangwa telefoni byabitswe.',
    chats: 'Ibiganiro na Nzigira',
    journal: 'Journal',
    mood: 'Uko wiyumvaga',
    posts: 'Ubutumwa mu matsinda y’ubufasha',
    counselling: 'Ubusabe bwo kujyanama',
    feedback: 'Ibitekerezo watanze',
    choices: 'Amahitamo yawe y’ibanga',
    learning: 'Ibyo watanze ngo Nzigira yige',
    research: 'Imikoreshereze itazwi yabaruwe ku bushakashatsi',
    none: 'Nta kintu kirimo.',
    you: 'Wowe',
    assistant: 'Nzigira',
    counsellor: 'Umujyanama',
    prompt: 'Ikibazo',
    moodLevel: 'Uko wiyumvaga',
    energy: 'Imbaraga',
    factors: 'Icyabigizemo uruhare',
    note: 'Icyitonderwa',
    date: 'Itariki',
    group: 'Itsinda',
    shownAs: 'Izina ryagaragaye',
    status: 'Uko bihagaze',
    reply: 'Igisubizo',
    to: 'Kuri',
    urgency: 'Byihutirwa',
    topics: 'Ingingo',
    yourMessage: 'Ubutumwa bwawe',
    response: 'Igisubizo',
    score: 'Amanota y’uko byoroshye gukoresha',
    comment: 'Igitekerezo',
    researchChoice: 'Sangiza uko ukoresha porogaramu, ku bushakashatsi',
    learningChoice: 'Fasha Nzigira kwiga',
    on: 'Birafunguye',
    off: 'Birafunze',
    keptUntil: 'Bizabikwa kugeza',
    event: 'Icyabaruwe',
    times: 'Inshuro',
    tags: 'Ibirango',
    moodWords: ['', 'Nabi cyane', 'Nabi', 'Bisanzwe', 'Neza', 'Neza cyane'],
    factorWords: { school: 'Ishuri', family: 'Umuryango', friends: 'Inshuti', sleep: 'Ibitotsi', health: 'Ubuzima', money: 'Amafaranga', work: 'Akazi', love: 'Urukundo' } as Record<string, string>,
    statusWords: { pending: 'Birategereje', accepted: 'Byemewe', declined: 'Byanzwe', completed: 'Byarangiye', published: 'Byatangajwe', removed: 'Byakuweho' } as Record<string, string>,
    urgencyWords: { low: 'Bike', medium: 'Biringaniye', high: 'Cyane' } as Record<string, string>
  }
};

type Labels = (typeof LABELS)['en'];

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Text as written, with its line breaks kept. */
function prose(value: unknown): string {
  return `<p class="text">${esc(value).replace(/\n/g, '<br>')}</p>`;
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function localized(value: unknown, language: Language): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const named = value as Record<string, unknown>;
    return str(named[language]) || str(named.en) || str(named.rw);
  }
  return '';
}

function byDate(a: Row, b: Row): number {
  return String(a.createdAt ?? a.date ?? '').localeCompare(String(b.createdAt ?? b.date ?? ''));
}

function details(pairs: Array<[string, string]>): string {
  const shown = pairs.filter(([, value]) => value);
  if (!shown.length) return '';
  return `<dl>${shown.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`;
}

function section(id: string, title: string, count: number, body: string, L: Labels): string {
  return `<section id="${id}"><h2>${esc(title)} <span class="count">${count}</span></h2>${count ? body : `<p class="empty">${esc(L.none)}</p>`}</section>`;
}

export function buildReadableExport(data: DataExport, language: Language): string {
  const L = LABELS[language] ?? LABELS.en;
  const locale = language === 'rw' ? 'rw-RW' : 'en-GB';
  const when = (value: unknown, withTime = true) => {
    if (!value) return '';
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) return String(value);
    try {
      return date.toLocaleString(locale, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });
    } catch {
      return date.toISOString().slice(0, withTime ? 16 : 10).replace('T', ' ');
    }
  };
  const mood = (score: unknown) => (typeof score === 'number' && L.moodWords[score] ? `${L.moodWords[score]} (${score}/5)` : '');
  const word = (map: Record<string, string>, value: unknown) => (typeof value === 'string' ? map[value] ?? value : '');

  const sessions = [...(data.sessions ?? [])].sort(byDate);
  const messages = (data.messages ?? []).filter((message) => message.role !== 'system').sort(byDate);
  const journal = [...(data.journal ?? [])].sort(byDate);
  const moods = [...(data.mood ?? [])].sort(byDate);
  const posts = [...(data.posts ?? [])].sort(byDate);
  const counselling = [...(data.counseling ?? [])].sort(byDate);
  const feedback = [...(data.feedback ?? [])].sort(byDate);
  const learning = [...(data.learningSamples ?? [])].sort(byDate);
  const research = data.research ?? [];
  const consent = [...(data.consent ?? [])].sort((a, b) => String(b.acceptedAt ?? '').localeCompare(String(a.acceptedAt ?? '')))[0];

  // Chats: each conversation with its messages in order.
  const bySession = new Map<string, Row[]>();
  for (const message of messages) {
    const key = String(message.sessionId ?? '');
    bySession.set(key, [...(bySession.get(key) ?? []), message]);
  }
  const chatsHtml = sessions
    .map((session) => {
      const lines = bySession.get(String(session._id)) ?? [];
      bySession.delete(String(session._id));
      return `<article><h3>${esc(str(session.title) || L.chats)}</h3><p class="meta">${esc(when(session.createdAt))}</p>${lines
        .map(
          (line) =>
            `<div class="msg ${line.role === 'user' ? 'me' : 'them'}"><p class="who">${esc(line.role === 'user' ? L.you : L.assistant)} · ${esc(
              when(line.createdAt)
            )}</p>${prose(line.text)}</div>`
        )
        .join('')}</article>`;
    })
    .join('');

  const journalHtml = journal
    .map(
      (entry) =>
        `<article><p class="meta">${esc(when(entry.createdAt))}</p>${details([
          [L.prompt, str(entry.prompt)],
          [L.moodLevel, mood(entry.mood)],
          [L.tags, Array.isArray(entry.tags) ? entry.tags.join(', ') : '']
        ])}${prose(entry.content)}</article>`
    )
    .join('');

  const moodHtml = `<div class="table"><table><thead><tr><th>${esc(L.date)}</th><th>${esc(L.moodLevel)}</th><th>${esc(L.energy)}</th><th>${esc(
    L.factors
  )}</th><th>${esc(L.note)}</th></tr></thead><tbody>${moods
    .map(
      (entry) =>
        `<tr><td>${esc(when(entry.date || entry.createdAt, false))}</td><td>${esc(mood(entry.score))}</td><td>${esc(
          typeof entry.energy === 'number' ? `${entry.energy}/5` : ''
        )}</td><td>${esc(Array.isArray(entry.factors) ? entry.factors.map((factor) => word(L.factorWords, factor)).join(', ') : '')}</td><td>${esc(entry.note)}</td></tr>`
    )
    .join('')}</tbody></table></div>`;

  const postsHtml = posts
    .map(
      (post) =>
        `<article><p class="meta">${esc(when(post.createdAt))}</p>${details([
          [L.group, localized(post.groupName, language)],
          [L.shownAs, str(post.alias)],
          [L.status, word(L.statusWords, post.status)],
          [L.reply, post.replyToId ? '✓' : '']
        ])}${prose(post.content)}</article>`
    )
    .join('');

  const counsellingHtml = counselling
    .map((request) => {
      const thread = Array.isArray(request.thread) ? (request.thread as Row[]) : [];
      return `<article><p class="meta">${esc(when(request.createdAt))}</p>${details([
        [L.to, str(request.counsellorName)],
        [L.status, word(L.statusWords, request.status)],
        [L.urgency, word(L.urgencyWords, request.urgency)],
        [L.topics, Array.isArray(request.topics) ? request.topics.join(', ') : '']
      ])}<div class="msg me"><p class="who">${esc(L.yourMessage)}</p>${prose(request.message)}</div>${
        request.response ? `<div class="msg them"><p class="who">${esc(L.response)}</p>${prose(request.response)}</div>` : ''
      }${thread
        .map(
          (item) =>
            `<div class="msg ${item.author === 'user' ? 'me' : 'them'}"><p class="who">${esc(item.author === 'user' ? L.you : L.counsellor)} · ${esc(
              when(item.createdAt)
            )}</p>${prose(item.text)}</div>`
        )
        .join('')}</article>`;
    })
    .join('');

  const feedbackHtml = feedback
    .map(
      (item) =>
        `<article><p class="meta">${esc(when(item.createdAt))}</p>${details([
          [L.score, typeof item.susScore === 'number' ? `${item.susScore}/100` : '']
        ])}${item.comment ? prose(item.comment) : ''}</article>`
    )
    .join('');

  const choicesHtml = consent
    ? details([
        [L.researchChoice, consent.analyticsOptIn ? L.on : L.off],
        [L.learningChoice, consent.learningOptIn ? L.on : L.off],
        [L.date, when(consent.acceptedAt)]
      ])
    : '';

  const learningHtml = learning
    .map(
      (sample) =>
        `<article><p class="meta">${esc(when(sample.createdAt))}${sample.expiresAt ? ` · ${esc(L.keptUntil)} ${esc(when(sample.expiresAt, false))}` : ''}</p>${prose(
          sample.text
        )}</article>`
    )
    .join('');

  const researchCounts = new Map<string, number>();
  for (const item of research) {
    const name = [str(item.event), str(item.feature)].filter(Boolean).join(' · ');
    researchCounts.set(name, (researchCounts.get(name) ?? 0) + 1);
  }
  const researchHtml = `<div class="table"><table><thead><tr><th>${esc(L.event)}</th><th>${esc(L.times)}</th></tr></thead><tbody>${[...researchCounts]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => `<tr><td>${esc(name)}</td><td>${count}</td></tr>`)
    .join('')}</tbody></table></div>`;

  const parts = [
    { id: 'chats', title: L.chats, count: sessions.length, body: chatsHtml },
    { id: 'journal', title: L.journal, count: journal.length, body: journalHtml },
    { id: 'mood', title: L.mood, count: moods.length, body: moodHtml },
    { id: 'posts', title: L.posts, count: posts.length, body: postsHtml },
    { id: 'counselling', title: L.counselling, count: counselling.length, body: counsellingHtml },
    { id: 'feedback', title: L.feedback, count: feedback.length, body: feedbackHtml },
    { id: 'learning', title: L.learning, count: learning.length, body: learningHtml },
    { id: 'research', title: L.research, count: research.length, body: researchHtml }
  ];

  const account = data.account ?? {};
  const accountText = account.anonymous ? L.anonymous : L.savedWithKey;

  return `<!DOCTYPE html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(L.title)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#f4f8fb;color:#101820;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  main{max-width:760px;margin:0 auto;padding:24px 16px 48px}
  header{border-bottom:3px solid #FFC15B;padding-bottom:16px;margin-bottom:20px}
  .brand{margin:0;color:#066e9d;font-weight:700;font-size:14px;letter-spacing:.04em}
  h1{margin:4px 0 2px;font-size:26px;line-height:1.25}
  h2{margin:0 0 12px;font-size:20px;display:flex;align-items:center;gap:8px}
  h3{margin:0;font-size:17px}
  .count{background:#e8f4fb;color:#066e9d;border-radius:999px;padding:0 10px;font-size:14px}
  .meta{margin:2px 0 8px;color:#476985;font-size:14px}
  .safe{background:#fff8ed;border:1px solid #ffe3b7;border-radius:10px;padding:10px 14px;font-size:14px}
  nav ul{list-style:none;margin:0;padding:0;display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}
  nav a{display:flex;justify-content:space-between;gap:8px;background:#fff;border:1px solid #d1e9f7;border-radius:10px;padding:8px 12px;color:#04415c;text-decoration:none;font-size:15px}
  section{background:#fff;border:1px solid #d1e9f7;border-radius:14px;padding:18px;margin-top:16px}
  article{border-top:1px solid #e8f4fb;padding:14px 0}
  article:first-of-type{border-top:0;padding-top:0}
  .text{margin:0;white-space:normal;overflow-wrap:anywhere}
  .msg{border-radius:10px;padding:8px 12px;margin-top:8px}
  .msg.me{background:#e8f4fb}
  .msg.them{background:#f6f6f6}
  .who{margin:0 0 2px;font-size:13px;font-weight:700;color:#476985}
  dl{margin:0 0 8px;display:grid;gap:2px}
  dl div{display:flex;flex-wrap:wrap;gap:0 8px;font-size:14px}
  dt{color:#476985}
  dt::after{content:":"}
  dd{margin:0;font-weight:600}
  .table{overflow-x:auto}
  table{width:100%;border-collapse:collapse;font-size:14px}
  th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e8f4fb;vertical-align:top}
  th{color:#476985;font-weight:600}
  .empty{margin:0;color:#476985}
  footer{margin-top:24px;color:#476985;font-size:13px;text-align:center}
  @media print{body{background:#fff}section{break-inside:auto;border-color:#ccc}nav{display:none}.msg{break-inside:avoid}}
</style>
</head>
<body>
<main>
<header>
  <p class="brand">Nzigira Wellness TrustPoint</p>
  <h1>${esc(L.title)}</h1>
  <p class="meta">${esc(L.exported)} ${esc(when(data.exportedAt ?? new Date().toISOString()))}</p>
  <p class="safe">${esc(L.keepSafe)}</p>
</header>
<section>
  <h2>${esc(L.account)}</h2>
  <p class="text">${esc(accountText)}</p>
  ${choicesHtml ? `<h3 style="margin-top:12px">${esc(L.choices)}</h3>${choicesHtml}` : ''}
</section>
<nav aria-label="${esc(L.summary)}">
  <h2 style="margin:20px 0 10px">${esc(L.summary)}</h2>
  <ul>${parts.map((part) => `<li><a href="#${part.id}"><span>${esc(part.title)}</span><strong>${part.count}</strong></a></li>`).join('')}</ul>
</nav>
${parts.map((part) => section(part.id, part.title, part.count, part.body, L)).join('\n')}
<footer>Nzigira Wellness TrustPoint · ${esc(when(data.exportedAt ?? new Date().toISOString(), false))}</footer>
</main>
</body>
</html>`;
}
