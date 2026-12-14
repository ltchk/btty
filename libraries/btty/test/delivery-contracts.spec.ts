import { instant, previewSchema, targetSchema } from '../src/delivery/contracts';
import { parse } from '../src/cases/contracts';
import { randomUUID } from 'crypto';
describe('D closed contracts and explicit time zones',()=>{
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
});
