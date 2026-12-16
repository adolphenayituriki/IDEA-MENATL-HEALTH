import type { CrisisContact } from '../types';

/**
 * Built-in copy of the verified crisis contacts, used when the server cannot be reached
 * (no signal, server asleep) and to build the offline page.
 * Must match server/src/data/seedData.ts: server/tests/offlineCrisisContacts.test.ts checks it.
 */
export const OFFLINE_CRISIS_CONTACTS: CrisisContact[] = [
  {
    id: 'offline-112',
    name: 'Rwanda Emergency Services',
    phone: '112',
    description: {
      en: 'Police and emergency response. Call if you or someone else is in immediate danger.',
      rw: 'Polisi n’ubutabazi bwihutirwa. Hamagara niba wowe cyangwa undi ari mu kaga gahita.'
    },
    category: 'emergency',
    sourceUrl: 'https://www.gov.rw/emergency',
    verifiedAt: '2026-12-04T00:00:00.000Z',
    priority: 1
  },
  {
    id: 'offline-912',
    name: 'Ambulance',
    phone: '912',
    description: {
      en: 'National ambulance service for urgent medical help.',
      rw: 'Serivisi y’ambulansi y’igihugu ku bufasha bw’ubuvuzi bwihutirwa.'
    },
    category: 'emergency',
    sourceUrl: 'https://www.gov.rw/emergency',
    verifiedAt: '2026-12-04T00:00:00.000Z',
    priority: 2
  },
  {
    id: 'offline-114',
    name: 'RBC Health Call Centre',
    phone: '114',
    description: {
      en: 'Toll-free Rwanda Biomedical Centre health line. The Rwanda Psychological Society directs people in a mental health crisis to 114.',
      rw: 'Nimero y’ubuntu y’Ikigo gishinzwe ubuzima RBC. Umuryango w’abanyamwuga mu by’ubuzima bwo mu mutwe werekeza abantu bari mu kaga kuri 114.'
    },
    category: 'health',
    sourceUrl: 'https://rbc.gov.rw/locate-our-services',
    verifiedAt: '2026-12-04T00:00:00.000Z',
    priority: 3
  },
  {
    id: 'offline-116',
    name: 'Child Help Line',
    phone: '116',
    description: {
      en: 'Toll-free line for children and young people who need help or protection.',
      rw: 'Nimero y’ubuntu ku bana n’urubyiruko rukeneye ubufasha cyangwa kurindwa.'
    },
    category: 'child',
    sourceUrl: 'https://www.gov.rw/emergency',
    verifiedAt: '2026-12-04T00:00:00.000Z',
    priority: 4
  },
  {
    id: 'offline-3512',
    name: 'Gender-Based Violence Helpline',
    phone: '3512',
    description: {
      en: 'Toll-free support line for gender-based violence and abuse.',
      rw: 'Nimero y’ubuntu y’ubufasha ku ihohoterwa rishingiye ku gitsina n’ihohoterwa.'
    },
    category: 'gbv',
    sourceUrl: 'https://www.gov.rw/emergency',
    verifiedAt: '2026-12-04T00:00:00.000Z',
    priority: 5
  },
  {
    id: 'offline-8015',
    name: 'Mental Health First',
    phone: '8015',
    description: {
      en: 'Counselling helpline in Kigali. Hours published as Monday to Friday 08:00-17:00 and Saturday 08:00-12:30.',
      rw: 'Nimero y’ubujyanama i Kigali. Amasaha yatangajwe ni Kuwa mbere–Kuwa gatanu 08:00–17:00 na Kuwa gatandatu 08:00–12:30.'
    },
    category: 'counselling',
    sourceUrl: 'https://mentalhealth-first.org/contact-us/',
    verifiedAt: '2026-12-04T00:00:00.000Z',
    priority: 6
  }
];
