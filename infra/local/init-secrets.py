#!/usr/bin/env python3
"""Create local-only credentials once. Never print their values."""
from pathlib import Path
import secrets, base64, os
root = Path(__file__).resolve().parents[2]
folder = root / '.secrets'
folder.mkdir(mode=0o700, exist_ok=True)
path = folder / 'dev.env'
if path.exists():
    print('Existing .secrets/dev.env reused')
else:
    values = {
        'BTTY_ORIGIN': 'http://127.0.0.1:14007',
        'BTTY_HTTP_PORT': '14007',
        'BTTY_POSTGRES_PASSWORD': secrets.token_hex(24),
        'BTTY_TEMPORAL_PASSWORD': secrets.token_hex(24),
        'BTTY_REDIS_PASSWORD': secrets.token_hex(24),
        'BTTY_JWT_SECRET': secrets.token_hex(48),
        'BTTY_ENCRYPTION_KEY': base64.b64encode(secrets.token_bytes(32)).decode(),
    }
    fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, 'w') as stream:
        stream.write(''.join(f'{key}={value}\n' for key, value in values.items()))
    print('Created .secrets/dev.env with mode 0600; no provider credentials configured')
