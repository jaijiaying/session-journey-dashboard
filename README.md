# 会话旅程分析看板

独立运行的中文交互式前端。下载或克隆后，在浏览器打开 index.html。也可在仓库目录运行 `python3 -m http.server 8000`，访问 http://localhost:8000。

| 页面或文件 | 用途 |
|---|---|
| index.html | 总览、多轮推荐漏斗、热力图、支付分布和策略帕累托前沿 |
| details.html | 推荐品类、可拖动路径、会话明细 |
| correlations.html | 探索动作、路径与结果的关联 |
| dashboard.js | 筛选、图表、指标计算和会话侧栏 |
| touch-analysis.js | 逐轮观察窗口、反应分布和事件时间轴 |
| demo.js | 生成 72 条虚构会话和演示事件，无需后台服务 |

演示比例仅用于检查界面与交互。支付指标采用首次支付标签时间。配套抽取与核验工具见 [session-data-backfill](https://github.com/jaijiaying/session-data-backfill)。
