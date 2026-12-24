#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! node -e 'const [m,n]=process.versions.node.split(".").map(Number);process.exit(m>=24||m===22&&n>=18?0:1)'; then
  echo '请先安装 Node.js 22.18+ 或 24+。'
  read -k 1 '?按任意键退出。'
  exit 1
fi
port="$(node -e "if(require('node:fs').existsSync('.env'))process.loadEnvFile('.env');console.log(Number(process.env.LAN_PORT||4319))")"
url="http://127.0.0.1:$port/"
if /usr/bin/curl --max-time 2 --silent --fail "${url}api/lan/status" | /usr/bin/grep -q '"addresses"'; then
  /usr/bin/open "$url"
  exit 0
fi
echo '请保留此窗口，按 Control + C 可停止服务。'
echo '请在主持页选择会议，点击「内网协作」后开启共享。'
node server.mjs --lan --open
if [[ $? != 0 ]]; then
  read -k 1 '?按任意键退出。'
fi
