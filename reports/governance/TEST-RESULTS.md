# 测试结果与限制

- 固定 npm 11.6.2 经 `pnpm dlx npm@11.6.2 test` 执行当前测试，结果 PASS；最终完整原始输出见 npm-test-final2.log。首次发布门禁尝试遇到旧页自动重载导致的 ERR_ABORTED，见 release-gate-initial.log；调整测试等待后重试，见 release-gate-final.log。
- 原未绑定的历史测试链保留为 `test:historical:unbound`，435 ≠ 368，FAIL，日志见 historical-test.log。`node scripts/run-historical.mjs` 在真实 `918f5d24` 历史源码及其原始测试链上 PASS，日志见 historical-snapshot-test3.log。首次归档在 Windows 遇到文件名编码、第二次遇到自动换行转换，原始日志一并保留；最终以 ZIP 和关闭 Git 自动换行解决，未改变旧断言。
- `pnpm dlx npm@11.6.2 run test:historical` 首次运行在旧版 PWA 浏览器测试因页面导航导致执行上下文消失而 FAIL（npm-historical-final.log），重试 PASS（npm-historical-retry.log）。此历史测试存在不稳定性，未通过重试掩盖，发布门禁仍阻断。
- 当前产物覆盖 600 题 ID、71 项题库/解析/图片文件哈希；出题、判题、家长统计为有限冒烟测试，不是穷举回归。
- 隔离 Edge 覆盖 DB4、备份导出恢复及快照、在线离线导航、v68 和 v0.5.2 实际快照升级；后者含 DB3→DB4。迁移时题库版本设置从 2026.10.368 改为 2026.11.600，其余所选学习表逐项相同。实际 iPad Safari 未验证。
- 错误注入、完整评分策略矩阵、并发恢复、完整历史链仍需补齐；当前通过不代表全部业务回归通过。

本轮 `npm-test-round2.log` 记录加入构建产物业务测试、两阶段 v70 和 DB4 恢复演练后的 npm test PASS。`release-gate-round2.log` 中当前和历史测试通过后，命令按预设退出非零以阻止发布。具体新增覆盖及缺口见 BUSINESS-COVERAGE.md；历史浏览器连续三次运行见 NAVIGATION-STABILITY.md。
