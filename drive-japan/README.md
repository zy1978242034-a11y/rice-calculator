# Drive Japan · 運転練習

日本左侧通行模拟练习，右舵驾驶室，支持手机横屏和桌面浏览器。场景与交通提示仅供模拟练习。

## 运行

在本目录执行 `npm ci`、`npm test`、`npm run build`。运行 `python3 -m http.server 8080 --directory dist` 后，在浏览器打开 http://localhost:8080/ 。已构建的 dist 目录也可直接通过静态服务器提供。

## 手机

使用 HTTPS 打开 dist 对应的网址，在 Safari 分享菜单中选择「添加到主屏幕」。设置在当前浏览器本地保存。不同域名的设置互相独立。

## 视角

滑动画面调整，松手保持。按住「左看」或「右看」临时转头，松手恢复保存的角度。点「回正」清除手动偏转。第一视角缩放、视线偏移、俯角、晃动可在设置中调整。

## 开发

入口为 main.js，视角逻辑位于 view.js。修改源代码后重新构建 dist/app.js。HTML、CSS 和 Service Worker 在 dist 中直接维护，更新静态资源时同步修改 sw.js 中的缓存版本。Three.js 许可见 dist/THREE-LICENSE.txt。
