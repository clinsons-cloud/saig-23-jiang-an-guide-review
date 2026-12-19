#!/usr/bin/env bash
set -euo pipefail
umask 077
root="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
cd "$root"
# Keep the local review separate from an older instance on 8723.
port="${1:-18223}"
if [[ -n "${SAIG_PUBLIC_BASE:-}" && $# = 0 ]]; then port=8723; fi
if [[ ! "$port" =~ ^[0-9]{1,5}$ ]] || (( 10#$port < 1024 || 10#$port > 65535 )) || (( $# > 1 )); then
  printf '用法：./deploy.sh [1024–65535 的端口]\n' >&2
  exit 64
fi
port="$((10#$port))"
python="${SAIG_PYTHON:-python3}"
"$python" -c 'import sys,sqlite3; assert sys.version_info >= (3,9), "Python 3.9+ required"; print("Python",sys.version.split()[0],"· SQLite",sqlite3.sqlite_version)'
args=(--no-open --port "$port")
if [[ "${SAIG_LAN:-0}" != "1" ]]; then args+=(--local); fi
if [[ -n "${SAIG_PUBLIC_BASE:-}" ]]; then
  [[ "${SAIG_LAN:-0}" != "1" ]] || { echo '公网模式只能监听回环地址'; exit 64; }
  args+=(--public-base "$SAIG_PUBLIC_BASE")
fi
printf '23 号江岸慢慢讲 · 版本 %s\n' "$(cat VERSION)"
if [[ -d .git ]] && command -v git >/dev/null; then
  git --no-optional-locks log -1 --format='仓库基线 %H %cI' || true
fi
printf '启动 %s -B serve.py %s\n' "$python" "${args[*]}"
exec "$python" -B serve.py "${args[@]}"
