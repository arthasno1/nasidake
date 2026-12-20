# OwnerStats 规格

- 文件：`src/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/OwnerStats.vue`
- 职责：隐藏的访问统计面板（连点标题 3 次可见）。

## 结构（对应原站 DOM id / class）
`#ownerStats`：`.os-x`、`.os-t`、两行累计浏览 `#busuanzi_value_site_pv` / 访问人数 `#busuanzi_value_site_uv`。

## 状态与数据
挂载时先读本地缓存 `nz_bs_cache_v1` 兜底，再动态注入 busuanzi 统计脚本（`data-busuanzi` 防重复），每 800ms 轮询到数字后写回缓存（最长 20 秒）。

## 交互行为
点 × 关闭（`ui.ownerStatsOn=false`）。

## 样式与依赖
fixed 右下（right 10 / bottom 84），z-index 200，深色卡片。
