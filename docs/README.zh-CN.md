# ReadmeZoom

把最多四张截图做成 GitHub README 里的动画导览。标出想展示的细节，导出动画，再复制 Markdown。

[在中文编辑器里试用此示例](https://suzhiboy.github.io/readmezoom/?example=almanac&lang=zh) · [观看实操视频](https://suzhiboy.github.io/readmezoom/launch/walkthrough-zh.mp4) · [English](../README.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/readme-demo.png">
  <img src="./assets/readme-demo.svg" alt="Almanac 示例界面导览，依次展示项目概览、项目卡片和侧栏。">
</picture>

打开编辑器后，可以直接点「播放」预览，也可以点「更换图片」开始编辑自己的截图。图片处理在浏览器本地完成，无需账号或上传，导出文件也没有强制水印。

## 试用示例

- [项目看板](https://suzhiboy.github.io/readmezoom/?lang=zh)展示横屏网页应用。
- [终端命令](https://suzhiboy.github.io/readmezoom/?example=terminal&lang=zh)依次介绍命令、结果和报告。
- [手机应用](https://suzhiboy.github.io/readmezoom/?example=mobile&lang=zh)演示如何导览竖屏截图。
- [双截图导览](https://suzhiboy.github.io/readmezoom/?example=walkthrough&lang=zh)从项目看板淡入项目详情。[查看导出的 SVG](https://suzhiboy.github.io/readmezoom/launch/two-screenshot-tour.svg)。

每个示例都有可以编辑的焦点。在编辑器里点「查看示例」即可切换或复制链接。

在双截图示例里点「新建导览」，可从自己的截图开始，重新添加焦点。

## 使用方法

1. 粘贴或拖入 PNG、JPEG、WebP 截图，也可点击「更换图片」。
2. 点击需要聚焦的位置，在侧栏调整说明、缩放倍数和停留时间。按「播放」查看运镜。
3. 下载导出文件，把生成的 Markdown 粘贴到 README 中。如果动画放在与 `README.md` 同级的 `assets` 文件夹里，在「素材目录」中填 `assets`，即可生成 `![项目导览](./assets/readme-demo.svg)` 这样的引用。把 README 和导出文件一起提交。

需要演示多个界面时，点「添加截图」，一段导览最多四张。可按缩略图切换编辑，再用箭头调整顺序。导出画幅以第一张图和主题边框为准，其他图片等比放入，播放时在截图间淡入淡出。SVG、GIF 和 MP4 导出整段导览，PNG 则以第一张图作为封面。

SVG 适合嵌入 README。需要更广泛的兼容性可选 GIF。PNG 是静态全景。浏览器支持 H.264 编码时，还可以导出静音的 24 帧每秒 MP4，用于社交平台或视频附件。[查看 MP4 导出示例](https://suzhiboy.github.io/readmezoom/launch/tour-example.mp4)

选择 SVG 或 GIF 时，可以勾选减少动态效果选项，再下载动画与 PNG 两个文件，复制会自动选择静态图片的 HTML 代码。MP4 生成的是视频链接。

点击「连同图片保存导览」，即可下载包含所有截图、焦点和导览样式的 JSON 文件。之后用文件夹按钮打开它，就能继续编辑。分享前请确认每张图都可以公开。要在另一张图上复用当前焦点和样式，可以选择「保存项目设置」。

在十张真实网页截图中，默认 SVG 导出比 GIF 的体积中位小约 68%。[查看实测数据与导出设置](benchmark.md)。

## 本地开发

需要 Node.js 22.16 或更高版本。

```sh
npm ci
npm run dev
```

欢迎在[案例收集](https://github.com/suzhiboy/readmezoom/issues/new?template=showcase.yml)分享你制作的公开 README 导览。也可以提交[首次试用反馈](https://github.com/suzhiboy/readmezoom/issues/new?template=first-use.yml)，告诉我们导出用了多久，或卡在了哪一步。

[MIT 许可证](../LICENSE) · [依赖许可证](../public/third-party-notices.txt)
