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

内容

- `js/sim.js` 工艺模型、17 种故障（另有“偶然波动”，即误报）、产线和 SPC 判定；`js/cases.js` 18 个固定案例和随机案例；`js/game.js` 调查动作、评分和断点续做（重放动作记录）。
- `js/theory.js`、`js/theory2.js` 理论 26 页：总览、13 个工艺步骤、DRAM、测试封装、品质方法。`js/lab.js` 20 个小实验，图随滑块按公式重算。
- `js/route.js` 学习路线：7 个单元、81 项。`js/drill.js` 出题：晶圆图、管制图、看记录找原因、计算、术语和读音。`js/atlas.js` 异常图鉴，特征由模型算出，不是手写的。
- `js/text.js` 日中文本，`js/en.js` 英文，`js/i18n.js` 界面文字和语言切换（每次只显示一种，网址加 `?lang=ja` 可直接指定）。`js/report.js` 异常报告。

画面

- `js/world.js` 厂房；`js/inside.js` 设备剖面；`js/section.js` 芯片断面；`js/scenes.js` ALD、DRAM、拉晶、探针、堆叠；`js/fx.js` 粒子等共用部件；`js/stage.js` 相机、操作和帧率控制。
- `js/main.js` 主界面；`js/pages.js` 学习、练习、图鉴、小实验、记录；`js/chart.js` 图表；`js/ui.js` 共用的小函数；`js/store.js` 本机存档；`js/audio.js` 播放录音。
- `vendor/three.js` 由 `tools/vendor_entry.js` 用 esbuild 打包（three 0.188.0，MIT）。

## 日语录音

`audio/*.m4a` 由 VOICEVOX 生成，使用时须标明 **VOICEVOX:青山龍星**（网页里在“资料 → 记录”最下方）。文件名是日语原文的哈希值，所以改了日语文本就要重新生成；没有录音的句子不显示播放按钮。步骤写在 `tools/make_audio.py` 开头，读错的词在同一文件的 `READ` 里更正。

## 检查

    node fab/tools/test_cases.mjs   # 案例和 200 个随机案例都能生成，文字齐全
    node fab/tools/test_game.mjs    # 按标准解法和错误结论各打一遍，检查评分和断点续做
    node fab/tools/test_drill.mjs   # 1500 道题的选项和答案、学习路线、每种故障都能区分

改动文件后，把 `sw.js` 里的版本号（`fab-v4`）加一，旧的离线缓存才会清理。
