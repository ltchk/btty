#!/usr/bin/env python3
"""Check accepted B data, exact C working revision/history and private bytes after restart."""
import hashlib
import urllib.request
import json
import subprocess
import database as db
report=db.ROOT/'.local/reports/stage-c'
proof=json.loads((report/'persistence-proof.json').read_text())
old=json.loads((report/'accepted-b-proof.json').read_text())
script=r"""
const assert=require('node:assert/strict'),{PrismaClient}=require('@prisma/client'),fs=require('fs'),crypto=require('crypto'),{sign}=require('jsonwebtoken');const db=new PrismaClient();
const expected=EXPECTED,old=OLD;
(async()=>{
const oldCase=await db.bttyCase.findUniqueOrThrow({where:{id:old.caseId}});assert.equal(oldCase.version,old.caseVersion);
const oldMaster=await db.bttyPublication.findUniqueOrThrow({where:{organizationId_caseId_variantKey:{organizationId:oldCase.organizationId,caseId:old.caseId,variantKey:'master'}}});assert.equal(oldMaster.version,old.masterVersion);
assert.equal((await db.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:oldCase.organizationId,publicationId:oldMaster.id,number:oldMaster.version}}})).contentHash,old.masterHash);
const p=await db.bttyPublication.findUniqueOrThrow({where:{id:expected.publicationId}});assert.equal(p.version,expected.version);
const r=await db.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:p.organizationId,publicationId:p.id,number:p.version}}});assert.equal(r.contentHash,expected.hash);assert.equal(r.content.media[0].assetVersionId,expected.assetVersionId);
assert.equal(await db.bttyRevision.count({where:{publicationId:p.id}}),6);
assert.equal(await db.bttySyncJob.count({where:{publicationId:p.id,status:{not:'PENDING'}}}),3);
const asset=await db.bttyAssetVersion.findUniqueOrThrow({where:{id:expected.assetVersionId}});assert.equal(crypto.createHash('sha256').update(fs.readFileSync('/btty-assets/'+asset.storageKey)).digest('hex'),expected.sha256);
assert.equal(await db.post.count({where:{organizationId:p.organizationId}}),0);assert.equal(await db.integration.count({where:{organizationId:p.organizationId}}),0);
const member=await db.userOrganization.findFirstOrThrow({where:{organizationId:p.organizationId,role:'SUPERADMIN',user:{email:{endsWith:'@btty-test.invalid'}}}});
process.stdout.write(JSON.stringify({privateSession:{organizationId:p.organizationId,token:sign({id:member.userId},process.env.JWT_SECRET,{expiresIn:'5m'})},acceptedBUnchanged:true,workingRevision:p.version,hashMatches:true,history:6,syncAudit:3,privateBytesMatch:true,noPostOrChannelCreated:true}));
})().catch(()=>process.exitCode=1).finally(()=>db.$disconnect());
""".replace('EXPECTED',json.dumps(proof)).replace('OLD',json.dumps(old))
r=subprocess.run(db.COMPOSE+['exec','-T','app','node','-'],input=script,text=True,capture_output=True,timeout=60)
if r.returncode: raise SystemExit('Persistence verification failed (private details withheld)')
result=json.loads(r.stdout)
session=result.pop('privateSession')
env=dict(line.split('=',1) for line in (db.ROOT/'.secrets/dev.env').read_text().splitlines() if line and not line.startswith('#'))
origin=env['BTTY_ORIGIN'].rstrip('/')
assert origin.startswith('http://127.0.0.1:')
headers={'Cookie':'auth='+session['token']+'; showorg='+session['organizationId']}
base=origin+'/api/btty/v1/cases/'+proof['caseId']
with urllib.request.urlopen(urllib.request.Request(base+'/publications/'+proof['publicationId'],headers=headers),timeout=30) as response:
    publication=json.load(response)
assert publication['version']==proof['version'] and publication['revision']['contentHash']==proof['hash']
with urllib.request.urlopen(urllib.request.Request(base+'/asset-versions/'+proof['assetVersionId']+'/download',headers=headers),timeout=30) as response:
    assert hashlib.sha256(response.read()).hexdigest()==proof['sha256']
result['authenticatedCReadAfterRestart']=True
result['authenticatedMediaDownloadAfterRestart']=True
(report/'persistence-checks.json').write_text(json.dumps(result)+'\n')
print('Accepted B data, C history/audit/private bytes and no Post/channel creation: PASS')
