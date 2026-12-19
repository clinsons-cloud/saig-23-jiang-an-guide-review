#!/bin/zsh
set -eu
cd "$(dirname "$0")"
umask 077
# Reuse the running instance when it has the expected version.
if /usr/bin/env python3 -B - <<'PYTHON'
import json
from pathlib import Path
from urllib.request import urlopen
try:
    with urlopen("http://127.0.0.1:18223/about.json", timeout=1) as response:
        current = json.load(response)["build"]
except (OSError, ValueError, KeyError):
    raise SystemExit(1)
raise SystemExit(0 if current == "jiang-an-23-v" + Path("VERSION").read_text().strip() else 1)
PYTHON
then
  open 'http://127.0.0.1:18223/'
else
  exec /usr/bin/env python3 -B serve.py --local --port 18223
fi
