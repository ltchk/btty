import { instant, previewSchema, targetSchema, planSchema, validatePlan } from '../src/delivery/contracts';
import { nextEffect } from '../src/delivery/schedule';
import { parse } from '../src/cases/contracts';
import { randomUUID } from 'crypto';
describe('D closed contracts and explicit time zones',()=>{
  const schedule={when:'SCHEDULE' as const,at:'2027-01-31T12:00:00+03:00',timeZone:'Europe/Moscow'};
  it('only accepts future deletion or one repeat rule with one ending',()=>{
    const repeat={unit:'month',interval:1};
    const deleteAt='2027-02-01T12:00:00+03:00';
    const read=(extra:object)=>validatePlan(parse(planSchema,{...schedule,...extra}));
    expect(read({deleteAt})).toBeDefined();
    expect(read({repeat})).toBeDefined();
    for (const bad of [{deleteAt,repeat},{when:'NOW',at:undefined,repeat},{deleteAt:schedule.at},
      {deleteAt:'2027-02-01T12:00:00Z'},{repeat:{...repeat,count:2,until:'2027-03-01'}},
      {repeat:{...repeat,interval:0}},{repeat:{...repeat,until:'2027-02-30'}}])
      expect(()=>read(bad)).toThrow();
  });
  it('anchors monthly repeats to the original day and stops after the chosen count or date',()=>{
    const plan={...schedule,repeat:{unit:'month' as const,interval:1,count:2}};
    const start=new Date(plan.at);
    expect(nextEffect('id',plan,1,start)?.dueAt).toBe('2027-02-28T09:00:00.000Z');
    expect(nextEffect('id',plan,2,start)?.dueAt).toBe('2027-03-31T09:00:00.000Z');
    expect(nextEffect('id',plan,3,start)).toBeUndefined();
    const until={...schedule,repeat:{unit:'month' as const,interval:1,until:'2027-02-28'}};
    expect(nextEffect('id',until,1,start)).toBeDefined();
    expect(nextEffect('id',until,2,start)).toBeUndefined();
    expect(nextEffect('id',plan,1,new Date('2027-03-01'))?.number).toBe(2);
  });
  it('preserves local hours across a daylight saving change',()=>{
    const plan={when:'SCHEDULE' as const,at:'2027-03-13T12:00:00-05:00',timeZone:'America/New_York',
      repeat:{unit:'day' as const,interval:1}};
    expect(nextEffect('id',plan,1,new Date(plan.at))?.dueAt).toBe('2027-03-14T16:00:00.000Z');
  });
  it('accepts only fake/manual targets, never native social credentials',()=>{
    expect(parse(targetSchema,{mode:'FAKE',recipientKey:'fake:local'}).mode).toBe('FAKE');
    for(const mode of ['telegram','REAL','WORDPRESS'])expect(()=>parse(targetSchema,{mode,recipientKey:'real'})).toThrow();
    expect(()=>parse(targetSchema,{mode:'FAKE',recipientKey:'fake:local',token:'forged'})).toThrow();
  });
  it('requires explicit offsets that agree with the IANA zone',()=>{
    expect(instant({at:'2026-12-14T15:00:00+03:00',timeZone:'Europe/Moscow'}).toISOString()).toBe('2026-12-14T12:00:00.000Z');
    expect(()=>instant({at:'2026-12-14T15:00:00Z',timeZone:'Europe/Moscow'})).toThrow();
    expect(()=>parse(previewSchema,{purpose:'DISPATCH',selection:{kind:'SELECTED',publicationIds:[randomUUID()]},plans:[{publicationId:randomUUID(),when:'SCHEDULE',at:'2026-12-14T15:00:00',timeZone:'UTC'}]})).toThrow();
  });
  it('rejects approval powers or workspace IDs in a preview payload',()=>{
    const base={purpose:'APPROVE',selection:{kind:'SELECTED',publicationIds:[randomUUID()]}};
    for(const field of ['organizationId','actorId','approve','send','state'])expect(()=>parse(previewSchema,{...base,[field]:'forged'})).toThrow();
  });
  it('accepts a content selection with a shared schedule and explicit individual overrides',()=>{
    const p=parse(previewSchema,{purpose:'DISPATCH',selection:{kind:'ALL_CURRENT_CONTENT',contentItemId:randomUUID()},schedule:{when:'SCHEDULE',at:'2027-01-03T12:00:00Z'},plans:[{publicationId:randomUUID(),when:'NOW'}]});
    expect(p.schedule?.timeZone).toBe('UTC');expect(p.plans?.[0].when).toBe('NOW');
  });
  it('resolves both fall-back instants and rejects a nonexistent spring-forward offset',()=>{
    expect(instant({at:'2027-11-07T01:30:00-04:00',timeZone:'America/New_York'}).toISOString()).toBe('2027-11-07T05:30:00.000Z');
    expect(instant({at:'2027-11-07T01:30:00-05:00',timeZone:'America/New_York'}).toISOString()).toBe('2027-11-07T06:30:00.000Z');
    expect(()=>instant({at:'2027-03-14T02:30:00-05:00',timeZone:'America/New_York'})).toThrow();
  });
});
