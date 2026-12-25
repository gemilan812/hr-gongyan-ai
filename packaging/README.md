# 构建与验证

先运行 npm ci 和 npm run build。预构建安装包在项目根目录的「安装包」中。构建脚本不会复制本机的 .env、data、浏览器记录和签名密钥。

- Mac 和 Windows。macOS Apple 芯片主机需要官方 Node 24、Go 1.24、命令行开发工具、Windows Node 24 x64 官方压缩包中的 node.exe 与 LICENSE。环境变量 GY_WIN_NODE 指向含该文件的目录，GY_GO 指向 go 程序。运行 bash packaging/build-desktop.sh。Windows 用户级安装器在当前用户 LocalAppData 下安装并建立桌面快捷方式。Mac 安装路径为 /Applications。桌面包没有商业签名或苹果公证。安装前请遵守企业设备策略。
- Windows 单独出包可运行 `npm run build` 和 `bash packaging/build-windows.sh`。产物为 v1.1.1 x64 安装器及 v1.1 免重装修复包。安装器与快捷方式直接调用随包的 Node.js。备用 CMD 脚本在打包时转为 ASCII 和 CRLF。
- 安卓。使用 JDK 17 和 Android SDK 35。设置 JAVA_HOME、TOOLS（Android Build Tools 目录）、PLATFORM（android.jar 文件路径）、GY_KEY（自有签名库）及 GY_PASS（库密码），运行 bash packaging/android/build.sh。升级需要同一签名密钥。该密钥与 DeepSeek 无关。
- iOS。用完整 Xcode 打开 ios/Gongyan.xcodeproj，使用自己的签名团队和可注册的 Bundle ID，选择设备运行，或 Archive 后按组织分发方式签名导出。目标 iOS 17 及以上。更新 web 后需复制 app.css、app.js、index.html 与 logo.svg 到 ios/web/。此版本尚未执行苹果设备编译、签名与实机验证。iOS 内网桌面入口只添加一个可移除的网页链接，不含证书、设备管理或独立离线资源。若地址改变，应在会场电脑提供的新入会页重新创建入口。
- 本机识别。使用 clang 编译 native/recognize.m 并链接 Foundation、Vision、ImageIO、CoreGraphics。首次使用时如不存在已编译的组件，程序尝试调用 Mac 命令行开发工具构建。Windows 仅调用系统自带的 OCR，不更改策略。

macOS 还需要 bin/credentials-arm64。从项目根目录运行 clang -fobjc-arc -O2 native/credentials.m -framework Foundation -framework Security -o bin/credentials-arm64，签名时保持组件标识稳定。主机钥匙串可能在更新首次使用时请求访问。Windows 版调用系统 PowerShell 使用 DPAPI，受企业策略约束。
