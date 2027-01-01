import {BttyDeliveryService} from '../src/delivery/delivery.service';
import {telegramPlan} from '@gitroom/helpers/utils/telegram-plan';

jest.mock('@gitroom/nestjs-libraries/database/prisma/prisma.service',()=>({PrismaService:class{}}),{virtual:true});
jest.mock('../src/delivery/review.service',()=>({BttyReviewService:class{}}));
jest.mock('../src/delivery/snapshots.service',()=>({conflict:(code:string)=>Error(code)}));
jest.mock('../src/delivery/write-lock',()=>({lockContent:async()=>undefined}));

// The same journal survives a simulated worker restart. Only the transport
// and the database boundary are substituted; the state transitions are real.
function scheduled(failure?:string,additional=false) {
  let now = new Date('2026-01-01T10:00:00Z');
  const media=Array.from({length:10},(_,i)=>({mime:'image/jpeg',position:i}));
  const plan=telegramPlan(media,'Т'.repeat(3000)).steps;
  const command:any={id:'c',mode:'TELEGRAM',status:'EXECUTING',leaseUntil:new Date(+now+180000),
    claimToken:'token',organizationId:'org',publicationId:'p',contentItemId:'material',
    recipientKey:'telegram:account',platformKey:'telegram'};
  const attempt:any={id:'attempt',commandId:command.id,claimToken:command.claimToken,status:'STARTED',resultSource:'TELEGRAM_API'};
  const claim={id:command.id,attemptId:attempt.id,token:command.claimToken};
  const events:any[]=[];
  const tx:any={
    $queryRaw:async()=>[{until:events.find(e=>e.details.retryAt)?.details.retryAt}],
    bttyDispatchCommand:{
      findUnique:async()=>command,findUniqueOrThrow:async()=>command,
      findMany:async({where}:any)=>where.status===command.status?[command]:[],
      update:async({data}:any)=>{
        if(command.status==='EXECUTING' && !['SENT','FAILED_SAFE','UNKNOWN','BLOCKED'].includes(data.status))
          throw Error('BTTY_COMMAND_STATE_CONFLICT');
        return Object.assign(command,data);
      },
    },
    bttyDispatchAttempt:{
      findUniqueOrThrow:async()=>attempt,findFirst:async()=>attempt,
      update:async({data}:any)=>Object.assign(attempt,data),
    },
    bttyActionEvent:{findMany:async({where}:any)=>events.filter(e=>e.action==='TELEGRAM_PART_SENT'
      && e.details.attemptId===where.details.equals)},
  };
  const db={...tx,$transaction:async(fn:any)=>fn(tx)};
  const send=jest.fn(async(_token,_payload,_org,_media,step)=>{
    if(step.start===10 && failure) {
      if(failure==='timeout')throw Error('timeout');
      if(failure==='503')return {outcome:'UNKNOWN',errorCode:'BTTY_UNKNOWN_EXTERNAL_RESULT'};
      return {outcome:'FAILED_SAFE',errorCode:'BTTY_TELEGRAM_'+failure,
        ...(failure==='BUSY'?{retryAfter:30}:{})};
    }
    const messageIds=Array.from({length:Math.max(step.count,1)},(_,i)=>100+step.start+i);
    return {outcome:'SENT',messageIds,externalId:String(messageIds[0]),remoteUrl:'https://t.me/test/'+messageIds[0]};
  });
  const effect=jest.fn(async(_token,_payload,action,id)=>action==='pin'
    ? {outcome:'FAILED',errorCode:'BTTY_TELEGRAM_RIGHTS'} : {outcome:'SENT',messageId:99});
  const snapshots={
    telegram:{send,effect},human:async()=>{},publication:async()=>({id:'p'}),
    gate:async()=>({telegram:{payload:{plan,...(additional?{pin:true,discussionId:'-1005'}:{})},media},snapshot:{platform:'telegram',target:command}}),
    event:async(_tx:any,_org:string,_actor:string,action:string,details:any)=>events.push({action,details}),
  };
  const worker=()=>new BttyDeliveryService(db as any,{} as any,snapshots as any,{now:()=>now},{} as any);
  return {worker,claim,command,attempt,events,send,effect,advance:(ms=181000)=>{now=new Date(+now+ms);}};
}

test('failed pin and successful discussion reply never repeat the main post',async()=>{
  const {worker,claim,command,events,send,effect}=scheduled(undefined,true);
  await worker().execute(claim);
  await worker().execute(claim);
  expect(command.status).toBe('SENT');
  expect(send).toHaveBeenCalledTimes(2);
  expect(effect.mock.calls.map(call=>call.slice(2))).toEqual([['pin',100],['comment',100]]);
  expect(events.filter(e=>e.action==='TELEGRAM_ACTION').map(e=>e.details.outcome)).toEqual(['FAILED','SENT']);
  expect(events.at(-1).details.messageIds).toEqual(Array.from({length:11},(_,i)=>100+i));
  expect(events.at(-1).details.telegramActions).toEqual([
    {action:'pin',outcome:'FAILED',errorCode:'BTTY_TELEGRAM_RIGHTS'},
    {action:'comment',outcome:'SENT',messageId:99},
  ]);
});

test('a worker crash after delivery leaves the publication sent and the actions uncertain',async()=>{
  const {worker,claim,command,events,send,effect}=scheduled(undefined,true);
  effect.mockRejectedValueOnce(Error('timeout'));
  await worker().execute(claim);
  await worker().execute(claim);
  expect(command.status).toBe('SENT');
  expect(send).toHaveBeenCalledTimes(2);
  expect(effect).toHaveBeenCalledTimes(1);
  expect(events.at(-1).details.telegramActions.map((a:any)=>a.outcome)).toEqual(['UNKNOWN','UNKNOWN']);
});

test('compound dispatch commits each part, preserves every ID and rejects replay',async()=>{
  const {worker,claim,command,events,send}=scheduled();
  await worker().execute(claim);
  await worker().execute(claim);
  expect(command.status).toBe('SENT');
  expect(send.mock.calls.map(call=>call[4].method)).toEqual(['sendMediaGroup','sendMessage']);
  expect(events.map(e=>e.action)).toEqual(['TELEGRAM_PART_SENT','DISPATCH_SENT']);
  expect(events[1].details.messageIds).toEqual(Array.from({length:11},(_,i)=>100+i));
});

test.each(['REJECTED','ACCESS','BUSY','503','timeout'])('failure %s after 10 photos is visible and never retried',async failure=>{
  const {worker,claim,command,attempt,events,send}=scheduled(failure);
  await worker().execute(claim);
  await worker().execute(claim);
  expect(send).toHaveBeenCalledTimes(2);
  expect(command.status).toBe('UNKNOWN');
  expect(attempt.retryStatus).toBe('RECONCILE_REQUIRED');
  expect(events[1].action).toBe('DISPATCH_UNKNOWN');
  expect(events[1].details.messageIds).toEqual([100,101,102,103,104,105,106,107,108,109]);
  if(failure==='BUSY')expect(events[1].details.retryAt).toBe('2026-01-01T10:00:30.000Z');
});

test('the last confirmed part renews the lease without changing the executing command',async()=>{
  const {worker,claim,command,events,send,advance}=scheduled();
  const original=command.leaseUntil;
  advance(120000);
  events.push({action:'TELEGRAM_PART_SENT',details:{attemptId:claim.attemptId,index:0,
    leaseUntil:'2026-01-01T10:05:00.000Z',messageIds:[1,2,3,4,5,6,7,8,9,10]}});
  advance(61000);
  await worker().recoverExpired();
  expect(command.leaseUntil).toBe(original);
  expect(command.status).toBe('EXECUTING');
  await worker().execute(claim);
  expect(send).not.toHaveBeenCalled();
  advance(120000);
  await worker().recoverExpired();
  expect(command.status).toBe('UNKNOWN');
  expect(events[1].details.messageIds).toEqual(events[0].details.messageIds);
});

test('restart after a durable part does not replay the published prefix',async()=>{
  const {worker,claim,command,events,send,advance}=scheduled();
  events.push({action:'TELEGRAM_PART_SENT',details:{attemptId:claim.attemptId,index:0,messageIds:[1,2,3,4,5,6,7,8,9,10]}});
  await worker().execute(claim);
  advance();
  await worker().recoverExpired();
  expect(command.status).toBe('UNKNOWN');
  expect(events[1].details.messageIds).toEqual(events[0].details.messageIds);
  expect(send).not.toHaveBeenCalled();
});

test('S15 a new command in the same channel respects the previous retry interval',async()=>{
  const {worker,claim,command,attempt,events,send}=scheduled('BUSY');
  await worker().execute(claim);
  expect(command.status).toBe('UNKNOWN');
  const next={id:'next',token:'new-token',attemptId:'second'};
  Object.assign(command,{id:next.id,status:'EXECUTING',claimToken:next.token,leaseUntil:new Date('2026-01-01T10:03:00Z')});
  Object.assign(attempt,{commandId:next.id,id:next.attemptId,claimToken:next.token,status:'STARTED'});
  await worker().execute(next);
  expect(command.status).toBe('FAILED_SAFE');
  expect(events[2].details.retryAt).toBe('2026-01-01T10:00:30.000Z');
  expect(send).toHaveBeenCalledTimes(2);
});