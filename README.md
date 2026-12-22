# 个人学习与生活工具集

仓库名沿用最早的「煮饭计算器」。为保持各 App 的网址和 iPhone 主屏幕快捷方式不变，仓库暂不改名。所有 App 都是离线可用的网页（PWA），可在 Safari 中添加到主屏幕。

| App | 网址 | 内容 |
|---|---|---|
| PE 学习库 | [pe-library/](https://zy1978242034-a11y.github.io/rice-calculator/pe-library/) | 一条去重后的学习路线：《从硅到一位数据》《晶圆上的化学》《从电压到良率》与晶圆研习的相关章节按主题交错，含实操训练和合并术语卡 |
| 晶圆研习 · PE 现场日语 | [pe-study/](https://zy1978242034-a11y.github.io/rice-calculator/pe-study/) | 半导体 PE 入职准备：术语、章节、20 周计划、VOICEVOX 音频 |
| 虚拟晶圆厂 · 值班 PE | [fab/](https://zy1978242034-a11y.github.io/rice-calculator/fab/) | 3D 厂房里的异常排查模拟：学习路线、26 页理论和 20 个小实验、10 台设备剖面、异常图鉴、读图练习、18 个案例加随机值班；中文、日语、英语切换，日语有录音 |
| 职场日语口语 | [speak/](https://zy1978242034-a11y.github.io/rice-calculator/speak/) | 入职前背诵用：25 个职场场景，每个说法分简单/标准/地道三档，示范对话可跟读和角色扮演，背诵卡与打卡 |
| 日常口语表达大全 | [kaiwa/](https://zy1978242034-a11y.github.io/rice-calculator/kaiwa/) | 《日本人日常口语表达大全·系统精讲版 V4.2》全书：总论、语音篇、210 课（理论、例句、对话、解析，对话可跟读和分角色）、42 段长对话、填空与回译、275 条表达辞典、间隔复习、随身听、学习记录，VOICEVOX 音频 |
| 日语语法大全 | [bunpo/](https://zy1978242034-a11y.github.io/rice-calculator/bunpo/) | 《现代实用日语语法大全·增补修订版》全书：337 条语法（含难度、语体标签）、活用与敬语总表、词形总图、97 组近义对照、40 组练习、22 篇短文精读、随身听、间隔复习、学习记录，VOICEVOX 音频 |
| 影子跟读 · 100天 | [shadowing/](https://zy1978242034-a11y.github.io/rice-calculator/shadowing/) | 按日带练的日语影子跟读，VOICEVOX 音频 |
| 日和 · 日语研习室 | [japanese-study/](https://zy1978242034-a11y.github.io/rice-calculator/japanese-study/) | 《日语高频词组搭配与口语听说训练大全》定稿版全书：150 个核心名词、152 课、3332 条搭配与表达、情境练习、会话与朗读（分角色、跟读）、12 组混合练习、五十音与中文情境两套索引、随身听、间隔复习；VOICEVOX 与 Google Charon 音频，可选 Supabase 同步 |
| 日和 · 日本原声 | [japanese/](https://zy1978242034-a11y.github.io/rice-calculator/japanese/) | 每日自动更新的公开日语视频听力清单 |
| Fab English · 工程英语 | [english-study/](https://zy1978242034-a11y.github.io/rice-calculator/english-study/) | 工程英语词汇与复习 |
| チョウの体重管理 | [chou/](https://zy1978242034-a11y.github.io/rice-calculator/chou/) | 饮食、体重、运动记录，详见 chou/README.md |
| 煮饭计算器 | [根目录](https://zy1978242034-a11y.github.io/rice-calculator/) | 按目标碳水计算生米和加水量 |

## 检查

推送到 main 或提交 PR 时，GitHub Actions 会自动运行检查。也可以在本地运行：

    python3 tools/check_site.py
    node chou/build.cjs --check && node chou/check.cjs

`check_site.py` 核对每个 App 引用的音频和离线缓存清单里的文件是否都存在，以及 JSON 是否有效。

## 维护注意

- 所有 App 共用同一个域名，因此也共用浏览器的离线缓存空间。各 App 的 `sw.js` 只能删除自己前缀的缓存（例如 `pe-study-`、`shadowing-`、`rice-`），不能删除别的 App 的缓存。
- PE 学习库的书页数据由 `pe-library/tools/extract.py`（解析 PDF）和 `build_data.py` 生成，再依次运行 `build_course.py`（学习路线）和 `prune_to_course.py`（只保留路线用到的页）；术语读音音频用 `pe-library/tools/make_term_audio.py` 在装有 VOICEVOX 的电脑上生成。
- 职场口语的录音用 `speak/tools/make_audio.py` 在装有 VOICEVOX 的电脑上生成，没有录音的句子用系统语音。
- 日常口语表达大全：新版 PDF 用 `kaiwa/tools/build_data.py` 生成数据（逐页解析，版式不认识就报错），`readings.py` 用书上的假名逐句核对引擎读音，`make_audio.py` 只录有改动的单元。书上标错的假名在 `rubyfix.py` 里更正。辞典正文沿用，换版时先核对有没有改。
- 日语语法大全的内容在 `bunpo/data/book.json`；录音和注音用 `bunpo/tools/make_audio.py` 生成，读错的句子在 `bunpo/tools/readings_fix.json` 里更正后重跑即可，只会重录改动的句子。
- 日语研习室的内容由 `japanese-study/tools/extract.py`（解析素材书 PDF，漏掉的文字会列出来）和 `build.py` 生成；录音用 `make_audio.py` 在装有 VOICEVOX 的电脑上生成，只录 `charon/` 旧录音里没有的句子，读错的在 `readings_fix.json` 里更正后重跑即可。`charon/book.gz` 里还留着旧版教材和语法内容，`Chirp.ipynb` 只对应旧版。
- 网站发布内容的上限是 1 GB，目前约 760 MB。大批新增音频前先看一下体积。
- 虚拟晶圆厂只用公开的工艺公式和虚构参数，不要写入任何公司的真实数据。模型和案例的检查方法见 `fab/README.md`。
