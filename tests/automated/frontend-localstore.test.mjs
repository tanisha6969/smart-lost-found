import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Minimal localStorage polyfill for Node verification of frontend localStore
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

const { dispatchLocalRequest, computeItemMatchScore } = await import(
  '../../frontend/src/services/localStore.js'
);

describe('Frontend-Only localStorage Store & Matching Algorithm', () => {
  beforeEach(() => {
    store.clear();
  });

  it('loads pre-seeded sample items and public stats immediately', async () => {
    const statsRes = await dispatchLocalRequest('GET', '/stats/public');
    assert.equal(statsRes.data.data.totalLostItems, 3);
    assert.equal(statsRes.data.data.totalFoundItems, 3);
  });

  it('supports demo registration, login, and dynamic item matching', async () => {
    const reg = await dispatchLocalRequest('POST', '/auth/register', {
      fullName: 'Test Student',
      email: 'teststudent@campus.edu',
      password: 'Password123',
    });
    const token = reg.data.data.token;
    assert.ok(token.startsWith('demo-token-'));
    localStorage.setItem('slf_token', token);

    const login = await dispatchLocalRequest('POST', '/auth/login', {
      email: 'teststudent@campus.edu',
      password: 'Password123',
    });
    assert.equal(login.data.data.user.email, 'teststudent@campus.edu');

    // Submit a lost item matching sample Found Wallet
    const createdLost = await dispatchLocalRequest('POST', '/items/lost', {
      itemName: 'Brown Leather Wallet',
      category: 'Wallet / Purse',
      description: 'Bifold brown leather wallet lost near main auditorium lobby.',
      lostDate: '2026-12-10',
      lostLocation: 'Main Auditorium Lobby',
    });
    const lostId = createdLost.data.data.item._id;
    assert.equal(createdLost.data.data.item.status, 'matched');

    const matchRes = await dispatchLocalRequest('POST', '/matches/compare', {
      itemId: lostId,
      itemType: 'lost',
      threshold: 0.4,
    });
    assert.ok(matchRes.data.data.matches.length >= 1);
    const top = matchRes.data.data.matches[0];
    assert.equal(top.matchStatus, 'Match Found');
    assert.ok(top.combinedScore >= 0.75);
  });

  it('scores identical/similar items higher than unrelated items', () => {
    const lost = {
      itemName: 'Silver Dorm Keys',
      category: 'Keys',
      description: 'Set of two silver hostel keys on blue keychain',
      lostLocation: 'Hostel Block A',
    };
    const similarFound = {
      itemName: 'Dorm Room Silver Keys',
      category: 'Keys',
      description: 'Two silver keys with blue keychain found at Block A',
      foundLocation: 'Hostel Block A Entrance',
    };
    const unrelatedFound = {
      itemName: 'Red Umbrella',
      category: 'Other',
      description: 'Foldable red umbrella',
      foundLocation: 'Sports Complex',
    };

    const s1 = computeItemMatchScore(lost, similarFound);
    const s2 = computeItemMatchScore(lost, unrelatedFound);
    assert.ok(s1.combinedScore > s2.combinedScore);
    assert.ok(s1.combinedScore >= 0.5);
  });
});
