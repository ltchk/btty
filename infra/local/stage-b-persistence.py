#!/usr/bin/env python3
"""Verify the exact HTTP-created case and article after application restart."""
import json
from pathlib import Path
import subprocess
import database as db

report = db.ROOT / '.local/reports/stage-b'
proof = json.loads((report / 'persistence-proof.json').read_text())
script = r"""
const assert=require('node:assert/strict'),{PrismaClient}=require('@prisma/client');const p=new PrismaClient();
const expected=EXPECTED;
(async()=>{
const c=await p.bttyCase.findUniqueOrThrow({where:{id:expected.caseId}});assert.equal(c.version,expected.caseVersion);
const master=await p.bttyPublication.findUniqueOrThrow({where:{organizationId_caseId_variantKey:{organizationId:c.organizationId,caseId:c.id,variantKey:'master'}}});
assert.equal(master.version,expected.masterVersion);
const revision=await p.bttyRevision.findUniqueOrThrow({where:{organizationId_publicationId_number:{organizationId:c.organizationId,publicationId:master.id,number:master.version}}});
assert.equal(revision.contentHash,expected.masterHash);
assert.equal(await p.bttyCaseRevision.count({where:{caseId:c.id}}),3);
assert.equal(await p.bttyRevision.count({where:{publicationId:master.id}}),3);
assert.equal(await p.post.count({where:{organizationId:c.organizationId}}),0);
process.stdout.write(JSON.stringify({caseVersion:c.version,masterVersion:master.version,caseHistory:3,masterHistory:3,contentHashMatches:true,noPostCreated:true}));
})().catch(()=>{process.exitCode=1}).finally(()=>p.$disconnect());
""".replace('EXPECTED', json.dumps(proof))
r = subprocess.run(db.COMPOSE + ['exec','-T','app','node','-'], input=script, text=True, capture_output=True, timeout=60)
if r.returncode:
    (report / 'persistence-error.log').write_text(r.stderr)
    raise SystemExit('Persistence check failed; inspect private log')
result = json.loads(r.stdout)
(report / 'persistence-result.json').write_text(json.dumps(result, indent=2)+'\n')
print('Persistence verified: exact case/master versions, hashes, histories and no unintended Post.')
