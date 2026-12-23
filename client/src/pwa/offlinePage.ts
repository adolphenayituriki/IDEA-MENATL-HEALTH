import { escapeHtml } from '../seo/staticHtml';
import { OFFLINE_CRISIS_CONTACTS } from './crisisContacts';

type Lang = 'en' | 'rw';

const TEXT: Record<Lang, { title: string; lead: string; call: string; danger: string; retry: string; home: string; crisis: string }> = {
  en: {
    title: 'You are offline',
    lead: 'Nzigira needs the internet for chat, journal and counselling. Phone calls do not: these numbers work without data.',
    call: 'Call',
    danger: 'If you or someone else is in immediate danger, call 112 now.',
    retry: 'Try again',
    home: 'Home',
    crisis: 'Crisis help'
  },
  rw: {
    title: 'Nta murandasi ufite',
    lead: 'Nzigira ikenera murandasi ku kiganiro, ikayi n’ubujyanama. Guhamagara ntibikenera murandasi: izi nimero zikora nta interineti.',
    call: 'Hamagara',
    danger: 'Niba wowe cyangwa undi ari mu kaga gahita, hamagara 112 ubu.',
    retry: 'Ongera ugerageze',
    home: 'Ahabanza',
    crisis: 'Ubufasha bwihutirwa'
  }
};

function section(lang: Lang): string {
  const text = TEXT[lang];
  const prefix = lang === 'rw' ? '/rw' : '';
  const cards = OFFLINE_CRISIS_CONTACTS.map(
    (contact) => `
      <li class="card${contact.category === 'emergency' ? ' urgent' : ''}">
        <div>
          <p class="name">${escapeHtml(contact.name)}</p>
          <p class="desc">${escapeHtml(contact.description[lang])}</p>
        </div>
        <a class="call" href="tel:${escapeHtml(contact.phone)}">${text.call} ${escapeHtml(contact.phone)}</a>
      </li>`
  ).join('');
  return `
  <section class="lang" data-lang="${lang}" lang="${lang}">
    <h1>${text.title}</h1>
    <p class="lead">${text.lead}</p>
    <p class="danger">${text.danger}</p>
    <ul class="list">${cards}</ul>
    <div class="actions">
      <button type="button" class="btn" onclick="location.reload()">${text.retry}</button>
      <a class="btn ghost" href="${prefix}/">${text.home}</a>
      <a class="btn ghost" href="${prefix}/crisis">${text.crisis}</a>
    </div>
  </section>`;
}

/** Page shown when a page is opened with no connection and no saved copy. Works with no JavaScript. */
export function offlineHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="robots" content="noindex" />
<meta name="theme-color" content="#078ACB" />
<title>Nzigira – offline / nta murandasi</title>
<link rel="icon" href="/favicon-32.png" />
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:Quicksand,'Segoe UI',system-ui,sans-serif;color:#101820;background:#f5f9fc;line-height:1.5}
  main{max-width:640px;margin:0 auto;padding:20px 16px 40px}
  .brand{display:flex;align-items:center;gap:10px;margin-bottom:18px}
  .brand img{width:auto;height:40px;object-fit:contain}
  .brand b{font-size:18px}
  .switch{margin-left:auto;display:flex;gap:6px}
  .switch button{min-height:40px;padding:0 14px;border:1px solid #a3d3ef;border-radius:999px;background:#fff;color:#055579;font:inherit;font-weight:700}
  .switch button[aria-pressed=true]{background:#078ACB;border-color:#078ACB;color:#fff}
  h1{font-size:26px;line-height:1.2;margin:0 0 8px}
  .lead{margin:0 0 12px;color:#1e3a55;font-size:16px}
  .danger{margin:0 0 16px;padding:12px 14px;border-left:4px solid #96413d;background:#faf1f0;color:#6b2d2b;font-weight:700}
  .list{list-style:none;margin:0;padding:0;display:grid;gap:10px}
  .card{display:flex;flex-direction:column;gap:10px;padding:14px;border:1px solid #d1e9f7;border-radius:14px;background:#fff}
  .card.urgent{border-color:#eac2bc}
  .name{margin:0;font-weight:700;font-size:16px}
  .desc{margin:2px 0 0;color:#1e3a55;font-size:14px}
  .call{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:10px;background:#066e9d;color:#fff;font-weight:700;font-size:17px;text-decoration:none}
  .urgent .call{background:#96413d}
  .actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}
  .btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:10px;border:1px solid #078ACB;background:#078ACB;color:#fff;font:inherit;font-weight:700;text-decoration:none;cursor:pointer}
  .btn.ghost{background:#fff;color:#066e9d;border-color:#a3d3ef}
  .js .lang[hidden]{display:none}
  .lang+.lang{margin-top:36px;padding-top:24px;border-top:1px solid #d1e9f7}
  .js .lang+.lang{margin-top:0;padding-top:0;border-top:0}
  @media (min-width:560px){.card{flex-direction:row;align-items:center;justify-content:space-between}.call{min-width:150px}}
</style>
</head>
<body>
<main>
  <div class="brand">
    <img src="/logo-nzigira.png" alt="Nzigira Wellness TrustPoint" width="87" height="40" />
    <div class="switch" role="group" aria-label="Language / Ururimi">
      <button type="button" data-set="rw" aria-pressed="false">RW</button>
      <button type="button" data-set="en" aria-pressed="false">EN</button>
    </div>
  </div>
  ${section('en')}
  ${section('rw')}
</main>
<script>
(function () {
  document.documentElement.classList.add('js');
  var saved = null;
  try { saved = localStorage.getItem('urumuri.language'); } catch (e) {}
  var start = /^\\/rw(\\/|$)/.test(location.pathname) ? 'rw' : saved === 'rw' ? 'rw' : 'en';
  function show(lang) {
    document.documentElement.lang = lang;
    document.querySelectorAll('.lang').forEach(function (el) { el.hidden = el.getAttribute('data-lang') !== lang; });
    document.querySelectorAll('[data-set]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-set') === lang)); });
  }
  document.querySelectorAll('[data-set]').forEach(function (b) { b.addEventListener('click', function () { show(b.getAttribute('data-set')); }); });
  show(start);
  window.addEventListener('online', function () { location.reload(); });
})();
</script>
</body>
</html>
`;
}
