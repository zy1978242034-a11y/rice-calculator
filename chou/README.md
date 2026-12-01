# チョウの体重管理

网页版 [チョウの体重管理](https://zy1978242034-a11y.github.io/rice-calculator/chou/)。在 iPhone 的 Safari 菜单中可添加到主屏幕。首次联网打开并完成缓存后，主要功能可离线使用。

新版增加双语食品搜索、收藏和整餐录入。食材换算和备餐仍从饮食页进入。运动可用 MET 估算或记录该次训练的主动卡路里，也可仅记时长和距离。运动消耗单独展示，饮食目标由用户设定。

饮食、体重、封面和运动保存在本机。升级时自动读取旧版记录。新版可以导入旧版或新版备份。换设备、浏览器或清除网站数据前，请在「我的」中导出完整备份。

食品条目记录数据来源。通用食品来自日本文部科学省食品成分表（八訂増補2023，依据 2026 年 3 月修订文件），包装食品来自厂商官网。运动系数来自 [2024 Adult Compendium](https://pacompendium.com/adult-compendium/)。配速处于相邻速度档位之间时用最接近的档位，超出所收录范围时可选择手填或仅保存训练。估算使用该次训练快照里的体重。

## 构建与检查

从仓库根目录执行：

    node chou/build.cjs
    node chou/build.cjs --check
    node chou/check.cjs

生成的入口与下载版为单文件 HTML。修改源目录和版本后重新构建。GitHub Pages 从默认分支发布。

运行 node chou/check-browser.cjs 可用 Playwright 检查旧版升级、录入、备份和断网。默认 Chromium，可用 CHOU_BROWSER=webkit 切换。浅克隆缺少旧版本时，需取到旧发布提交 445a2e57298b80ad6ae2319961dc911d32c8b642。
