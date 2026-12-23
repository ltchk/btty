// Read-only expectations from the isolated December fixtures. The independent
// UTC arithmetic catches accidental rendering of cell dates instead of commands.
import assert from 'node:assert/strict';
const origin = 'http://localhost:14037';
const session = await fetch(origin + '/preview', { redirect: 'manual' });
assert.equal(session.status, 302);
const cookie = session.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
const response = await fetch(origin + '/api/btty/v1/calendar?filter=all&limit=100&from=2026-12-01T00:00:00Z&to=2027-01-01T00:00:00Z', { headers: { cookie } });
assert.equal(response.status, 200);
const { rows } = await response.json();
assert(rows.length > 0);
const offsets = { UTC: 0, 'Europe/Moscow': 180, 'America/New_York': -300 };
const expected = rows.map(row => {
  assert.equal(row.mode, 'FAKE');
  const date = new Date(row.scheduledAt);
  assert.equal(date.getUTCFullYear(), 2026); assert.equal(date.getUTCMonth(), 11);
  return {
    title: row.revision.title || row.publication.contentItem.title || 'Без названия',
    instant: date.toISOString(),
    zones: Object.fromEntries(Object.entries(offsets).map(([zone, minutes]) => {
      const local = new Date(date.valueOf() + minutes * 60000).toISOString();
      return [zone, { day: local.slice(0, 10), time: local.slice(11, 16) }];
    })),
  };
});
assert.equal(new Set(expected.map(row => row.title)).size, expected.length);
console.log(JSON.stringify({ day: expected.map(row => row.instant.slice(0, 10)).sort()[0], rows: expected }, null, 2));
