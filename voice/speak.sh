#!/bin/sh
# Runs speak.py shut in: no internet, no keychain, no access to other folders. Usage: ./speak.sh jobs.json
cd "$(dirname "$0")" && H="$(pwd -P)" && mkdir -p out/tmp && cd /
exec env -i HOME="$H/out/tmp" TMPDIR="$H/out/tmp" LANG=en_US.UTF-8 PYTHONDONTWRITEBYTECODE=1 PYTORCH_ENABLE_MPS_FALLBACK=1 \
  /usr/bin/sandbox-exec -D HERE="$H" -D OUT="$H/out" -f "$H/box.sb" "$H/env/bin/python" -I "$H/${SCRIPT:-speak.py}" "$@"
