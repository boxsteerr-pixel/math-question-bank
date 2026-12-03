# 历史浏览器导航竞争

既有失败发生在 918f5d24 版本测试的 `freshPage.evaluate`：测试此前仅等待 `#start`，而该旧版首次 Service Worker 接管可以触发重新载入。日志报执行上下文因导航销毁；这与测试等待条件不足吻合，但未单独证明所有现场导航均由同一触发器造成。

隔离历史副本中只对测试等待顺序作定点调整：等待 `navigator.serviceWorker.ready`、页面被 Worker 控制、页面加载完成及 `#start`；不修改版本文件或删除断言。`node scripts/run-historical.mjs --browser-only` 在三个不同临时目录、三个独立浏览器进程中依次运行，三次均输出 `PWA browser release PASS`。无无限重试；这不证明所有环境永不发生竞态。
