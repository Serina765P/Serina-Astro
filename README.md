# Serina-Astro

[blog.serina.top](https://blog.serina.top) 的源码：Astro + Tailwind CSS 4 + Pagefind，由 GitHub Actions 构建并部署到 Cloudflare Pages。

## 本地开发

```bash
npm install --include=dev
npm run dev       # http://localhost:4321
npm run admin     # 本地管理后台 → http://127.0.0.1:4320
npm run build     # 构建 + pagefind 搜索索引 → dist/
npm run preview   # 预览构建产物
```

### 远程与手机端预览

默认 `astro dev` / `astro preview` 仅监听本机回环地址。如需在远程开发时用手机浏览器验收完整静态产物（含 Pagefind 搜索与正式 CSS）：

1. 构建并绑定全部网卡启动预览（[astro.config.mjs](astro.config.mjs) 已为 `vite.server` 与 `vite.preview` 放行 `allowedHosts: true`，支持反向代理/中转域名访问）：

```bash
npm run build
npm run preview -- --host 0.0.0.0 --port 4321
```

2. 通过端口转发或临时 HTTPS 隧道暴露本地 `4321` 端口：
   - **Pinggy（亚太节点，推荐，无并发限速）**：

     ```bash
     ssh -T -p 443 -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R0:127.0.0.1:4321 qr+ap@a.pinggy.io
     ```

   - **Cloudflare Quick Tunnel**（若节点 DNS 正常可用）：

     ```bash
     cloudflared tunnel --url http://127.0.0.1:4321 --no-autoupdate
     ```

   - **注意**：`localhost.run` 免费节点会对并发 CSS/JS 请求施加密集限速，不建议用于多资源静态站验收。

3. 验收结束后及时停止预览服务器与隧道进程：

```bash
npx astro preview stop
```

### 管理后台

`npm run admin` 在 `127.0.0.1:4320` 拉起 Vite + Vue 3 + Nuxt UI v4 单页界面（`admin/`）与
Node API 服务（`scripts/admin/`），仅本机可访问。界面采用 Nuxt UI 仪表盘：可折叠侧栏、
Vue Router 路由（`/site`、`/posts`、`/shuoshuo`、`/taxonomy`、`/assets`）、自定义品牌蓝
主色与跟随系统的明暗切换。

已交付「站点与友链」「说说」「URI 对照」「文章」与「素材管理」全部 5 大面板：

- 「站点与友链」读写 `src/data/site-info.json` 的简介、社交外链与友链，不会改动
  `heroTitle` / `heroMark`。
- 「说说」聚合 `src/data/shuoshuo/<沪年>.json` 并按时间倒序展示；发布时以 `local_<时间戳>`
  为 ID、`type: MAIL`、东八区当前时间置顶写入当前上海年份分片；行内编辑支持修改内容、
  标题与发布时间，跨年时自动迁移分片并同步两侧 `count`；删除后重算计数。
- 「URI 对照」读写 `src/data/taxonomy.json` 的分类/标签中文 → 英文 slug 映射与分类莫兰迪
  配色；读取时递归扫描 `src/content/posts/**/*.{md,mdx}` 的 frontmatter，把未映射词条在
  顶部横幅列出，可直接填 slug 补录；新增、修改、删除均原子写回。
- 「文章」浏览、搜索、筛选与新建文章，Frontmatter 表单与正文共用同一次原子保存。正文使用
  `md-editor-v3` 左右分栏、同步滚动、字数统计并跟随明暗主题；粘贴或拖入图片会直传
  `src/content/posts/<slug>/` 并插入 `![说明](<slug>/文件名)`；工具栏可打开表情/贴纸图鉴
  插入 `:shortcode:`；输入新分类/标签时就地登记 slug 与配色并写入 `taxonomy.json`。
- 「素材管理」浏览与检索表情（emoji）及贴纸（sticker）两套独立图鉴；支持修改短代码并执行
  两阶段安全重命名与注册表写回；支持维护关键词与套装显示名、批量修改套装短代码前缀；
  改名前自动扫描正文与说说对旧短代码的引用并实时预警。旧脚本 `scripts/asset-editor.mjs`
  已退役，管理入口完全收敛至后台。

所有保存都先写同目录临时文件再原子 rename，JSON 固定 2 空格缩进。服务不做任何 Git 提交或推送。

## 部署

线上站点由 GitHub Actions 构建并上传到 Cloudflare Pages（`.github/workflows/deploy.yml`）。除说说邮件管道外，普通 push 只跑 CI（`.github/workflows/ci.yml`），不会更新线上内容。

| 场景 | 触发 |
| --- | --- |
| 显式发布 | 在 main 头部打 `deploy-*` 标签并推送 |
| 手动发布 | Actions → Deploy → Run workflow（或 `gh workflow run deploy.yml`） |
| 说说邮件管道 | Worker 提交 `src/data/shuoshuo/**` 后自动发布 |

标签和手动发布都要求目标提交是 main 头部：Deploy workflow 会先校验，其他提交直接失败。

```bash
git fetch origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo "标签必须打在 main 头部"; exit 1; }
tag="deploy-$(date +%Y%m%d-%H%M%S)"
git tag "$tag"
git push origin "$tag"
```

Deploy workflow 依次跑 `lint`、`test`、`check`、`build`，然后把 `dist/` 上传。上传命令等价于：

```bash
npx wrangler@4 pages deploy dist --project-name=<项目名> --branch=main
```

workflow 还会附加 `--commit-hash` 与 `--commit-message`。

### 一次性配置

1. Cloudflare Pages 项目 → Settings → Builds & deployments → Branch control：关闭 **Enable automatic production branch deployments**，Preview deployments 设为 **None**。构建命令与输出目录保留即可，不再使用。
2. 创建 API token（Account API token 或 user token 均可，Pages 对两者都支持）：
   - 权限只选 **Account → Cloudflare Pages → Edit**；
   - Account resources 限定到本站所在账户，Zone resources 留空；
   - 不要设 Client IP 过滤（GitHub runner 出口 IP 不固定），TTL 设为 1 年后轮换；
   - 不要用 Global API Key，也不需要 Workers 权限（邮件 Worker 仍单独 `wrangler deploy`）。
3. 在 GitHub 仓库写入凭据和项目名：

```bash
gh secret set CLOUDFLARE_API_TOKEN
gh variable set CLOUDFLARE_ACCOUNT_ID --body "<account id>"
gh variable set CLOUDFLARE_PAGES_PROJECT --body "<pages project name>"
```

站点仍受 Pages 的 20,000 文件 / 25 MiB 单文件限制；当前 `dist` 751 个文件、最大约 1 MB。

回滚：重新勾选自动部署（并按 `AGENTS.md` 同步更新 README 与 CONTEXT）、删除 Deploy workflow、吊销 API token。

## 写内容

- **文章**：Markdown 丢进 `src/content/posts/`，frontmatter 必填 `title`、`date`；标签/分类可直接写中文（slug 映射见 `src/site.config.ts`）。正文图片放在对应文章目录中；可选封面写 `cover: ./cover.webp`，需要置顶时写 `pinned: true`。
- **说说**：给 `shuo@serinap.top` 发封邮件（正文即内容，主题可选作标题），Email Worker 自动提交数据并触发 Deploy workflow；实现与部署见 [`worker/`](worker/README.md)。

说说数据按上海时区分片存放于 `src/data/shuoshuo/<年份>.json`，每个文件保留 `{ source, fetched_at, count, items }` 信封结构。

## 字体

正文用系统字体栈（`--font-sans`，按平台回退到 PingFang、雅黑、Noto 等），不加载正文网页字体；首页标题与各页面 h1 的朝华标题明朝体是构建期由 ZeoSeven item 2101 子集化的本地 woff2（`public/fonts/hero-mincho.css`，覆盖 hero 文案与页面标题字符），构建失败时首页才回退 CDN。文章标题的思源宋体（Noto Serif SC 700）同样是构建期子集：`scripts/build-heading-font.mjs` 扫描文章 h1 / h2 的字符，从 Google Fonts 取子集（当前 363 字 / 约 70KB → `public/fonts/heading-serif.css`），生成失败时回退系统衬线。两套字体产物都不入库。许可见各条目页。

## 授权与版权

- **仓库代码**：基于 [MIT 许可协议](LICENSE) 开源，`Copyright (c) 2025 芹菜P`。
- **原创文章**：Frontmatter 显式标注 `license: original` 的文章，基于 [知识共享署名-非商业性使用-相同方式共享 4.0 国际许可协议 (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans) 授权。
- **未标注文章**：未标注 `license: original` 的文章保留所有权利，不适用上述 CC 授权。
- **第三方素材**：站点中包含的第三方素材、角色及游戏素材、表情包与贴纸、专辑封面、引用文本、翻译、CDN 字体及开源依赖包等，版权与许可均归原权利人所有，不因上述声明而被重新授权。
