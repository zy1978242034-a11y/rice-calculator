# 虚拟晶圆厂 · 值班 PE

3D 厂房里的工艺异常排查模拟。纯静态网页，不需要服务器，模拟计算都在浏览器里完成。

## 模型

| 工序 | 公式 | 来源和取值 |
|---|---|---|
| 多晶硅 CVD | Grove 模型：表面反应（Arrhenius，1.6 eV）与气相传质串联 | 形式公开，参数虚构 |
| 热氧化 | Deal-Grove：x² + Ax = B(t + τ)，干氧 1000 ℃ 常数 | 常数取自公开文献的常用值；用气压、水分修正是简化处理 |
| 干法刻蚀 | 功率、气体流量的幂函数 × 腔壁状态 | 示意用经验式，指数为假设 |
| CMP | Preston 式：RR = Kp·P·V | 形式公开，参数虚构 |

设备参数、管制界限、费用和故障大小都是虚构的。不要写入任何公司的真实参数、良率或异常案例。

## 文件

- `js/sim.js` 工艺模型、17 种故障、产线和 SPC 判定；`js/game.js` 调查动作和评分；`js/cases.js` 8 个固定案例和随机案例；`js/text.js` 日中文本，`js/en.js` 英文，`js/i18n.js` 界面文字和语言切换（中文、日语、英语，每次只显示一种，网址加 `?lang=ja` 可直接指定）。
- `js/theory.js` 理论：11 个工艺步骤和 4 个品质主题的三语内容；`js/section.js` 随步骤变化的 3D 芯片断面。
- `js/world.js` 厂房；`js/inside.js` 设备剖面；`js/stage.js` 相机和操作；`js/chart.js` 图表；`js/main.js` 界面；`js/report.js` 日语报告。
- `vendor/three.js` 由 `tools/vendor_entry.js` 用 esbuild 打包（three 0.188.0，MIT）。

## 检查

    node fab/tools/test_cases.mjs   # 案例和 200 个随机案例都能生成，文字齐全
    node fab/tools/test_game.mjs    # 按标准解法和错误结论各打一遍，检查评分

改动文件后，把 `sw.js` 里的 版本号（`fab-v3`）加一，旧的离线缓存才会清理。
