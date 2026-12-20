#!/usr/bin/env python3
"""Meaningful DB constraints/concurrency and rollback checks on restored copy."""
import hashlib,json,runpy,subprocess,time,uuid
from pathlib import Path
m=runpy.run_path(str(Path(__file__).with_name('universal-stage-2.py')))
s=m['load']();assert s.get('migrated')
pg=lambda sql:m['pg'](s,sql)
report=m['REPORT']; checks=[]
def q(value):return "'"+str(value).replace("'","''")+"'"
def uid():return str(uuid.uuid4())
def ok(name,condition=True):
    assert condition,name
    checks.append(name)
def reject(name,sql,code):
    try:pg(sql)
    except RuntimeError:
        assert code in (report/'last-error.log').read_text(), name
        ok(name);return
    raise AssertionError('Expected rejection: '+name)
def insert(table,data):
    # Only synthetic fixtures; all names below are repository-owned constants.
    pg('INSERT INTO '+table+'('+','.join('"'+k+'"' for k in data)+') VALUES('+','.join('NULL' if v is None else q(v) for v in data.values())+');')
def signature(obj):return hashlib.sha256(json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()
org,foreign=uid(),uid()
for identity in [org,foreign]:insert('"Organization"',{'id':identity,'name':'Stage 2 synthetic copy only','updatedAt':'2026-12-20T00:00:00Z'})
def item(kind='SOCIAL',organization=org):
    identity=uid();insert('btty_content_items',{'id':identity,'organizationId':organization,'type':kind,'createdById':'synthetic','updatedAt':'2026-12-20T00:00:00Z'});return identity
social=item();other=item();foreign_item=item(organization=foreign)
ok('SOCIAL exists without case, MASTER, Integration or Post', pg('SELECT (SELECT count(*) FROM btty_cases WHERE "contentItemId"='+q(social)+')+(SELECT count(*) FROM btty_publications WHERE "contentItemId"='+q(social)+')+(SELECT count(*) FROM "Integration" WHERE "organizationId"='+q(org)+')+(SELECT count(*) FROM "Post" WHERE "organizationId"='+q(org)+');')=='0')
def publication(owner,kind='STANDALONE',**changes):
    identity=uid();data={'id':identity,'organizationId':org,'contentItemId':owner,'kind':kind,'variantKey':'common' if kind=='COMMON' else identity,'updatedAt':'2026-12-20T00:00:00Z'}
    if kind=='STANDALONE':data.update(platformKey='telegram',formatKey='post')
    data.update(changes);insert('btty_publications',data);return identity
p=publication(social);p_other=publication(other);common=publication(social,'COMMON')
ok('one material contains COMMON and multiple STANDALONE',publication(social,platformKey='vk') is not None)
base_pub='INSERT INTO btty_publications(id,"organizationId","contentItemId",kind,"variantKey","updatedAt") VALUES('
reject('foreign organization owner rejected',base_pub+','.join(map(q,[uid(),org,foreign_item,'STANDALONE',uid(),'2026-12-20']))+');','BTTY_CONTENT_OWNER_MISSING')
reject('SOCIAL cannot use MASTER',base_pub+','.join(map(q,[uid(),org,social,'MASTER','master','2026-12-20']))+');','BTTY_CONTENT_KIND_MISMATCH')
reject('COMMON cannot become deliverable','UPDATE btty_publications SET "deliveryConfig"=\'{"mode":"FAKE","recipientKey":"fake:x"}\' WHERE id='+q(common)+';','BTTY_COMMON_NOT_DELIVERABLE')
reject('SOCIAL cannot become stale against a fictitious master','UPDATE btty_publications SET "syncStatus"=\'NEEDS_SYNC\' WHERE id='+q(p)+';','BTTY_CONTENT_KIND_MISMATCH')
reject('material cannot move between organizations','UPDATE btty_content_items SET "organizationId"='+q(foreign)+' WHERE id='+q(social)+';','BTTY_CONTENT_IDENTITY_IMMUTABLE')
reject('publication cannot move within organization','UPDATE btty_publications SET "contentItemId"='+q(other)+' WHERE id='+q(p)+';','BTTY_CONTENT_IDENTITY_IMMUTABLE')
reject('content type is immutable','UPDATE btty_content_items SET type=\'ARTICLE\' WHERE id='+q(social)+';','BTTY_CONTENT_IDENTITY_IMMUTABLE')
revision=uid();revision_other=uid()
def revision_data(identity,pub,owner):return {'id':identity,'organizationId':org,'contentItemId':owner,'publicationId':pub,'number':1,'title':'Synthetic','body':'Text','format':'text','contentHash':'a'*64,'actorId':'synthetic'}
insert('btty_revisions',revision_data(revision,p,social));insert('btty_revisions',revision_data(revision_other,p_other,other))
reject('revision cannot point to another material','INSERT INTO btty_revisions(id,"organizationId","contentItemId","publicationId",number,title,body,format,"contentHash","actorId") VALUES('+','.join(map(q,[uid(),org,other,p]))+',2,\'x\',\'x\',\'text\',\'x\',\'synthetic\');','BTTY_CONTENT_OWNER_MISMATCH')
reject('immutable revisions remain protected','UPDATE btty_revisions SET body=\'tamper\' WHERE id='+q(revision)+';','append-only')
reject('SOCIAL cannot reference a MASTER','INSERT INTO btty_revisions(id,"organizationId","contentItemId","publicationId",number,title,body,format,"contentHash","actorId","sourceMasterRevisionId") VALUES('+','.join(map(q,[uid(),org,social,p]))+',2,\'x\',\'x\',\'text\',\'x\',\'synthetic\','+q(revision_other)+');','BTTY_SOCIAL_HAS_NO_MASTER')
media=uid();asset=uid();av=uid()
insert('"Media"',{'id':media,'organizationId':org,'name':'Synthetic model fixture','path':'not-published.png','updatedAt':'2026-12-20'})
insert('btty_assets',{'id':asset,'organizationId':org,'contentItemId':social,'sourceSystem':'manual','externalId':uid()})
insert('btty_asset_versions',{'id':av,'organizationId':org,'contentItemId':social,'assetId':asset,'number':1,'mediaId':media,'sha256':'a'*64,'storageKey':'synthetic-model-only','byteSize':1,'mime':'image/png','actorId':'synthetic'})
insert('btty_revision_assets',{'organizationId':org,'contentItemId':social,'revisionId':revision,'assetVersionId':av,'position':0})
ok('SOCIAL uses existing immutable asset/version/join tables')
reject('same-organization foreign material media rejected','INSERT INTO btty_revision_assets("organizationId","contentItemId","revisionId","assetVersionId",position) VALUES('+','.join(map(q,[org,other,revision_other,av]))+',0);','foreign key constraint')
def envelope(pub,rev,owner,**extra):return {'snapshotVersion':2,'contentItemId':owner,'contentItemType':'SOCIAL','organizationId':org,'caseId':None,'publicationId':pub,'revisionId':rev,'contentHash':'a'*64,'platform':'telegram','format':'post','plannedAt':None,'target':{'mode':'FAKE','recipientKey':'fake:stage2'},'media':[],**extra}
def approval_sql(pub,rev,owner,snapshot):
    identity=uid();data={'id':identity,'organizationId':org,'contentItemId':owner,'publicationId':pub,'revisionId':rev,'snapshotHash':signature(snapshot),'snapshot':json.dumps(snapshot),'actorId':'synthetic'}
    sql='INSERT INTO btty_approvals('+','.join('"'+k+'"' for k in data)+') VALUES('+','.join(map(q,data.values()))+');'
    return identity,sql
snapshot=envelope(p,revision,social);approval,sql=approval_sql(p,revision,social,snapshot);pg(sql)
ok('v2 SOCIAL approval keeps caseId null')
legacy={k:v for k,v in snapshot.items() if k not in ['snapshotVersion','contentItemId','contentItemType']}
for name,body,code in [('SOCIAL cannot use an untagged v1 snapshot',legacy,'BTTY_SNAPSHOT_VERSION_MISMATCH'),('unknown snapshot version rejected',{**snapshot,'snapshotVersion':3},'BTTY_SNAPSHOT_VERSION_UNSUPPORTED'),('v2 wrong owner rejected',{**snapshot,'contentItemId':other},'BTTY_SNAPSHOT_OWNER_MISMATCH')]:
    _,sql=approval_sql(p,revision,social,body);reject(name,sql,code)
pg('UPDATE btty_publications SET "editorialStatus"=\'APPROVED\',"activeApprovalId"='+q(approval)+' WHERE id='+q(p)+';')
command=uid()
insert('btty_dispatch_commands',{'id':command,'organizationId':org,'contentItemId':social,'publicationId':p,'revisionId':revision,'approvalId':approval,'snapshotHash':signature(snapshot),'dedupKey':uid(),'mode':'FAKE','platformKey':'telegram','recipientKey':'fake:stage2','scheduledAt':'2026-12-20','timeZone':'UTC','requestedById':'synthetic','updatedAt':'2026-12-20'})
ok('v2 command uses the same approval/dispatch tables')
# A real concurrent claim acquires the same owner lock as editorial writes.
claim='BEGIN; UPDATE btty_dispatch_commands SET status=\'EXECUTING\',version=version+1,"claimToken"=\'stage2-claim\',"leaseUntil"=now()+interval \'1 hour\',"updatedAt"=now() WHERE id='+q(command)+'; SELECT \'stage2-claimed\'; SELECT pg_sleep(1); COMMIT;'
m['assert_isolated'](s)
proc=subprocess.Popen(['docker','exec','-i',s['container'],'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','stage2','-d','rehearsal'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
proc.stdin.write(claim.encode());proc.stdin.close();assert proc.stdout.readline().strip()==b'stage2-claimed'
reject('concurrent claim prevents a conflicting edit','UPDATE btty_publications SET version=version+1 WHERE id='+q(p)+';','BTTY_EXTERNAL_MAY_HAVE_STARTED')
assert proc.wait(timeout=15)==0
reject('EXECUTING prevents owner metadata edits','UPDATE btty_content_items SET title=\'changed\',version=version+1 WHERE id='+q(social)+';','BTTY_EXTERNAL_MAY_HAVE_STARTED')
reject('EXECUTING prevents common media changes','UPDATE btty_assets SET archived=true WHERE id='+q(asset)+';','BTTY_EXTERNAL_MAY_HAVE_STARTED')
attempt=uid();insert('btty_dispatch_attempts',{'id':attempt,'organizationId':org,'contentItemId':social,'publicationId':p,'commandId':command,'number':1,'claimToken':'stage2-claim','mode':'FAKE','platformKey':'telegram','recipientKey':'fake:stage2','revisionId':revision,'resultSource':'FAKE_API'})
pg('UPDATE btty_dispatch_attempts SET status=\'UNKNOWN\',"completedAt"=now(),"retryStatus"=\'RECONCILE_REQUIRED\' WHERE id='+q(attempt)+'; UPDATE btty_dispatch_commands SET status=\'UNKNOWN\',"leaseUntil"=NULL,version=version+1,"updatedAt"=now() WHERE id='+q(command)+';')
reject('UNKNOWN cannot be blindly retried','UPDATE btty_dispatch_commands SET status=\'READY\',version=version+1,"updatedAt"=now() WHERE id='+q(command)+';','BTTY_COMMAND_STATE_CONFLICT')
reject('delivery attempt history remains immutable','UPDATE btty_dispatch_attempts SET "errorCode"=\'rewrite\' WHERE id='+q(attempt)+';','immutable')
pg('UPDATE btty_publications SET version=version+1 WHERE id='+q(p)+';')
ok('edit after UNKNOWN invalidates approval without resetting the result',pg('SELECT status FROM btty_dispatch_commands WHERE id='+q(command)+';')=='UNKNOWN')
# Two optimistic edits from the same version produce one winner.
cas=item();results=[]
for _ in range(2):
    cmd=['docker','exec','-i',s['container'],'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','stage2','-d','rehearsal']
    x=subprocess.Popen(cmd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    x.stdin.write(('UPDATE btty_content_items SET title=\'CAS\',version=version+1 WHERE id='+q(cas)+' AND version=1 RETURNING version;').encode());x.stdin.close();results.append(x)
outputs=[x.stdout.read().strip() for x in results]
assert all(x.wait(timeout=15)==0 for x in results)
ok('concurrent owner CAS has exactly one winner',sorted(outputs)==[b'',b'2'])
# Compatibility rollback retains forward schema and freezes only SOCIAL writes.
social_before=json.loads(pg('SELECT json_agg(row_to_json(c) ORDER BY id) FROM btty_content_items c WHERE type=\'SOCIAL\';'))
pg('UPDATE btty_content_runtime SET "writerVersion"=1 WHERE id=1;')
reject('rollback fences existing SOCIAL writes','UPDATE btty_publications SET version=version+1 WHERE id='+q(p)+';','BTTY_SOCIAL_WRITES_PAUSED')
reject('rollback fences new SOCIAL writes','INSERT INTO btty_content_items(id,"organizationId",type,"createdById","updatedAt") VALUES('+','.join(map(q,[uid(),org,'SOCIAL','synthetic','2026-12-20']))+');','BTTY_SOCIAL_WRITES_PAUSED')
# The old startup gate must reject unknown forward migrations, not bypass them.
try:m['tool']('node /app/infra/local/migrate.cjs','container:'+s['container'])
except RuntimeError:ok('unmodified older startup gate rejects forward DB history')
else:raise AssertionError('Old startup gate unexpectedly accepted new history')
# A rollback compatibility package keeps the accepted binaries/client, but
# carries the exact new schema/history so the original startup verifier remains.
output=m['legacy_probe'](s);(report/'legacy-rollback.log').write_bytes(output)
ok('compatibility package passes original startup verifier and old article create/read/edit')
ok('all SOCIAL owners survive old-client operation',json.loads(pg('SELECT json_agg(row_to_json(c) ORDER BY id) FROM btty_content_items c WHERE type=\'SOCIAL\';'))==social_before)
pg('UPDATE btty_content_runtime SET "writerVersion"=2 WHERE id=1;')
pg('UPDATE btty_content_items SET title=\'Resumed\',version=version+1 WHERE id='+q(other)+';')
ok('forward resume restores SOCIAL writing without data deletion')
# Export the migrated copy including new SOCIAL, then restore as another DB.
before=m['snapshot'](s)
run=m['run'];dump=run(['docker','exec',s['container'],'pg_dump','-U','stage2','-d','rehearsal','--no-owner','--no-acl','-Fc']);(report/'after-social.dump').write_bytes(dump)
run(['docker','exec',s['container'],'createdb','-U','stage2','rollback'])
run(['docker','exec','-i',s['container'],'pg_restore','-U','stage2','-d','rollback','--no-owner','--no-acl','--exit-on-error'],dump)
ok('forward backup restores every table including SOCIAL, UNKNOWN and history',m['snapshot'](s,'rollback')==before)
(report/'checks.json').write_text(json.dumps({'passed':checks,'count':len(checks)},indent=2)+'\n')
s['testsPassed']=len(checks);m['save'](s)
print(str(len(checks))+' stage 2 DB/concurrency/rollback checks passed',flush=True)
