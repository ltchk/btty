jest.mock('@gitroom/frontend/components/layout/set.timezone',()=>({getTimezone:()=> 'UTC'}));
import {zonedISO,zonedAlternatives,localInput} from '../../../apps/frontend/src/components/btty/time';
describe('local calendar plans preserve explicit IANA offsets',()=>{
 test('ordinary time is represented by one exact instant',()=>{
  expect(zonedAlternatives('2027-01-03T15:00','Europe/Moscow')).toEqual(['2027-01-03T15:00:00+03:00']);
 });
 test('nonexistent spring hours are rejected rather than silently shifted',()=>{
  expect(()=>zonedISO('2027-03-28T02:30','Europe/Berlin')).toThrow();
 });
 test('both occurrences of an autumn hour round trip to the chosen local time',()=>{
  const choices=zonedAlternatives('2027-10-31T02:30','Europe/Berlin');
  expect(choices).toEqual(['2027-10-31T02:30:00+02:00','2027-10-31T02:30:00+01:00']);
  expect(choices.map(v=>localInput(v,'Europe/Berlin'))).toEqual(['2027-10-31T02:30','2027-10-31T02:30']);
 });
 test('half-hour daylight changes also expose both choices',()=>{
  expect(zonedAlternatives('2027-04-04T01:45','Australia/Lord_Howe')).toEqual(['2027-04-04T01:45:00+11:00','2027-04-04T01:45:00+10:30']);
 });
});
