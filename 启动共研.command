#!/bin/zsh
unsetopt BG_NICE
cd "${0:A:h}" || exit 1
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo '请先安装 Node.js 22.18 或更高版本。'
  read -k 1 '?按任意键退出。'
  exit 1
fi
port="$(node -e "if(require('node:fs').existsSync('.env'))process.loadEnvFile('.env');console.log(Number(process.env.PORT||4319))")"
url="http://127.0.0.1:$port"
is_gongyan_running() {
  /usr/bin/curl --max-time 1 --silent --fail "$url/" | /usr/bin/grep -q '共研 AI · 战略研讨工作台'
}
if is_gongyan_running; then
  /usr/bin/open "$url"
  exit 0
fi
echo '启动后将自动打开浏览器。使用期间请保留本窗口，按 Control + C 可停止服务。'
(
  for n in {1..30}; do
    sleep 0.2
    if is_gongyan_running; then
      /usr/bin/open "$url"
      break
    fi
  done
) &
node server.mjs
