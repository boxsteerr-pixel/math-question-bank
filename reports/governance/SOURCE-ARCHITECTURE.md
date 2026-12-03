# 源码与发布职责

治理前：根目录和 docs/js 是 v0.6.1 的旧副本；docs 入口与 Service Worker 指向 docs/releases/v69，历史快照还供旧版本访问。根目录测试固定引用 368 题而非当前版本。

治理后：development-source/assets/ 初始化自 v69 的 js、css、data、icons；development-source/entry/ 包含当前发布 HTML、manifest、Service Worker 与 .nojekyll。scripts/build-governance.mjs 产生新目录并根据入口资源列表生成资源哈希。docs/releases/ 依旧是不可变历史快照，docs 正式入口未修改。构建目前仅证明重现 v69；将来变更版本需同步维护源码入口、资源列表与版本，尚无完整新版本发布自动化或自动部署，不能声称已经完成。

生成物是测试对象，不应复制覆盖现有快照。后续发布需新版本目录、独立对比、WorkBuddy 复验、用户授权及受控切换入口。
