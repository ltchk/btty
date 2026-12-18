#!/usr/bin/env python3
"""Verify accepted B/C data and D journal/approval/scheduled intent after full restart."""
import hashlib,json,subprocess,urllib.request
import database as db
r=db.ROOT/'.local/reports/stage-e'
proof=json.loads((r/'accepted-d-proof.json').read_text());oldB=json.loads((r/'accepted-b-proof.json').read_text());oldC=json.loads((r/'accepted-c-proof.json').read_text())
script=r"""
const assert=require('node:assert/strict'),{PrismaClient}=require('@prisma/client'),{sign}=require('jsonwebtoken'),fs=require('fs'),crypto=require('crypto');const db=new PrismaClient();
const proof=PROOF,e=EPROOF,demo=DEMO,b=B,c=C;
(async()=>{
const bc=await db.bttyCase.findUniqueOrThrow({where:{id:b.caseId}});assert.equal(bc.version,b.caseVersion);
const bm=await db.bttyPublication.findUniqueOrThrow({where:{organizationId_caseId_variantKey:{organizationId:bc.organizationId,caseId:b.caseId,variantKey:'master'}}});assert.equal(bm.version,b.masterVersion);
assert.equal((await db.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:bc.organizationId,publicationId:bm.id,number:bm.version}}})).contentHash,b.masterHash);
const cp=await db.bttyPublication.findUniqueOrThrow({where:{id:c.publicationId}});assert.equal(cp.version,c.version);
assert.equal((await db.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:cp.organizationId,publicationId:cp.id,number:cp.version}}})).contentHash,c.hash);
const asset=await db.bttyAssetVersion.findUniqueOrThrow({where:{id:c.assetVersionId}});assert.equal(crypto.createHash('sha256').update(fs.readFileSync('/btty-assets/'+asset.storageKey)).digest('hex'),c.sha256);
const sent=await db.bttyDispatchCommand.findUniqueOrThrow({where:{id:proof.sentCommandId},include:{attempts:true}});assert.equal(sent.status,'SENT');assert.equal(sent.revisionId,proof.sentRevisionId);assert.equal(sent.attempts.length,1);
const manual=await db.bttyDispatchCommand.findUniqueOrThrow({where:{id:proof.manualCommandId},include:{attempts:true}});assert.equal(manual.status,'MANUAL_RECORDED');assert.equal(manual.attempts[0].resultSource,'USER_CONFIRMATION');
const unknown=await db.bttyDispatchCommand.findUniqueOrThrow({where:{id:proof.unknownCommandId},include:{attempts:true}});assert.equal(unknown.status,'UNKNOWN');assert.equal(unknown.attempts.length,1);assert.equal(unknown.attempts[0].retryStatus,'RECONCILE_REQUIRED');
const retried=await db.bttyDispatchCommand.findUniqueOrThrow({where:{id:proof.retryCommandId},include:{attempts:{orderBy:{number:'asc'}}}});assert.equal(retried.status,'SENT');assert.equal(retried.attempts.length,2);assert.equal(retried.attempts[0].status,'FAILED_SAFE');assert.equal(retried.attempts[1].status,'SENT');
for(const id of proof.scheduledCommands){const cmd=await db.bttyDispatchCommand.findUniqueOrThrow({where:{id},include:{approval:true,attempts:true,publication:true}});assert.equal(cmd.status,'READY');assert.equal(cmd.scheduledAt.getUTCFullYear(),2030);assert.equal(cmd.attempts.length,0);assert.equal(cmd.publication.activeApprovalId,cmd.approvalId);assert.equal(cmd.approval.snapshotHash,cmd.snapshotHash);}
assert.equal(await db.post.count({where:{organizationId:proof.organizationId}}),0);assert.equal(await db.integration.count({where:{organizationId:proof.organizationId}}),0);
const ep=await db.bttyPublication.findUniqueOrThrow({where:{id:e.publicationId}});assert.equal(ep.version,e.version);
assert.equal((await db.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:ep.organizationId,publicationId:ep.id,number:ep.version}}})).contentHash,e.hash);
assert.ok(await db.bttyRevision.findUniqueOrThrow({where:{id:e.sentRevisionId}}));
const dc=await db.bttyCase.findUniqueOrThrow({where:{id:demo.caseId}});assert.ok(dc.title.includes('Демо'));
assert.equal(await db.bttyPublication.count({where:{caseId:demo.caseId,kind:'DERIVED'}}),7);
for(const id of Object.values(demo.assets)){const v=await db.bttyAssetVersion.findUniqueOrThrow({where:{id}});assert.equal(crypto.createHash('sha256').update(fs.readFileSync('/btty-assets/'+v.storageKey)).digest('hex'),v.sha256);}
const user=await db.userOrganization.findFirstOrThrow({where:{organizationId:proof.organizationId,role:'SUPERADMIN',user:{email:{endsWith:'@btty-test.invalid'}}}});
process.stdout.write(JSON.stringify({privateToken:sign({id:user.userId},process.env.JWT_SECRET,{expiresIn:'5m'}),acceptedBPreserved:true,acceptedCPreserved:true,sentRevisionPreserved:true,unknownNotRetried:true,manualSourcePreserved:true,safeRetryHistoryPreserved:true,scheduledCommands:proof.scheduledCommands.length,noNativePostOrChannelCreated:true}));
})().catch(()=>process.exitCode=1).finally(()=>db.$disconnect());
""".replace('EPROOF',json.dumps(json.loads((r/'persistence-proof.json').read_text()))).replace('DEMO',json.dumps(json.loads((r/'demo-proof.json').read_text()))).replace('PROOF',json.dumps(proof)).replace('b=B,c=C','b='+json.dumps(oldB)+',c='+json.dumps(oldC))
x=subprocess.run(db.COMPOSE+['exec','-T','app','node','-'],input=script,text=True,capture_output=True,timeout=60)
if x.returncode:raise SystemExit('D persistence failed; private output withheld')
result=json.loads(x.stdout);token=result.pop('privateToken')
env=dict(line.split('=',1) for line in (db.ROOT/'.secrets/dev.env').read_text().splitlines() if line and not line.startswith('#'))
origin=env['BTTY_ORIGIN'].rstrip('/');assert origin.startswith('http://127.0.0.1:')
headers={'Cookie':'auth='+token+'; showorg='+proof['organizationId']}
for id in [proof['sentCommandId'],proof['unknownCommandId'],proof['manualCommandId'],*proof['scheduledCommands']]:
 with urllib.request.urlopen(urllib.request.Request(origin+'/api/btty/v1/dispatch/'+id,headers=headers),timeout=30) as response:
  value=json.load(response);assert value['id']==id
result['authenticatedJournalRead']=True
(r/'persistence-checks.json').write_text(json.dumps(result)+'\n')
print('E edited head/demo media, B/C data, D approvals/intents/attempts/manual/UNKNOWN and authenticated journal after restart: PASS')
