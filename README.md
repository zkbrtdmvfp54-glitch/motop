# motop

[打开官网](https://zkbrtdmvfp54-glitch.github.io/motop/) · [实机演示](https://zkbrtdmvfp54-glitch.github.io/motop/#demo) · [版本更新](https://zkbrtdmvfp54-glitch.github.io/motop/#updates)

motop 收录两款工业设计桌面工具。

- [CMF-FLOW](https://zkbrtdmvfp54-glitch.github.io/motop/#cmf-flow) 用于产品颜色、材料和表面工艺标注，提供 Windows x64、Apple 芯片 Mac 与 Intel Mac 安装包。
- [Design Canvas](https://zkbrtdmvfp54-glitch.github.io/motop/#design-canvas) 用于管理本地参考图和灵感画布，提供 Windows x64 安装包。

在官网选择系统后，浏览器直接请求 GitHub Releases 中的安装包。安装包的文件大小和 SHA-256 可在下载窗口查看。授权在各自软件内完成。

## 站点维护

这是静态网站。GitHub Pages 从 `main` 分支根目录发布。所有页面资源使用相对路径，不需要打包、第三方字体服务或访问令牌。需要本地预览时，在仓库根目录运行 `python -m http.server 4176 --bind 127.0.0.1`。

新版本沿用以下命名。将表格里的 `X.Y.Z` 换成同一个三段数字版本号。

| 产品 | Release 标签 | 安装包 |
| --- | --- | --- |
| CMF-FLOW | `cmf-flow-vX.Y.Z` | `CMF-Flow-Studio-X.Y.Z-Windows-x64.exe`、`CMF-Flow-Studio-X.Y.Z-macOS-arm64.dmg`、`CMF-Flow-Studio-X.Y.Z-macOS-x64.dmg` |
| Design Canvas | `design-canvas-vX.Y.Z` | `Design-Canvas-Setup-X.Y.Z-x64.exe` |

1. 创建草稿，上传对应产品的全部安装包，核对名称、大小与 SHA-256。
2. 在发行说明中加入二级标题 `## 版本说明`，下方逐行用 `- ` 列出更新点。网站展示前六条，每条最多 220 字。其他章节用新标题隔开。
3. 发布正式版本。网站读取最近 50 次公开发行，跳过草稿、预发布、缺少文件或没有校验信息的版本。浏览器会话缓存有效期为 10 分钟。
4. 官网的 `releases.js` 内置首发版本，GitHub API 不可用时保留已核验的下载链接。可随版本更新内置清单，更新前请核对文件和公开下载链接。新增系统或变更安装包命名时同步调整清单、产品说明和页面静态链接。

站点仅包含产品介绍、演示和下载资料。新发布的附件须为可公开分发的用户安装包。

## 素材

两段演示录自 CMF-FLOW 4.0.0 和 Design Canvas 2.0.0 的 Windows 客户端。页面中的 Inter 字体使用 [SIL Open Font License](assets/Inter-OFL.txt)。
