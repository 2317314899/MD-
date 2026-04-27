# MD 文件查看器

基于 Electron 的本地 Markdown 文件查看桌面应用，支持 Windows 平台。

## 功能

- 打开和预览 `.md` / `.markdown` 文件
- 拖拽文件到窗口直接打开
- 支持 GFM（GitHub Flavored Markdown）表格、任务列表等
- 代码语法高亮（highlight.js）
- 浅色 / 深色主题切换（`Ctrl+T`）
- 最近打开文件记录
- 外部修改自动刷新（文件监听）
- 系统托盘常驻，关闭窗口不退出
- 关联 `.md` / `.markdown` 文件类型
- 命令行传参：`MD文件查看器.exe document.md`
- 单实例运行

## 技术栈

- **框架**: Electron + electron-vite
- **渲染**: React 18 + react-markdown
- **Markdown 扩展**: remark-gfm + rehype-highlight
- **语言**: TypeScript

## 开发

```bash
# 安装依赖
npm install

# 启动开发模式
npm run dev

# 构建
npm run build

# 打包为 Windows 安装包
npm run package
```

## 项目结构

```
├── src/
│   ├── main/          # Electron 主进程
│   ├── preload/       # 预加载脚本
│   └── renderer/      # React 渲染进程
├── resources/         # 应用图标
├── scripts/           # 辅助脚本
├── electron-builder.yml   # 打包配置
└── electron.vite.config.ts # Vite 配置
```

## 许可

Copyright © 2026
