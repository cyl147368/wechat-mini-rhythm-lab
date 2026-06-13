#!/bin/zsh
cd "$(dirname "$0")"
npm run build:release
/Applications/wechatwebdevtools.app/Contents/MacOS/cli open --project "$(cd .. && pwd)/wechat-mini-rhythm-lab-release" --port 9420 --lang zh
