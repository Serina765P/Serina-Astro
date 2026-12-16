---
name: ux-mobile-constraints
description: >-
  Serina-Astro 全站移动端与桌面端 UX 设计约束规范。在新增、重构或评审交互组件、弹窗抽屉、动效、导航、首页流与文章排版时使用。
---

# UX 与移动端交互约束规范（Serina-Astro）

用于守住全站的交互稳定性与移动端可用性边界，避免重复造轮子或回退到仅适配鼠标的交互。

## 1. 优先复用成熟交互原语，禁止裸手写复杂交互
- **弹窗 / 抽屉 / 底部表单**：使用 `reka-ui`（`Dialog`、`Tabs`）与 `vaul-vue`（`Drawer`）承接焦点陷阱、背景滚动锁定、`Esc` / 遮罩关闭、下拉手势关闭。禁止裸用 `<details>` 充当全屏/悬浮抽屉。
- **图片预览灯箱**：统一由 `photoswipe` 承接双指缩放、双击放大、下拉手势关闭与图库滑动，禁止手写 `<dialog><img></dialog>`。
- **悬停与按压动效**：统一由 `motion`（`hover()`、`press()`、`inView()`、`animate()`）管理，禁止直接把裸 `pointerenter` 挂在导航/列表上引发触屏粘滞 hover。

## 2. 触屏与鼠标隔离契约
- 纯悬停视觉位移与阴影抬升（如 `.card-lift`、封面 hover 缩放）必须包在 `@media (hover: hover)` 内。
- 触屏（`@media (hover: none)`）不得静默失效：
  - 聚光灯卡片 `[data-spotlight]` 在触屏按下时触发落点光斑脉冲并自动淡出；
  - 置顶扫光与 SVG 描边在入屏（`inView`）时自动播放一次；
  - 磁吸列表在触屏下提供瞬时按压反馈并自动复位，不残留 `.is-hovered`。

## 3. 触控热区、字号与安全区
- **最小触控热区**：可交互按钮、图标开关、关闭钮与列表项热区不小于 `44×44px`（视觉尺寸较小时用 `::after` 扩展热区）。
- **防 iOS 表单自动缩放**：移动端所有 `<input>` / `<textarea>` / `<select>` 的 `font-size` 不得低于 `16px`（`text-base`）。
- **安全区与动态视口**：底部悬浮控件（TOC 胶囊、返回顶部、Toast）必须叠加 `env(safe-area-inset-bottom)`；弹窗与抽屉滚动容器优先使用 `dvh`，防止被虚拟键盘或系统地址栏遮挡。

## 4. 首页信息密度与文章可读性
- **禁止移动端双套导航**：`< lg` 视图下已有顶栏 `<Header>` 时，首页工作台不得再次渲染头像、8 项站点导航或搜索/主题重复工具栏。
- **筛选条单行可达**：多分类筛选在窄屏使用横向可滚单行轨道（不折成多行），并与 URL 查询参数同步以支持浏览器返回恢复。
- **文章正文密度**：桌面端（`>= 48rem`）维持 `17px / 1.85` 舒适阅读节奏；移动端（`< 48rem`）使用 `15px / 1.7` 与收敛的单侧边距，确保 375px 宽手机每行稳定容纳约 20–23 个汉字。

## 5. Astro ClientRouter 生命周期纪律
- 全站脚本与第三方库实例（`PhotoSwipeLightbox`、`motion`、TOC）必须在 `astro:before-swap` 销毁旧监听器并清理状态，在 `astro:page-load` 按当前 DOM 重建。
- Vue Island 若用于全站常驻壳层（如全局搜索弹窗），优先使用 `transition:persist` 或在换页前主动关闭打开态抽屉/弹窗。
