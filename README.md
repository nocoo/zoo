<p align="center"><img src="public/assets/brand/icon-rounded.png" width="128" alt="Zoo logo" /></p>
<h1 align="center">Zoo / 小小动物岛</h1>
<p align="center">供家长陪伴 1.5–3 岁宝宝使用的中文看图认知小岛。</p>
<p align="center"><a href="https://zoo.hexly.ai">网站</a> · <a href="docs/README.en.md">English</a> · <a href="https://hexly.ai/projects/zoo">Hexly 项目档案</a></p>

## 这是什么

Zoo 是一个静态网页应用，用纸感卡通插画帮助孩子认识身边的世界。不测验、不排名、无广告、无需登录。建议亲子短时共同使用；数字 1–30、字母和汉字是可选的探索内容，不是这一年龄必须掌握的学习目标。

收藏保存在当前浏览器的本地存储中。网站没有账号、行为统计、广告或麦克风请求。朗读只播放预先生成的 MP3：304 张非数字/字母/拼音卡片的双语朗读（608 条）已全部使用 Gemini 录音，数字 1–30、字母 A–Z（86 条）与学拼音 50 张（100 条）使用 Edge 录音，不调用浏览器实时朗读。

## 功能

- 410 张认知卡，覆盖十六个分类；卡片包含拼音或字母大小写、名称及简短介绍。
- 全屏看图，支持左右滑动、前后翻页及电脑方向键；Escape 或关闭按钮返回原卡片并恢复焦点。
- 动物生活环境筛选、拼音分组筛选、1–30 连续浏览、随机探索、本机收藏及独立的中英文点读按钮；打开或切换卡片不自动朗读。
- 410 张插画分别提供 640 × 560 缩略图和原生 2048 × 1792 全屏 WebP，详情页预加载前后各两张图片；数字搭配对应数量的物品，字母搭配联想插画，学拼音采用教学体拼音搭配零重叠日常事物。
- 可添加到 iPhone 主屏幕，有限离线使用；右上角提供 Hexly 项目档案入口。

| 分类     | 卡片数量 |
| -------- | -------: |
| 动物朋友 |       60 |
| 认识数字 |       30 |
| 认识字母 |       26 |
| 学拼音   |       50 |
| 认识颜色 |       10 |
| 认识形状 |        8 |
| 我的家人 |        7 |
| 汉字宝宝 |       20 |
| 开口说说 |       37 |
| 天气自然 |       29 |
| 身边物品 |       37 |
| 缤纷水果 |       40 |
| 交通工具 |       15 |
| 蔬菜     |       13 |
| 饭桌食物 |       16 |
| 一起出门 |       12 |

## 使用

打开 [zoo.hexly.ai](https://zoo.hexly.ai)，选择分类后点击卡片。建议每次与孩子一起使用 5–10 分钟，再去真实的世界指一指、找一找。

在 iPhone 的 Safari 中点击“分享”→“添加到主屏幕”，可用「小小动物岛」独立打开。联网访问后，应用界面和最多 48 张最近浏览图片可以离线使用；未缓存图片仍需联网。音频和健康接口不进入离线缓存，不保证离线朗读。iOS 可能清理浏览器存储。关闭小岛的所有窗口再打开，才能启用已下载的新版本。

当前图库包含 410 张认知卡、16 个分类：所有 304 张非数字/字母/拼音卡片的 608 条双语 Gemini 录音已完成并集成，数字、字母（86 条）与学拼音（100 条）使用 Edge 录音（未做逐条听审发音审批）。开发与构建脚本离线选择已完成录音（Gemini 优先于 Edge），不调用外部语音或生图服务；后续生成、版本与部署均按单独授权执行。完整批次与录音保留规则见 [媒体管线与批次记录](docs/05-media-pipeline-and-batch-history.md) 和 [AGENTS.md](AGENTS.md)。

## 开发

使用 Bun 1.5.0 与 Node.js 26.15.1（`cf` CLI 与 `check:live` 仍依赖 Node）。本机安装须遵循机器的批准镜像源政策。

```sh
bun install --frozen-lockfile
bun run dev
bun run check
bun run check:assets
bun run build
bun run build:mac
```

`bun run build:mac` 会先执行网页构建，再通过 [build-mac.mjs](scripts/build-mac.mjs) 编译 [macos/](macos) 下的原生 Swift `WKWebView` 外壳，将 `.cloudflare/output/v1/workers/default/assets/` 资源打入本地离线应用 `dist-mac/小小动物岛.app`（`dist-mac/` 已加入 `.gitignore`，不引入 monorepo 拆分）。

开发服务监听 `127.0.0.1:7058`，本机 Caddy 提供 `https://zoo.dev.hexly.ai`。`bun run preview` 在相同端口预览构建结果，运行前应停止开发服务。Service Worker 仅在生产构建中注册；离线验证请在保留测试端口使用生产预览，不要缓存开发服务器。

```sh
bun run preview -- --port 17058
```

部署使用仓库安装的 Cloudflare CLI（`cf`）与 Build Output v1（`.cloudflare/output`）和操作者已有的 Cloudflare 登录：

```sh
bun run deploy:check
bun run deploy
```

`cloudflare.config.ts` 将静态资源 Worker `zoo` 绑定到 `zoo.hexly.ai`。无应用后端、数据库、绑定或运行时密钥。

构建生成匿名 `GET /api/live` JSON，包含 `status: "ok"`、`package.json` 的顶层 `version` 和构建时 Git HEAD 的 `revision`，响应为 `Cache-Control: no-store`。它只证明静态部署的可访问性与构建身份，不检查语音供应商或其他外部服务。发布必须从已提交源码构建，使 revision 与部署源码一致。

## 测试

```sh
bun run format
bun run lint
bun run typecheck
bun run check
bun run check:assets
bun run build
bun scripts/check-pwa.mjs
bun scripts/check-audio-player.ts
python3 -B scripts/check-audio-schedule.py
python3 -B scripts/generate-edge-audio.py --check
python3 -B scripts/generate-audio.py --check --bilingual-day
bun run check:live
```

内容检查验证分类数量、唯一 ID、图片存在性和数字读法；构建运行 `cf workers types && bun check --no-script` 与 `cf build`。PWA 检查覆盖应用文件、图片缓存上限、离线入口、缺图提示及音频/健康接口绕过缓存。健康检查通过 Node 运行 `vite preview`（`@cloudflare/vite-plugin` 本地 Worker 运行时）在随机本地端口启动 `.cloudflare/output/v1/workers/default/`，验证 GET/HEAD、JSON、版本、revision 和禁止缓存。

已有 Chromium 烟测覆盖分类、筛选、收藏持久化、全屏导航与关闭、数字 30、家长信息及 320/390/768/1440 px 布局；Chromium 也验证了离线重开和图片。WebKit 验证了在线移动布局与导航，但自动化离线重载返回内部错误。真实 iPhone 主屏幕、状态栏、离线使用及 iOS/Android 触摸和实际发音仍需设备验证。这些是基础验证，不是完整质量审计。

## 技术栈

- React、TypeScript、Vite：静态应用、交互与构建。
- [animal-island-ui](https://github.com/guokaigdg/animal-island-ui)：界面控件与基础样式；`naive-icons`：界面图标。
- 原生 Service Worker、Web App Manifest 与静态 MP3 录音：有限离线、主屏幕安装与朗读。
- Cloudflare Workers Static Assets：静态托管与构建健康文件。

## 文档

- [文档目录与双语 Gemini 录音计划](docs/README.md)
- [维护约定与本地语音任务](AGENTS.md)
- [高清插画原始记录与导出流程](design/art/hd/README.md)
- [Hexly 项目档案](https://hexly.ai/projects/zoo)

`public/art/hd/`（原 176 张）、`public/art/expansion/`（扩展与追加 159 张）、`public/art/foundations/`（基础认知 25 张）和 `public/art/pinyin/`（学拼音 50 张）共同包含全部 410 张插画的高清图与缩略图，首页不下载整个集合。`public/art/hero.webp` 保留原始主视觉；旧图集分辨率素材归档在 `design/art/legacy-delivery/`。`design/art/` 保留原始 PNG、提示词、行优先主题顺序、处理脚本和联系表。卡片插画由 Azure OpenAI `gpt-image-2.5-sunburst` 通过 Workflow 图像生成流程制作。UI 库和图标包在各自分发包中保留 MIT 声明。

## 许可证

[MIT](LICENSE)。
