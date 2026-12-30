#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "主机需要安装 Node.js 20 或更新版本。https://nodejs.org/"
  exit 1
fi
node server.cjs
