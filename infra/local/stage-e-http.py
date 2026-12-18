#!/usr/bin/env python3
"""Actual session UI projections plus the complete accepted B/C/D HTTP matrix."""
import json,runpy,urllib.parse
from pathlib import Path
root=Path(__file__).resolve().parents[2]
h=runpy.run_path(str(Path(__file__).with_name('stage-d-http.py')))
call,check,req,results=h['call'],h['check'],h['req'],h['results'];cid=h['cid'];pid=h['pid'];owner=h['actors']['owner']['orgId'];report=root/'.local/reports/stage-e'
try:
 code,old=call('/cases?limit=100');check('e_existing_cases_read',code==200)
 code,overview=call('/workspace');check('e_actual_case_count',code==200 and overview['counts']['cases']==len(old))
 code,catalog=call('/catalog/cases?limit=1&offset=0');check('e_catalog_pagination',code==200 and len(catalog['rows'])==1 and catalog['total']==len(old))
 check('e_catalog_reader_allowed',call('/catalog/cases',actor='reader')[0]==200)
 check('e_overview_session_required',req('owner','/workspace',cookie=False)[0] in [401,403])
 check('e_strict_query_no_org_override',call('/catalog/cases?organizationId='+owner)[0]==422)
 check('e_invalid_limit',call('/catalog/cases?limit=101')[0]==422)
 check('e_search_sql_injection_literal',call('/catalog/cases?q='+urllib.parse.quote("%' OR true --"))[1]['total']==0)
 card=call('/cases/'+cid)[1]
 matches=call('/catalog/cases?q='+urllib.parse.quote(card['title']))[1];check('e_search_actual_title',any(c['id']==cid for c in matches['rows']))
 code,workbench=call('/cases/'+cid+'/workbench');check('e_workbench_actual_revisions',code==200 and len(workbench['publications'])>=7 and all(p['revisionId'] for p in workbench['publications']))
 check('e_workbench_foreign_hidden',call('/cases/'+cid+'/workbench',actor='foreign')[0]==404)
 projection=next(p for p in workbench['publications'] if p['id']==pid);detail=call('/cases/'+cid+'/publications/'+pid)[1];check('e_freshness_projection_matches_gate',projection['fresh']==detail['fresh'] and not detail['fresh'])
 sent=call('/dispatch/'+h['sent']['id'])[1];old_revision=call('/cases/'+cid+'/revisions/'+sent['revisionId'])[1]
 check('e_immutable_revision_read',old_revision['number']==sent['revision']['number'])
 check('e_immutable_revision_foreign_hidden',call('/cases/'+cid+'/revisions/'+sent['revisionId'],actor='foreign')[0]==404)
 content={**detail['revision']['fullContent'],'body':'Демонстрационная редакция после тестовой отправки'}
 edited=call('/cases/'+cid+'/publications/'+pid,'PATCH',{'expectedVersion':detail['version'],'content':content},status=200)[1]
 historical=call('/cases/'+cid+'/revisions/'+sent['revisionId'])[1]
 check('e_old_sent_revision_not_current_head',historical['body']==old_revision['body'] and historical['id']!=edited['revision']['id'])
 check('e_approval_revoked_on_edit',edited['activeApprovalId'] is None and edited['editorialStatus']=='DRAFT')
 code,calendar=call('/calendar?filter=all&limit=100');check('e_calendar_owned_real_commands',code==200 and all(c['organizationId']==owner for c in calendar['rows']) and any(c['id']==sent['id'] for c in calendar['rows']))
 code,scheduled=call('/calendar?filter=scheduled&limit=100');check('e_calendar_four_future_intents',code==200 and all(c['status']=='READY' for c in scheduled['rows']) and {c['id'] for c in h['kit_commands']['commands']}.issubset({c['id'] for c in scheduled['rows']}))
 check('e_calendar_invalid_range',call('/calendar?from=2030-01-02T10%3A00%3A00Z&to=2030-01-01T10%3A00%3A00Z')[0]==422)
 foreign=call('/calendar?filter=all',actor='foreign')[1];check('e_calendar_tenant_isolation',all(c['id']!=sent['id'] for c in foreign['rows']))
 usage=call('/cases/'+cid+'/asset-usage')[1];check('e_media_usage_actual_refs',len(usage)>0 and all(u['revision']['publicationId'] for u in usage))
 check('e_media_usage_foreign_hidden',call('/cases/'+cid+'/asset-usage',actor='foreign')[0]==404)
 history=call('/publications/'+pid+'/review-history')[1];check('e_approval_history_revision_labels',all(a['revision']['number']>=1 for a in history['approvals']))
 (report/'persistence-proof.json').write_text(json.dumps({'caseId':cid,'publicationId':pid,'version':edited['version'],'hash':edited['revision']['contentHash'],'sentCommandId':sent['id'],'sentRevisionId':sent['revisionId'],'organizationId':owner}))
finally:
 (report/'http-tests.json').write_text(json.dumps(results,indent=2)+'\n')
