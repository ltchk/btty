#!/usr/bin/env python3
"""Run deployed-source, full HTTP, native regression and unchanged migration gate checks."""
import shutil,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[2];report=root/'.local/reports/stage-e'
def run(name,*args):subprocess.run(['python3',str(root/'infra/local'/name),*args],cwd=root,check=True)
run('stage-e-runtime-check.py')
run('stage-e-http.py')
run('stage-a-http.py');shutil.copyfile(root/'.local/reports/stage-a/http-tests.json',report/'native-publishing-safety.json')
run('smoke.py','verify');shutil.copyfile(root/'.local/reports/first-local-run/smoke-verify-results.json',report/'native-before-restart.json')
run('stage-d-gate.py');shutil.copyfile(root/'.local/reports/stage-d/startup-gate.json',report/'startup-gate.json')
run('stage-d-canary.py');shutil.copyfile(root/'.local/reports/stage-d/restart-canary.json',report/'publishing-canary.json')
print('Deployed E sources, HTTP, native Postiz, migration gate and deny-all canaries: PASS')
