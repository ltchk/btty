#!/usr/bin/env python3
"""Build only the retained isolated SOCIAL preview, restore all working services unchanged.
Run under run-monitored.py. No images, migrations, dependency installs or data cleanup.
"""
import argparse, json, subprocess, time
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
REPORT = ROOT / '.local/reports/social-workspace'
STATE = ROOT / '.local/reports/universal-stage-5/state.json'

def run(args):
    subprocess.run(args, cwd=ROOT, check=True, timeout=1800)

def inspect(names):
    return json.loads(subprocess.check_output(['docker','inspect',*names], timeout=30))

def restore(rows):
    order = ['postgres','temporal-db','redis','elasticsearch','temporal','app','gateway']
    for service in order:
        row = next(c for c in rows if c['Name'] == '/btty-dev-' + service + '-1')
        now = inspect([row['Id']])[0]
        assert now['Id'] == row['Id'] and now['Image'] == row['Image']
        run(['docker','start',row['Id']])
        for _ in range(180):
            state = inspect([row['Id']])[0]['State']
            health = state.get('Health', {}).get('Status')
            if state['Running'] and health in [None,'healthy']: break
            if health == 'unhealthy': raise RuntimeError('Unhealthy restored service ' + service)
            time.sleep(2)
        else: raise RuntimeError('Service not ready: ' + service)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--build-only', action='store_true', help='Owner-requested visual iteration: no extra test/type-check runs')
    args = parser.parse_args()
    s = json.loads(STATE.read_text())
    assert s['restoreVerified'] and s['frontendBuilt'] and s['preview'].startswith('btty-universal-stage5-')
    rows = inspect(subprocess.check_output(['docker','ps','-q','--filter','label=com.docker.compose.project=btty-dev']).decode().split())
    rows = [c for c in rows if c['Name'].startswith('/btty-dev-')]
    assert len(rows) == 7 and all(c['State']['Running'] for c in rows)
    REPORT.mkdir(parents=True, exist_ok=True)
    (REPORT / 'working-build-before.json').write_text(json.dumps([{k:c[k] for k in ['Id','Name','Image']} for c in rows],indent=2))
    # Copy no backend/schema and leave every working container/image/volume intact.
    for source, target in [('apps/frontend/src/components/btty','/app/apps/frontend/src/components/'),('apps/frontend/public/btty-preview','/app/apps/frontend/public/'),('apps/frontend/src/components/ui/platform.icon.component.tsx','/app/apps/frontend/src/components/ui/platform.icon.component.tsx'),('apps/frontend/src/components/media/media.component.tsx','/app/apps/frontend/src/components/media/media.component.tsx'),('apps/frontend/src/components/new-launch/editor.tsx','/app/apps/frontend/src/components/new-launch/editor.tsx'),('jest.config.btty-frontend.cjs','/app/jest.config.btty-frontend.cjs'),('infra/local/frontend-dom-test.cjs','/app/infra/local/frontend-dom-test.cjs')]:
        run(['docker','cp',str(ROOT/source),s['preview']+':'+target])
    # These mocked DOM suites fit beside the working stack. Fail before any
    # service pause; only the full type check/source build needs its RAM budget.
    if not args.build_only:
        print('Targeted SOCIAL/shell DOM regressions', flush=True)
        run(['docker','exec','-w','/app','-e','NODE_OPTIONS=--max-old-space-size=1500',s['preview'],'node','infra/local/frontend-dom-test.cjs','--config','jest.config.btty-frontend.cjs','--runInBand','--runTestsByPath','apps/frontend/src/components/btty/social-workspace.spec.tsx','apps/frontend/src/components/btty/shell.spec.tsx','apps/frontend/src/components/btty/social-header.spec.tsx','--json','--outputFile=/stage5-report/social-workspace-unit.json'])
    try:
        print('Pausing existing working services for the shared 6 GiB build budget', flush=True)
        run(['docker','stop',*[c['Id'] for c in rows]])
        run(['docker','restart',s['preview']])  # retained writable layer/cache survives
        run(['docker','update','--memory','4g','--cpus','3',s['preview']])
        if not args.build_only:
            print('Frontend type check', flush=True)
            run(['docker','exec','-w','/app','-e','NODE_OPTIONS=--max-old-space-size=2500',s['preview'],'node_modules/.bin/tsc','--project','apps/frontend/tsconfig.json','--noEmit'])
        print('Retained incremental frontend build', flush=True)
        run(['python3','infra/local/universal-stage-5-runtime.py','build'])
    finally:
        print('Restoring the same working containers/images, without entrypoint or migration changes',flush=True)
        restore(rows)
        run(['python3','infra/local/universal-stage-5-runtime.py','start'])
        run(['python3','infra/local/universal-stage-5-1-style.py'])
        after = inspect([c['Id'] for c in rows])
        assert all(c['State']['Running'] and c['Image']==next(r['Image'] for r in rows if r['Id']==c['Id']) for c in after)
        (REPORT/'working-unchanged.json').write_text(json.dumps({'containers':[{k:c[k] for k in ['Id','Name','Image']} for c in after], 'sameIdsAndImages':True, 'migrationOrDeployment':False},indent=2))

if __name__ == '__main__': main()
