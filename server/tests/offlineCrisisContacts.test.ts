import { describe, expect, it } from 'vitest';
import { crisisContactsSeed } from '../src/data/seedData.js';
import { OFFLINE_CRISIS_CONTACTS } from '../../client/src/pwa/crisisContacts';

// The app shows a built-in copy of the crisis numbers when there is no signal.
// It must never drift from the verified list the server serves.
describe('offline crisis contacts', () => {
  it('match the verified server list exactly', () => {
    const server = crisisContactsSeed.map((contact) => ({
      name: contact.name,
      phone: contact.phone,
      description: contact.description,
      category: contact.category,
      sourceUrl: contact.sourceUrl,
      verifiedAt: contact.verifiedAt.toISOString(),
      priority: contact.priority
    }));
    const offline = OFFLINE_CRISIS_CONTACTS.map(({ id: _id, ...contact }) => contact);
    expect(offline).toEqual(server);
  });
});
