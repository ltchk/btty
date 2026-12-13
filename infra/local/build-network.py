#!/usr/bin/env python3
"""Resolve npm on the Mac for build-only /etc/hosts; TLS and lockfile integrity remain enabled."""
from pathlib import Path
import json, socket
root = Path(__file__).resolve().parents[2]
addresses = sorted({row[4][0] for row in socket.getaddrinfo('registry.npmjs.org', 443, socket.AF_INET, socket.SOCK_STREAM)})
if not addresses:
    raise SystemExit('Host DNS could not resolve npm; no fallback or TLS bypass applied')
folder = root / '.local'
folder.mkdir(exist_ok=True)
overlay = {'services': {'app': {'build': {'extra_hosts': ['registry.npmjs.org='+addresses[0]]}}}}
(folder/'build-network.compose.json').write_text(json.dumps(overlay, indent=2)+'\n')
print('Prepared build-only npm hostname mapping from current host DNS; runtime network unchanged')
