#!/usr/bin/env python3
"""Compare deployed production sources, frozen workflows and private-path exclusions."""
import hashlib,json,subprocess
from pathlib import Path
import database as db
paths=['apps/backend/src/api/api.module.ts','apps/backend/src/btty/editorial.controller.ts','apps/backend/src/btty/session.guard.ts',
       'libraries/btty/src/cases/cases.service.ts',db.SCHEMA,
       'libraries/nestjs-libraries/src/database/prisma/media/media.repository.ts','pnpm-lock.yaml','apps/frontend/src/proxy.ts','apps/frontend/src/components/layout/title.tsx','apps/frontend/src/components/layout/top.menu.tsx','apps/frontend/src/components/layout/mode.component.tsx']
for folder in ['libraries/btty/src/workspace','apps/frontend/src/components/btty','apps/frontend/src/app/(app)/(site)/btty','libraries/btty/src/editorial','libraries/btty/src/cases','libraries/btty/src/delivery','libraries/btty/src/policy','apps/backend/src/btty','apps/orchestrator/src/workflows','libraries/nestjs-libraries/src/temporal/workflows']:
 paths += [str(p.relative_to(db.ROOT)) for p in (db.ROOT/folder).rglob('*') if p.is_file() and p.suffix in ['.ts','.tsx','.css'] and '.spec.' not in p.name]
paths += [str(p.relative_to(db.ROOT)) for p in (db.ROOT/Path(db.SCHEMA).parent/'migrations').rglob('migration.sql')]
expected={p:hashlib.sha256((db.ROOT/p).read_bytes()).hexdigest() for p in paths}
script="""
const assert=require('node:assert/strict'),fs=require('fs'),crypto=require('crypto'),expected=%s;
for(const [p,hash] of Object.entries(expected))assert.equal(crypto.createHash('sha256').update(fs.readFileSync('/app/'+p)).digest('hex'),hash);
for(const p of ['.secrets','.local','.git'])assert.equal(fs.existsSync('/app/'+p),false);
assert.ok(!process.env.OPENAI_API_KEY?.trim());
process.stdout.write(JSON.stringify({matchedSources:Object.keys(expected).length,privatePathsExcluded:true,openAIKeyAbsent:true}));
""" % json.dumps(expected)
r=subprocess.run(db.COMPOSE+['exec','-T','app','node','-'],input=script,text=True,capture_output=True,timeout=60)
if r.returncode:raise SystemExit('Deployed source/privacy verification failed; private output withheld')
(db.ROOT/'.local/reports/stage-e/runtime-sources.json').write_text(r.stdout+'\n')
print('Deployed production sources/workflows/migrations match; private paths excluded; OpenAI key absent.')
