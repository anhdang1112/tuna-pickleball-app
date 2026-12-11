// Run: node --test tests/sync.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const Sync = require('../sync.js');

const G = 'g1';
const serverRows = () => ({
  group: { id: G, name: 'Nhóm', invite_code: 'abc', settings: { k: 32 } },
  members: [
    { id: 'a', group_id: G, user_id: 'u1', name: 'Tuna', role: 'admin', level: 'good', bank_bin: '970436', bank_account: '01', bank_name: 'A', active: true, created_at: '1' },
    { id: 'b', group_id: G, user_id: null, name: 'Minh', role: 'member', level: 'mid', bank_bin: null, bank_account: null, bank_name: null, active: true, created_at: '2' },
  ],
  sessions: [{ id: 's', group_id: G, play_date: '2026-11-28', venue: null, outdoor: false, booker_id: 'a', created_at: '1' }],
  session_attendees: [
    { session_id: 's', member_id: 'b', group_id: G, arrived_at: '2026-11-28T08:05:00', paid_at: null },
    { session_id: 's', member_id: 'a', group_id: G, arrived_at: '2026-11-28T08:00:00', paid_at: 'x' },
  ],
  expenses: [{ id: 'e', session_id: 's', group_id: G, label: 'Tiền sân', amount: 200000, created_at: '1' }],
  matches: [{ id: 'm', group_id: G, session_id: 's', format: 'singles', score_a: 11, score_b: 7, game_to: 11, winner: 'A', played_at: '2026-11-28T08:20:00' }],
  match_players: [
    { match_id: 'm', member_id: 'b', group_id: G, team: 'B', slot: 0 },
    { match_id: 'm', member_id: 'a', group_id: G, team: 'A', slot: 0 },
  ],
});

test('hydrate builds the app model', () => {
  const db = Sync.hydrate(serverRows(), { k: 10, kNew: 40 });
  assert.equal(db.settings.k, 32);
  assert.equal(db.settings.kNew, 40);
  assert.equal(db.group.inviteCode, 'abc');
  assert.deepEqual(db.sessions[0].attendees.map((a) => a.id), ['a', 'b']);
  assert.equal(db.sessions[0].paid.a, 'x');
  assert.deepEqual([db.matches[0].teamA, db.matches[0].teamB], [['a'], ['b']]);
  assert.equal(db.members[0].bank.bin, '970436');
});

test('round trip produces no changes', () => {
  const db = Sync.hydrate(serverRows(), {});
  const d = Sync.diff(Sync.flatten(db), Sync.flatten(JSON.parse(JSON.stringify(db))));
  assert.ok(Sync.isEmpty(d));
});

test('diff finds inserts, updates and deletes', () => {
  const db = Sync.hydrate(serverRows(), {});
  const before = Sync.flatten(db);
  db.sessions[0].paid.b = 'now';                              // update attendee
  db.sessions[0].expenses.push({ id: 'e2', label: 'Nước', amount: 30000 }); // insert expense
  db.matches[0].teamB = ['a']; db.matches[0].teamA = ['b'];   // swap sides -> two player updates
  db.members = db.members.filter((m) => m.id !== 'b' || true);
  db.sessions[0].attendees = db.sessions[0].attendees.filter((a) => a.id !== 'b'); // delete attendee
  const d = Sync.diff(before, Sync.flatten(db));
  assert.equal(d.inserts.expenses.length, 1);
  assert.equal(d.updates.match_players.length, 2);
  assert.equal(d.deletes.session_attendees[0].member_id, 'b');
  assert.ok(!d.updates.groups);
});

test('closing a session survives a round trip and shows up as a session update', () => {
  const rows = serverRows();
  rows.sessions[0].closed_at = '2026-11-28T10:00:00Z';
  rows.sessions[0].closed_by = 'a';
  const db = Sync.hydrate(rows, {});
  assert.equal(db.sessions[0].closedAt, '2026-11-28T10:00:00Z');
  assert.equal(db.sessions[0].closedBy, 'a');
  const before = Sync.flatten(db);
  db.sessions[0].closedAt = null; db.sessions[0].closedBy = null; // admin reopens
  const d = Sync.diff(before, Sync.flatten(db));
  assert.equal(d.updates.sessions.length, 1);
  assert.equal(d.updates.sessions[0].closed_at, null);
});
