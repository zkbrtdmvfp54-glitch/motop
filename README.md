# motop

[打开官网](https://zkbrtdmvfp54-glitch.github.io/motop/) · [实机演示](https://zkbrtdmvfp54-glitch.github.io/motop/#demo) · [版本更新](https://zkbrtdmvfp54-glitch.github.io/motop/#updates)

motop 收录两款工业设计桌面工具。

- [CMF-FLOW](https://zkbrtdmvfp54-glitch.github.io/motop/#downloads-cmf-flow) 4.1.0 正式版用于产品颜色、材料和表面工艺标注，提供 Windows x64、Apple 芯片 Mac 与 Intel Mac 安装包。
- [Design Canvas](https://zkbrtdmvfp54-glitch.github.io/motop/#downloads-design-canvas) 2.0.2 用于管理本地参考图和灵感画布，提供 Windows x64 和 macOS 通用安装包。Mac 版适用于运行 macOS 13 或更高版本的 Apple 芯片和 Intel 机型。

两款产品的下载窗口独立，CMF-FLOW 正式版不含 AI 功能。选择系统后，浏览器直接请求 GitHub Releases 中的安装包。若下载未开始，可从窗口右上角的「GitHub 发布页」核对版本和下载链接。授权在各自软件内完成。

Windows 安装包尚未签名，Edge 可能提示「通常不会下载」。请先核实下载来源，详见下载窗口及[微软下载帮助](https://learn.microsoft.com/zh-cn/troubleshoot/microsoft-edge/development/download-failures)。若检测到威胁或组织策略阻止，请停止操作。

保存文件后展开「校验安装包」，点击「选择安装包」即可在浏览器本机比对文件大小和 SHA-256，文件不会上传。校验不符请勿安装。校验通过只表示文件内容与所选版本一致，不能替代发布者签名或病毒扫描。

## CMF-FLOW AI 版预览

[功能演示](https://zkbrtdmvfp54-glitch.github.io/motop/ai/#demo) 展示 CLOWN 分色、局部换色、整体换色和换材质。[在线试色](https://zkbrtdmvfp54-glitch.github.io/motop/ai/#color) 使用内置的履带洗地机示例，默认保留原材质。透明顶盖为一个零件，点阵和卡扣作为实物细节保留。用户可用笔刷补选或擦除。

[在线换材质](https://zkbrtdmvfp54-glitch.github.io/motop/ai/#material) 可试用拉丝铝合金、碳纤维、胡桃木、细砂哑光塑料、釉面陶瓷和磨砂玻璃。[布纹面料](https://zkbrtdmvfp54-glitch.github.io/motop/ai/#fabric) 包括亚麻平纹、牛仔斜纹、棉帆布、针织布、人字纹和网眼布。可从[换材质演示](https://zkbrtdmvfp54-glitch.github.io/motop/ai/#material-demo)或[布纹演示](https://zkbrtdmvfp54-glitch.github.io/motop/ai/#fabric-demo)点「试用这款材质」进入调整界面。点击「看细节」后在产品上移动指针，或在触屏上拖动以检查纹理。

材质和换色共用局部选区。材质渲染根据示例中透明顶盖的外缘和中央凹面调整光影与纹理方向，顶盖内部没有额外选区。可对整机或选中的零件调整材质强度和表面光泽，对方向性纹理还可调整角度与尺度。勾选「沿用试色」即可使用试色页的颜色。

全部预览在浏览器端完成，无需密钥，不调用模型。AI 版暂未开放下载。色号参考 Open Color 和 Carbon，详见[色库来源与许可](ai/notices.txt)。

## 站点维护

这是静态网站。GitHub Pages 从 `main` 分支根目录发布。所有页面资源使用相对路径，不需要打包、第三方字体服务或访问令牌。需要本地预览时，在仓库根目录运行 `python -m http.server 4176 --bind 127.0.0.1`。

新版本沿用以下命名。将表格里的 `X.Y.Z` 换成同一个三段数字版本号。

| 产品 | Release 标签 | 安装包 |
| --- | --- | --- |
| CMF-FLOW | `cmf-flow-vX.Y.Z` | `CMF-Flow-Studio-X.Y.Z-Windows-x64.exe`、`CMF-Flow-Studio-X.Y.Z-macOS-arm64.dmg`、`CMF-Flow-Studio-X.Y.Z-macOS-x64.dmg` |
| Design Canvas | `design-canvas-vX.Y.Z` | `Design-Canvas-X.Y.Z-Windows-x64.exe`、`Design-Canvas-X.Y.Z-macOS-Universal.dmg` |

1. 创建草稿，上传对应产品的全部安装包，核对名称、大小与 SHA-256。
2. 在发行说明中加入二级标题 `## 版本说明`，下方逐行用 `- ` 列出更新点。网站展示前六条，每条最多 220 字。其他章节用新标题隔开。
3. 发布正式版本。网站读取最近 50 次公开发行，跳过草稿、预发布、缺少文件或没有校验信息的版本。浏览器会话缓存有效期为 10 分钟。
4. 官网的 `releases.js` 内置已核验的正式版本和历史版本，GitHub API 不可用时保留已核验的下载链接。可随版本更新内置清单，更新前请核对文件和公开下载链接。新增系统或变更安装包命名时同步调整清单、产品说明和页面静态链接。

站点仅包含产品介绍、演示和下载资料。新发布的附件须为可公开分发的用户安装包。

## 素材

两段演示录自 CMF-FLOW 4.0.0 和 Design Canvas 2.0.0 的 Windows 客户端。页面中的 Inter 字体使用 [SIL Open Font License](assets/Inter-OFL.txt)。
