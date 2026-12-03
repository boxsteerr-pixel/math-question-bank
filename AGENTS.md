# 项目治理约束

- 日常开发源码位于 `development-source/`；`docs/releases/` 为不可变发布快照，不得覆盖或删除。
- 不得直接修改现有正式发布入口 `docs/index.html`、`parent.html`、`question-preview.html`、`manifest.json` 和 `service-worker.js`。
- 构建输出必须位于仓库外的新目录。执行 `npm test` 和 `npm run test:historical`；`npm run test:release` 在当前版本全面回归和 WorkBuddy 复审完成之前必须阻止发布。
- 测试仅使用模拟学习数据和隔离浏览器；保持数据库版本、旧客户端兼容性及题库数据保护。
- 不推送或部署正式站，除非另获明确授权。现有非法数字输入待单独处理，不在治理中改变判题。
