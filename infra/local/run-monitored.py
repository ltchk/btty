#!/usr/bin/env python3
"""Run one local setup phase with bounded host-resource checks and private logs."""
from pathlib import Path
import argparse, json, math, os, re, shutil, signal, subprocess, time
parser = argparse.ArgumentParser()
parser.add_argument('action', choices=['pull', 'build', 'build-reuse', 'up', 'stage-b-apply', 'stage-c-apply', 'stage-d-apply', 'check'])
parser.add_argument('--stage-b-resource-exception', action='store_true', help='Historical B-only authorization; not valid for later stages.')
parser.add_argument('--stage-c-resource-exception', action='store_true', help='Historical C-only completion: start/stop floor55; not valid for D.')
parser.add_argument('--operation-class', choices=['normal','cold'], default='normal')
parser.add_argument('--expected-growth-gib', type=float, default=None)
parser.add_argument('--phase-name', default=None)
parser.add_argument('--command', nargs=argparse.REMAINDER)
parser.add_argument('--report-stage', choices=['stage-c','stage-d','stage-e'])
args = parser.parse_args()
if args.stage_b_resource_exception and (args.report_stage in ['stage-c','stage-d','stage-e'] or args.action in ['stage-c-apply','stage-d-apply']):
    raise SystemExit('The one-time B resource exception is not authorized for C')
if args.stage_c_resource_exception and (args.stage_b_resource_exception or args.report_stage != 'stage-c' or args.action in ['pull','build']):
    raise SystemExit('C exception is limited to final tests/migration/start, report-stage C')
reuse = args.action == 'build-reuse'
if args.action in ('check', 'build-reuse') and not args.command:
    raise SystemExit('A monitored command is required')
if reuse and (args.stage_b_resource_exception or args.stage_c_resource_exception):
    raise SystemExit('A reuse build cannot use historical resource exceptions')
phase = args.phase_name or args.action
if not re.fullmatch(r'[a-z0-9-]+', phase):
    raise SystemExit('Invalid phase name')
root = Path(__file__).resolve().parents[2]
os.chdir(root)
reports = root / (('.local/reports/' + args.report_stage) if args.report_stage else '.local/reports/stage-b' if args.stage_b_resource_exception else '.local/reports/first-local-run')
reports.mkdir(parents=True, exist_ok=True)
estimated_growth = args.expected_growth_gib if args.expected_growth_gib is not None else (30 if args.operation_class == 'cold' or args.action == 'pull' else 6 if args.action == 'build' else 1)
if reuse:
    estimated_growth = 8
if not math.isfinite(estimated_growth) or estimated_growth < 0: raise SystemExit('Expected growth must be nonnegative')
policy_floor = 60 if args.operation_class == 'cold' or args.action == 'pull' or estimated_growth >= 10 else 40
start_floor = 55 if args.stage_c_resource_exception else 40 if args.stage_b_resource_exception else max(policy_floor, 25 + estimated_growth + 5)
start_floor = max(start_floor, policy_floor, 25 + estimated_growth + 5)
stop_floor = 55 if args.stage_c_resource_exception else 40 if args.stage_b_resource_exception else 25
if shutil.disk_usage(root).free < start_floor * 2**30:
    raise SystemExit(f'Insufficient free disk before phase ({start_floor} GiB floor); stopped')
if args.action in ('build', 'build-reuse'):
    running = subprocess.check_output(['docker', 'ps', '-q', '--filter', 'label=com.docker.compose.project=btty-dev'], text=True, timeout=10).strip()
    if running:
        raise SystemExit('Stop the local BTTY stack before a source build; the 6 GiB VM budget is shared')
# Docker Desktop can take more than 10s to report metadata after an image export.
# Still fail closed if unavailable; resource limits and emergency checks stay intact.
info = json.loads(subprocess.check_output(['docker', 'info', '--format', '{{json .}}'], text=True, timeout=30))
if info['NCPU'] != 4 or not 5.5 * 2**30 < info['MemTotal'] <= 6 * 2**30:
    raise SystemExit('Expected Docker VM budget 4 CPU / 6 GiB; stopped')

def sample():
    row = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'free_bytes': shutil.disk_usage(root).free}
    for key, command in [('pressure', ['sysctl','-n','kern.memorystatus_vm_pressure_level']), ('swap', ['sysctl','vm.swapusage'])]:
        try:
            x = subprocess.run(command, capture_output=True, text=True, timeout=4)
            row[key] = x.stdout.strip() if x.returncode == 0 else None
        except subprocess.TimeoutExpired:
            row[key] = None
    try:
        x = subprocess.run(['docker','stats','--no-stream','--format','{{json .}}'], capture_output=True, text=True, timeout=5)
        row['container_stats'] = [json.loads(line) for line in x.stdout.splitlines() if line.strip()] if x.returncode == 0 else []
    except subprocess.TimeoutExpired:
        row['container_stats'] = []
    return row

start = sample()
if reuse:
    start['free_bytes'] = shutil.disk_usage(root).free
    if start['free_bytes'] < 40 * 2**30 or start['pressure'] != '1':
        raise SystemExit('Insufficient disk space or memory pressure before reuse build')
    stop_floor = max(25, start['free_bytes'] / 2**30 - 8)
with (reports / (phase + '.log')).open('w') as log, (reports / (phase + '-resources.jsonl')).open('w') as metrics:
    if args.action in ('check', 'build-reuse'):
        command = args.command
    elif args.action in ('stage-b-apply', 'stage-c-apply', 'stage-d-apply'):
        command = ['python3', 'infra/local/' + args.action[:7] + '-db.py', 'apply']
    else:
        command = [str(root/'scripts/btty-local'), args.action]
    process = subprocess.Popen(command, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    critical = 0
    print(json.dumps({'phase': args.action, 'pid': process.pid, 'log': str(reports/(phase+'.log')), 'start_free_gib': round(start['free_bytes']/2**30, 2), 'emergency_floor_gib': stop_floor, 'estimated_growth_gib':estimated_growth, 'entry_floor_gib':start_floor}), flush=True)
    while True:
        row = sample()
        metrics.write(json.dumps(row) + '\n'); metrics.flush()
        critical = critical + 1 if row['pressure'] == '4' else 0
        if row['free_bytes'] <= stop_floor * 2**30 or critical >= 2:
            os.killpg(process.pid, signal.SIGINT)
            try:
                process.wait(timeout=15)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGTERM)
            if args.stage_c_resource_exception or args.report_stage in ['stage-d','stage-e'] or args.action in ['up', 'stage-b-apply', 'stage-c-apply', 'stage-d-apply']:
                subprocess.run([str(root/'scripts/btty-local'), 'stop'], timeout=60)
            if args.stage_c_resource_exception or args.report_stage in ['stage-d','stage-e']:
                oneoffs = subprocess.check_output(['docker','ps','-q','--filter','label=com.docker.compose.project=btty-dev','--filter','label=com.docker.compose.oneoff=True'], text=True).split()
                if oneoffs: subprocess.run(['docker','stop']+oneoffs,timeout=60)
            raise SystemExit('Host resource guard stopped local setup; inspect private metrics')
        if process.poll() is not None:
            break
        time.sleep(10)
    result = {'phase': args.action, 'exit': process.returncode, 'start': start, 'end': sample()}
    if reuse and result['end']['free_bytes'] < stop_floor * 2**30:
        raise SystemExit('Reuse build exceeded the disk budget at export')
    (reports/(phase+'-result.json')).write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps({'phase': args.action, 'exit': process.returncode, 'free_gib': round(result['end']['free_bytes']/2**30,2)}), flush=True)
    if process.returncode:
        print((reports/(phase+'.log')).read_text(errors='replace')[-6000:], flush=True)
    raise SystemExit(process.returncode)
