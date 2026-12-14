# 按账号独立指纹、语言与时区

本补丁必须应用在 **已经打入最新版 `apple-design-ui-refactor.patch` 的 v0.7.0 源码** 上。它保留原有 UI 和账号 WebView Profile / Cookie 隔离，不重写软件，也不包含任何远程推送。

## 使用与构建

```bash
# 如果仓库里已经应用过旧补丁，先恢复未提交的源码修改；不要删除账号数据。
git checkout -- .
git clean -fd -- src/apple-ui.css src-tauri/src/account_fingerprint.js

# 原始 v0.7.0 仓库需要先应用 UI 补丁；已经是该基线则跳过这一条。
git apply apple-design-ui-refactor.patch

git apply --check fingerprint-isolation.patch
git apply fingerprint-isolation.patch
npm ci
npm run build
npm run tauri android build
```

桌面开发构建可使用 `npm run tauri build`；Windows 需要 WebView2，macOS / Linux 使用各自 Tauri 依赖。Android 需要项目原有的 SDK、NDK 与 Rust Android 目标环境。

## 账号设置液态玻璃

- 仅账号新增/编辑弹窗使用高透液态玻璃材质：更低的卡片底色不透明度、双层环境色、38px 背景模糊、饱和度增强、折射边线与内高光。
- 输入框和底部按钮区使用更实的玻璃层，保证长文本、代理节点和危险操作仍然清晰可读；浅色和暗色主题分别调校。
- 背景高光缓慢漂移；系统开启“减少动态效果”时沿用全局规则停用动画。

## 隔离行为

- 新账号创建时生成独立 UUID 指纹种子并随账号保存、同步；旧账号使用账号 UUID 作为固定种子，不迁移或清空 Cookie。
- 按平台生成一致身份的 User-Agent、Client Hints、屏幕、像素比、CPU、内存、触控与 WebGL 参数。
- Canvas、OffscreenCanvas、WebGL `readPixels` 和 AudioBuffer 使用种子派生的稳定微小噪声；同账号跨启动保持一致，不同账号结果不同。
- WebRTC 过滤 SDP 和事件中的 `host` 候选，降低局域网 IP 暴露；这可能使无 STUN/TURN 的直连降级，需要中继服务才能保持连接。
- 账号设置中可独立选择语言，留空跟随系统；原有时区设置保留。“随机指纹”按钮会生成并保存全新种子，当前账号网页按新身份重建，账号 UUID、Cookie、语言、时区和代理不变。语言影响 `navigator`、`Intl`、Android 首个主文档的 `Accept-Language`，Windows 通过 `Network.setUserAgentOverride` 设置网络层语言。
- Android 使用原生 WebView UA、按语言创建的 Context 和 `DOCUMENT_START_SCRIPT`；主页面、认证弹窗及缓存页面使用同一身份。配置改变后旧缓存页不会复用。
- Windows 主账号页面通过 WebView2 设置原生 UA / 语言；桌面初始化脚本同时覆盖认证弹窗。macOS 主账号窗口使用生成的 Safari UA。

## 边界

- 这是应用内 WebView 指纹隔离，不是新的 Chromium 内核。字体渲染、GPU 驱动细节、IP、设备传感器及 WebView 实现差异仍可能形成底层相似信号；不能把它当作对任何网站检测规则的保证。
- 指纹隔离不等于网络隔离。请继续为账号配置独立代理；Android 原项目的进程级代理限制不因本补丁消失。
- 旧版 Android System WebView 若不支持 `DOCUMENT_START_SCRIPT`，项目会保留 `onPageStarted` 回退，但无法保证早于页面内所有脚本。建议更新 WebView，并在真机核对 MULTI_PROFILE 与文档起始脚本能力。
- WebRTC 主机候选保护可能影响语音、视频或 P2P 功能；Canvas / Audio 噪声是轻微但真实的数据修改。
