import {randomUUID} from 'node:crypto'
export function profile(url){
  if(!/^http:\/\/[\d.]+:\d+\/$/.test(url))throw Error('需要内网地址')
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>PayloadType</key><string>Configuration</string>
<key>PayloadVersion</key><integer>1</integer>
<key>PayloadIdentifier</key><string>cn.gongyan.workshop.clip</string>
<key>PayloadUUID</key><string>${randomUUID()}</string>
<key>PayloadDisplayName</key><string>共研 AI · 内网入口</string>
<key>PayloadDescription</key><string>仅添加共研 AI 内网页面的主屏幕快捷方式。会场电脑地址为 ${url}</string>
<key>PayloadRemovalDisallowed</key><false/>
<key>PayloadContent</key><array><dict>
<key>PayloadType</key><string>com.apple.webClip.managed</string>
<key>PayloadIdentifier</key><string>cn.gongyan.workshop.clip.link</string>
<key>PayloadVersion</key><integer>1</integer>
<key>PayloadUUID</key><string>${randomUUID()}</string>
<key>PayloadDisplayName</key><string>共研 AI</string>
<key>Label</key><string>共研 AI</string>
<key>URL</key><string>${url}</string>
<key>FullScreen</key><false/>
<key>IsRemovable</key><true/>
</dict></array>
</dict></plist>`
}
