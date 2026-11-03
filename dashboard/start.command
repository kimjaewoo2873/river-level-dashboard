#!/bin/zsh
set -e
cd "$(dirname "$0")"

# React 소스가 설치된 개발 환경에서는 실행 시 최신 화면을 빌드합니다.
# 제출용으로는 미리 빌드된 static/만 있어도 Python 서버로 실행 가능합니다.
if [[ -d frontend/node_modules ]]; then
  npm --prefix frontend run build
elif [[ ! -f static/index.html ]]; then
  print -u2 "React 화면이 없습니다. npm --prefix dashboard/frontend ci && npm --prefix dashboard/frontend run build 를 프로젝트 루트에서 실행하세요."
  exit 1
fi

if [[ -x .venv-models/bin/python ]]; then
  exec .venv-models/bin/python server.py "$@"
elif [[ -x .venv/bin/python ]]; then
  exec .venv/bin/python server.py "$@"
else
  exec python3 server.py "$@"
fi
