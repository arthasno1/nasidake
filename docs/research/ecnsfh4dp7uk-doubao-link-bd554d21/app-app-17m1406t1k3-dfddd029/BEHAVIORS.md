# 交互行为记录（原站观测 + 复刻实现）

## 数据源与刷新机制

| 数据 | 来源 | 刷新/缓存 |
|---|---|---|
| 场内 ETF 行情（现价/涨跌/IOPV/成交额） | `https://qt.gtimg.cn/q=sh513100,...`（script 注入，`v_shXXXXXX` 变量） | 每 5 秒轮询；7 秒超时显示「超时」；请求中再次触发则挂起一次 |
| 指数现货 | `qt.gtimg.cn/q=s_usNDX,s_usINX,s_usDJI` | 随 poll 前置钩子刷新 |
| 期货（NQ/ES/YM/NK/HSI/CL/OIL/GC/SI/HG/NG/VX…） | 新浪 `GlobalFuturesService.getGlobalFuturesMinLine` JSONP | 每次 poll 前置；5 秒内不重复 |
| LOF 净值（无 IOPV 时） | `fundmobapi.eastmoney.com/FundMNewApi/FundMNNBasicInformation` JSONP | 当日缓存 localStorage |
| 管托费 | `FundMNDetailInformation` JSONP | 当日缓存 |
| 区间收益（表格近一周…近10年） | `FundMNPeriodIncrease`（XHR）+ 失败回退 `FundMNHisNetList` 现算 | 当日缓存 `fund_ret_nav_calc_v5` |
| 场外额度/统计 | 内置 `OTC(17)` / `SPOTC(6)` 表 + 东财实时申购状态 | 当日缓存 `qDate/statDate` |
| 估值走势 | `historyofmarket.com/api/ndx|sp5...` daily.json + forward-pe.json | 打开面板加载 |
| 恐慌指数 | VIX 期货实时（腾讯）+ 内置近一年/近十年分段配置 | 面板可见时每 5 秒刷新 |
| 历史溢价（详情） | `fund.eastmoney.com/pingzhongdata/<code>.js` 净值 + `web.ifzq.gtimg.cn` 日 K 不复权收盘 | 内存缓存，取近 120 个交易日 |
| 十大重仓 | `FundMNInverstPosition` XHR | 按基金缓存 |
| 指数分时抽屉 | 腾讯 `usMinute/query` + 新浪期货 `minLine_1d` | 打开时立即 + 每 5 秒 |
| 相关资讯 | `search-api-web.eastmoney.com/search/jsonp`（6 条） | 打开抽屉加载 |
| 排行榜 | 东财 `fundMNRank`（FundType 3/4/6 分页 30 条/页，并发 5）+ 批量腾讯实时行情（200 只/组）+ `FundMNHisNetList` 现算近 10 年 | localStorage 缓存，排行榜行情 60 秒刷新 |
| 收益对比 | 场内自选 + 场外额度对应指数基金；`FundMNPeriodIncrease` 并发 3，失败回退净值现算 | 当日 localStorage 缓存 |
| 访问统计 | `busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js` | 本地缓存 `nz_bs_cache_v1` |

> 说明：在本次验收环境里，东财 XHR 类接口（`FundMNPeriodIncrease / fundMNRank / FundMNInverstPosition`）在浏览器内返回 `{ErrCode:61136403,ErrMsg:"网络繁忙，请稍后重试！"}`，原站与复刻版表现完全一致（排行榜提示「数据拉取失败」、对比/收益列显示「—」）；JSONP/script 类接口（腾讯行情、新浪期货、东财 JSONP、search JSONP、pingzhongdata、日 K）均正常返回。

## 顶部与导航

- 5 个标签点击切换主面板（`ui.tab`）：`prem / quota / val / com / acc`。
  - `com/acc`：停止轮询，meta 清空。
  - `val`：停止轮询，meta =「估值 / 近10年」，进入上次子面板（默认纳指估值）。
  - `quota`：停止轮询，默认排序 额度 降序（`qKey='lim', qDir=-1`），当日未拉取则加载额度/统计；meta =「额度 MM-DD / 额度拉取中」+「共 17/6 只」。
  - `prem`：meta =「行情 HH:MM:SS / 共 N 只」，恢复 5 秒轮询。
- 页面可见性：切到后台隐藏时停止轮询；回到前台且当前在 `prem` 时立即 poll 并重启定时器。
- 标题 `纳指群主` 在 1 秒内连点 3 次切换 `#ownerStats`（访问统计面板）；关闭按钮 `.os-x`。
- 恢复默认：点击 `恢复默认` 打开确认框「恢复默认清单？」→ 确认后自选/分类重置为 20 只内置清单，toast「已恢复默认清单，共 20 只」。
- 顶部指数胶囊点击打开对应分时抽屉（`ndx / sp / dji`）。

## 场内溢价表

- 分类 chips 按 `market.cat` 过滤；chip 文案含计数（其他分类合并为「其他 N」）。
- 表头单击排序：同列再点反向；`name` 默认升序，其余列默认降序；当前列显示 `↑ / ↓`。
- 表格横向滚动时 `#premHeadWrap` 同步 `scrollLeft`；第一列 sticky。
- 每行点击（非长按）打开行情详情抽屉。
- 长按行 520ms：行高亮 `.lp`，在指针位置上方 58px 弹出「删除自选」菜单（`#lpMenu` + 透明遮罩 `#lpMask`），长按触发后 800ms 内抑制 click；移动超 10px 取消；菜单点删除 → 移除自选 + toast「已删除该基金」。
- 搜索框输入（防抖 220ms）：腾讯 `smartbox.gtimg.cn/s3`（仅保留 sh/sz/bj 的 ETF/LOF，最多 9 条），无结果时用东财 `FundSearchAPI.ashx` 兜底再以腾讯行情校验；下拉项 `mousedown` 选中即添加自选；无结果提示文案区分 6 位代码/名称；回车或「添加自选」按代码添加（支持逗号/空格批量），非法 toast「请输入 6 位基金代码」。
- 「提醒」按钮：有已启用且填了阈值的规则时加 `.on`（红底）；有规则命中时加 `.live`。
- 表格与额度表禁止右键菜单；页面全局禁用 `contextmenu/selectstart/dragstart`（`INPUT/TEXTAREA/IMG/.fanq` 例外，保证二维码可长按识别）。

## 场外额度

- 分段 `纳指额度 / 标普额度` 切换（`ui.qCat`），切换重置排序为额度降序。
- 表头排序逻辑同主表；`额度` 列在暂停时显示「暂停」；同额度按收益降序。
- 表格横向滚动同步 `#qHeadWrap` 的 `scrollLeft`，首列吸顶。

## 市场情绪

- 分段切换 `ndx / sp / vol`；进入估值面板时先加载当前，800ms 后预热另一个。
- 估值图 SVG：双 Y 轴（点位蓝、PE TTM 橙），悬停/触摸显示竖线与气泡（日期、点位、PE），鼠标离开隐藏。
- 恐慌指数：`loadVol` 拉取历史/分段，`loadVolLive` 拉取 VIX 期货实时（价格、涨跌幅、时间），渲染分段条高亮、sparkline canvas（DPR 适配）、近一年最高/均值/最低、近十年分位与说明；窗口 resize 重绘。

## 抽屉与弹窗

- `#mask` 显示条件：`q / idx / alert / rank / cmp` 任一抽屉打开；点击遮罩按优先级关闭：行情详情 → 指数分时 → 价格提醒 → 排行榜 → 收益对比。
- **行情详情 `#qsheet`**：标题为规范化名称（含「联接」高亮），显示代码、现价与涨跌幅（红涨绿跌）、删除/加入自选按钮（删除走确认框并在确认后关抽屉；加入后 toast「已加入自选」，自选上限 60）；跟踪指数行（指数点位/涨跌 + 对应期货）；历史溢价统计 4 格（最新溢价率、溢价分位、最低、最高）与 canvas 折线图（近 120 日，悬停/触摸十字线 + tip 显示溢价率/日期/收盘/估值，触摸横向拖动时 `preventDefault`）；十大重仓股（盘中/盘前/盘后/夜盘/休市状态标签、报告期、排名、名称代码、占比、涨跌幅）。
- **指数分时 `#ixsheet`**：标题「<名称> · 行情」；指数组与期货组各 2 格（最新、涨跌幅，红/绿着色）；十大重仓股；底部数据来源说明；打开每 5 秒刷新。点「资讯」打开 `#ixNewsSheet`（另带 `#ixNewsMask` 遮罩），列表 6 条外链（新窗口打开，仅允许 http/https），副标题「<名称> · 最新 6 条」。
- **相关资讯**打开时标题/列表元素与遮罩独立于主抽屉。
- **基金排行榜 `#rkSheet`**：默认按近 10 年降序、显示前 120 行；表头点击排序（同列反向），表头文字带 `↓/↑`；滚动到底部前 260px 或点击「加载更多（还有 N 只）」追加 120 行；副标题「更新 MM/DD HH:MM（· 近10年计算中 x/y）」；空/加载/错误三种占位行；行点击 → 关闭排行并按排行缓存行情合成临时报价后 120ms 打开详情，同时用腾讯单只行情补全；面板打开期间 60 秒刷新一次排行行情。
- **收益对比 `#cmpSheet`**：分段「纳指对比 / 标普500对比」；默认按近3年降序；副标题「纳指/标普500 · 场内 + 场外 · 加载中 x/y 或 共 N 只 · 区间收益率（净值增长，不包括溢价波动）」；行首标签 `场内(ex) / LOF(lof) / 场外(otc)`；6 列近1/2/3/5/10年，未加载显示 `…`，无值 `—`；表格宽 `--pw × 1.373334` 横向滚动。
- **价格提醒 `#alSheet`**：贴顶抽屉；默认两条规则（单只/价差）当本地无配置；卡片含序号、类型、开关（关闭时表单半透明禁用）、删除 ×、基金下拉（自选列表「名称 代码」）、大于/小于、阈值输入（输入时限制最多两位小数与 ±100，失焦取整两位并写回）；「＋单只基金 / ＋两只溢价差」最多 5 条（满 5 禁用）；保存时收敛阈值、写 localStorage `nz_alert_v1`、关抽屉、toast「提醒已开启/已关闭」并 800ms 后判定一次；输入控件聚焦后 260ms 滚到居中。
- **提醒弹窗 `#alDlg`**：标题「溢价提醒 · 行情时间」，行文案含序号 ①②③④⑤、基金名与代码、实时/净值溢价率、比较符与阈值；同一规则同一条件 5 分钟内不重复弹出。
- **通用确认框 `#dlg`**：标题/描述/取消/确认（确认文案可定制），点遮罩或取消关闭。
- **Toast**：底部居中，1.8 秒自动消失。

## 尺寸与吸顶

- `PageView` 在挂载、resize、visualViewport resize、tab 切换后计算：`--hh`（header 高度）、`--app-h`（视口高）、`--th`（`#premHeadWrap` 高度）、`--qh`（额度分段条高度）。
- `PremPane` 用 ResizeObserver 监测 `.tblwrap` 宽度更新 `--pw` 与 `--rh`（`.premhd` 高度）。
- 排行/对比抽屉打开时把自身 `clientWidth` 写入 `--pw` 控制表格宽度。

## 本地存储键

- 自选/分类：`fundprem_watch_v2`、`fundprem_cat_v2`（由 `src/data/index.ts` 定义；兼容旧清单迁移）
- 溢价高低：`fundprem_ext_YYYY-MM-DD`
- 净值缓存 `fundnav_v4`、管托费缓存 `fundfee_v1`、场外统计 `fundq_stat_v3`、场外额度 `fundq_cache_v1`、重仓缓存 `fundhold_v1`
- 区间收益缓存 `fund_ret_nav_calc_v5`、排行缓存 `nz_rank_v4` / `nz_rank_q_v2`（5 分钟）/ `nz_rank_10y_v1` / `nz_fundtype_v1`、对比缓存 `fund_cmp_ret_v1_<date>`、提醒配置 `nz_alert_v1`、访问统计缓存 `nz_bs_cache_v1`
