#!/usr/bin/env python3
"""Byte-for-byte row preservation for every SOCIAL-owned table on rollback."""
import json,runpy
from pathlib import Path
m=runpy.run_path(str(Path(__file__).with_name('universal-stage-2.py')))
s=m['load']();assert s.get('testsPassed')
pg=lambda sql:m['pg'](s,sql)
tables=['btty_content_items','btty_publications','btty_revisions','btty_assets','btty_asset_versions','btty_revision_assets','btty_sync_jobs','btty_post_links','btty_approvals','btty_dispatch_commands','btty_dispatch_attempts','btty_action_events']
def social_snapshot():
    result={}
    for table in tables:
        column='id' if table=='btty_content_items' else '"contentItemId"'
        result[table]=json.loads(pg("SELECT json_build_object('rows',count(*),'hash',md5(coalesce(string_agg(h,'' ORDER BY h),''))) FROM (SELECT md5(row_to_json(r)::text) h FROM "+table+' r WHERE '+column+" IN (SELECT id FROM btty_content_items WHERE type='SOCIAL')) s;"))
    return result
before=social_snapshot()
pg('UPDATE btty_content_runtime SET "writerVersion"=1 WHERE id=1;')
output=m['legacy_probe'](s)
assert social_snapshot()==before,'SOCIAL data changed during rollback'
pg('UPDATE btty_content_runtime SET "writerVersion"=2 WHERE id=1;')
assert social_snapshot()==before,'SOCIAL data changed during forward resume'
(m['REPORT']/'full-rollback.log').write_bytes(output)
(m['REPORT']/'full-rollback.json').write_text(json.dumps({'unchangedTables':before,'legacyGatePassed':True,'legacyEditorPassed':True,'writerVersion':2},indent=2)+'\n')
s['fullRollbackVerified']=True;m['save'](s)
print('All 12 SOCIAL ownership/history/media/delivery table projections survive compatibility rollback and forward resume',flush=True)
