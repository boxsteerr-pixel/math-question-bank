# 项目治理约束

- 日常开发源码位于 `development-source/`；`docs/releases/` 为不可变发布快照，不得覆盖或删除。
- 不得直接修改现有正式发布入口 `docs/index.html`、`parent.html`、`question-preview.html`、`manifest.json` 和 `service-worker.js`。
- 构建输出必须位于仓库外的新目录。`npm test` 保持当前测试链；`npm run test:release` 默认阻止发布，必须具备绑定候选版本及提交的明确授权和累计证据，并执行强制安全检查。数据库、判题、出题、备份或 PWA 更新高风险变更还需全面回归和独立复审。
- 测试仅使用模拟学习数据和隔离浏览器；保持数据库版本、旧客户端兼容性及题库数据保护。
- 不推送或部署正式站，除非另获明确授权。现有非法数字输入待单独处理，不在治理中改变判题。
