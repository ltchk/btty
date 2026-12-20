#!/usr/bin/env python3
"""Deterministic concurrent rollback-fence barrier test, restored DB only."""
import json,runpy,subprocess,time,uuid
from pathlib import Path
m=runpy.run_path(str(Path(__file__).with_name('universal-stage-2.py')));s=m['load']();m['assert_isolated'](s)
pg=lambda sql:m['pg'](s,sql)
assert pg('SELECT "writerVersion" FROM btty_content_runtime WHERE id=1;')=='2'
assert pg("SELECT count(*) FROM pg_trigger WHERE tgname='a0_btty_writer_epoch';")=='13'
org=pg('SELECT id FROM "Organization" ORDER BY id LIMIT 1;');identity=str(uuid.uuid4())
pg('INSERT INTO btty_content_items(id,"organizationId",type,"createdById","updatedAt") VALUES(\''+identity+'\',\''+org+'\',\'SOCIAL\',\'synthetic\',now());')
cmd=['docker','exec','-i',s['container'],'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','stage2','-d','rehearsal']
writer=subprocess.Popen(cmd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
writer.stdin.write(('BEGIN; UPDATE btty_content_items SET title=\'in-flight\',version=version+1 WHERE id=\''+identity+'\'; SELECT \'writer-locked\';\n').encode());writer.stdin.flush()
assert writer.stdout.readline().strip()==b'writer-locked'
switch=subprocess.Popen(cmd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
switch.stdin.write(b"SET application_name='btty_stage2_fence_waiter'; UPDATE btty_content_runtime SET \"writerVersion\"=1 WHERE id=1;\n");switch.stdin.close()
blocked=False
for _ in range(30):
    blocked=pg("SELECT count(*) FROM pg_stat_activity WHERE application_name='btty_stage2_fence_waiter' AND wait_event_type='Lock';")=='1'
    if blocked:break
    if switch.poll() is not None:break
    time.sleep(.1)
assert blocked,'Fence switch did not wait for an in-flight writer'
writer.stdin.write(b'COMMIT;\n');writer.stdin.close();assert writer.wait(timeout=15)==0;assert switch.wait(timeout=15)==0
assert pg('SELECT "writerVersion" FROM btty_content_runtime WHERE id=1;')=='1'
try:pg('UPDATE btty_content_items SET title=\'late\',version=version+1 WHERE id=\''+identity+'\';')
except RuntimeError:assert 'BTTY_SOCIAL_WRITES_PAUSED' in (m['REPORT']/'last-error.log').read_text()
else:raise AssertionError('New SOCIAL writer crossed the committed rollback fence')
pg('UPDATE btty_content_runtime SET "writerVersion"=2 WHERE id=1;')
assert pg('SELECT title FROM btty_content_items WHERE id=\''+identity+'\';')=='in-flight'
(m['REPORT']/'writer-fence.json').write_text(json.dumps({'triggerCount':13,'switchWaitedForWriterCommit':True,'newWriterDenied':True,'committedDataPreserved':True,'writerVersion':2},indent=2)+'\n')
s['writerFenceVerified']=True;m['save'](s)
print('Rollback barrier waits for in-flight commit, rejects subsequent SOCIAL writes, and retains committed data',flush=True)
