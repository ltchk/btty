import {getTimezone,inTimezone} from '../../../apps/frontend/src/components/layout/set.timezone';
describe('Postiz calendar viewing-zone adapter',()=>{
 test('an instant changes its display zone without changing its identity or profile zone',()=>{
  const profile=getTimezone(),date=inTimezone('2027-01-03T15:00:00Z','Europe/Moscow');
  expect(date.format('YYYY-MM-DD HH:mm')).toBe('2027-01-03 18:00');
  expect(date.valueOf()).toBe(Date.parse('2027-01-03T15:00:00Z'));expect(getTimezone()).toBe(profile);
 });
 test('wall-clock calendar cells use the chosen IANA zone at midnight',()=>{
  expect(inTimezone('2027-01-03T15:00','Europe/Moscow').toISOString()).toBe('2027-01-03T12:00:00.000Z');
  expect(inTimezone('2027-01-03T15:00','Europe/Moscow').startOf('day').toISOString()).toBe('2027-01-02T21:00:00.000Z');
 });
 test('both autumn instants remain distinct while displaying the same wall clock',()=>{
  const a=inTimezone('2027-10-31T00:30:00Z','Europe/Berlin'),b=inTimezone('2027-10-31T01:30:00Z','Europe/Berlin');
  expect(a.format('HH:mm')).toBe('02:30');expect(b.format('HH:mm')).toBe('02:30');expect(b.valueOf()-a.valueOf()).toBe(3600000);
 });
});
