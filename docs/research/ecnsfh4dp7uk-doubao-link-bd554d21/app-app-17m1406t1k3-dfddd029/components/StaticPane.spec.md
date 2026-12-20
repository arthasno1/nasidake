# StaticPane 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/StaticPane.vue`
- 职责：纳指社群 / 免5开户 两个静态二维码卡片面板。

## 结构（对应原站 DOM id / class）
`#paneCom` / `#paneAcc`：`.fancard`（`.fant` 标题、`.fanq > img.fanqr`、`.fanh`、`.fannote`）。

## 状态与数据
props：suffix、title、alt、visible；二维码为本地素材 `@/assets/img/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/wechat-qr.webp`（webp，原站同图）。

## 交互行为
纯展示；二维码在 `.fanq` 内，长按菜单拦截规则对其放行（可长按识别）。

## 样式与依赖
卡片居中、二维码白底圆角；`.fanh` 长按提示、`.fannote` 灰字。
