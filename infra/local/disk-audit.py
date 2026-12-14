#!/usr/bin/env python3
"""Read-only host/Docker inventory; private results, never cleanup."""
import json,subprocess,os,shutil,time
from pathlib import Path
root=Path(__file__).resolve().parents[2];os.chdir(root);out=root/'.local/reports/stage-c'
def capture(name,args):
 r=subprocess.run(args,capture_output=True,text=True,timeout=120)
 (out/name).write_text(r.stdout if r.returncode==0 else 'Unavailable: '+r.stderr)
 return r.stdout if r.returncode==0 else ''
paths=['.','.git','.local','.local/backups','.local/reports','.secrets','apps','libraries','docs']
usage={}
for rel in paths:
 p=root/rel
 if p.exists():
  x=subprocess.check_output(['du','-sk',str(p)],text=True,timeout=120);usage[rel]=int(x.split()[0])*1024
rows=[json.loads(line) for line in capture('docker-df.jsonl',['docker','system','df','--format','{{json .}}']).splitlines() if line.strip()]
capture('docker-df-verbose.txt',['docker','system','df','-v'])
capture('build-cache.txt',['docker','buildx','du'])
capture('build-cache.jsonl',['docker','buildx','du','--format','json'])
capture('build-cache-verbose.txt',['docker','buildx','du','--verbose'])
capture('compose-image-refs.txt',['docker','compose','-p','btty-dev','--env-file','.secrets/dev.env','-f','compose.yaml','-f','compose.local.yaml','config','--images'])
images=[]
for line in capture('docker-images.jsonl',['docker','image','ls','--format','{{json .}}']).splitlines():
 i=json.loads(line)
 if i['Repository'].startswith('btty/'):
  size=int(subprocess.check_output(['docker','image','inspect',i['Repository']+':'+i['Tag'],'--format','{{.Size}}'],text=True))
  images.append({'tag':i['Repository']+':'+i['Tag'],'id':i['ID'],'inspectSizeBytes':size})
backups=[]
for p in sorted((root/'.local/backups').iterdir()):
 if p.is_dir():
  size=int(subprocess.check_output(['du','-sk',str(p)],text=True).split()[0])*1024
  backups.append({'name':p.name,'allocatedBytes':size})
raw=Path.home()/'Library/Containers/com.docker.docker/Data/vms/0/data/Docker.raw'
rawstat=None
if raw.exists():
 s=raw.stat();rawstat={'logicalBytes':s.st_size,'allocatedBytes':s.st_blocks*512}
result={'atUTC':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'hostFreeBytes':shutil.disk_usage(root).free,'repositoryAllocatedBytes':usage,'dockerSummary':rows,'bttyImages':images,'backupDirectories':backups,'dockerRaw':rawstat}
(out/'disk-inventory.json').write_text(json.dumps(result,indent=2)+'\n')
print('Read-only disk inventory saved; no cleanup performed.')
