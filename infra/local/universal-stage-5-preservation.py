#!/usr/bin/env python3
import hashlib,importlib.util,json,secrets,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];REPORT=ROOT/'.local/reports/universal-stage-5'
s=json.loads((REPORT/'state.json').read_text());assert s['restoreVerified'] and s['container'].startswith('btty-universal-stage5-')
def run(cmd,data=None):return subprocess.check_output(cmd,input=data,stderr=subprocess.PIPE,timeout=240)
def snapshot(db):
 return json.loads(run(['docker','exec','-i',s['container'],'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','stage2','-d',db],(ROOT/'infra/local/database-snapshot.sql').read_bytes()))
before=snapshot(s['database']);dump=run(['docker','exec',s['container'],'pg_dump','-U','stage2','-d',s['database'],'--no-owner','--no-acl','-Fc']);(REPORT/'final-forward.dump').write_bytes(dump)
target='stage5_verify_'+secrets.token_hex(4);run(['docker','exec',s['container'],'createdb','-U','stage2',target]);run(['docker','exec','-i',s['container'],'pg_restore','-U','stage2','-d',target,'--no-owner','--no-acl','--exit-on-error'],dump);assert snapshot(target)==before
spec=importlib.util.spec_from_file_location('stage5_readonly_proof',ROOT/'infra/local/database.py');db=importlib.util.module_from_spec(spec);spec.loader.exec_module(db)
original=json.loads((ROOT/'.local/backups/universal-stage-2-20261220T201846Z/manifest.json').read_text());working=db.snapshot('btty');changed=[name for name in working if working[name]!=original['snapshot'].get(name)]
assert set(changed)<= {'btty_action_events','btty_publications'},'Unexpected working change; never overwrite'
start=json.loads((ROOT/'.local/reports/first-local-run/universal-stage-5-types-result.json').read_text())['start']['utc']
assert int(db.pg('btty',"SELECT count(*) FROM btty_action_events WHERE \"createdAt\">='"+start+"'::timestamptz;"))==0
assert int(db.pg('btty',"SELECT count(*) FROM btty_publications WHERE \"updatedAt\">='"+start+"'::timestamptz;"))==0
assert working['btty_publications']['rows']==original['snapshot']['btty_publications']['rows']
db.APP_IMAGE='btty/postiz-local:editorial-home-1';assert db.media_inventory('btty-dev_uploads')==original['media'];assert db.media_inventory('btty-dev_btty-assets')==original['privateMedia']
info=json.loads(run(['docker','inspect','btty-dev-app-1']))[0];assert info['Image']=='sha256:e919abf1f896b4186f7ebd7d7581be6b70a1efc66602c3516a7fe7aaf51a5481'
proof={'copyRestoredTables':len(before),'copyDumpSha256':hashlib.sha256(dump).hexdigest(),'restoreDatabase':target,'workingTables':len(working),'unchangedContentHistoryMediaTables':len(working)-len(changed),'preexistingReviewChanges':changed,'noWorkingWritesSinceStage5Start':True,'workingRows':sum(x['rows'] for x in working.values()),'workingMediaUnchanged':len(original['media'])+len(original['privateMedia']),'workingImageUnchanged':True}
(REPORT/'preservation.json').write_text(json.dumps(proof,indent=2));print(json.dumps(proof))
